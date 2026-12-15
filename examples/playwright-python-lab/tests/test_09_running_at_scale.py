from pathlib import Path

import pytest
from playwright.sync_api import APIRequestContext, Browser, Page, Playwright, expect

from pages.tasks_page import TasksPage
from taskboard.server import TaskBoardServer


def test_phone_layout_hides_the_user_name(playwright: Playwright, browser: Browser, base_url: str, alice_state: Path):
    pixel = playwright.devices["Pixel 7"]
    context = browser.new_context(**pixel, base_url=base_url, storage_state=alice_state)
    page = context.new_page()
    TasksPage(page).open()
    assert page.viewport_size["width"] < 600
    expect(page.get_by_text("Signed in as Alice")).to_be_hidden()
    expect(page.get_by_role("button", name="Sign out")).to_be_visible()
    context.close()


@pytest.mark.browser_context_args(viewport={"width": 480, "height": 800}, locale="uk-UA", timezone_id="Europe/Kyiv")
def test_context_options_from_a_marker(page: Page):
    page.goto("/")
    assert page.viewport_size == {"width": 480, "height": 800}
    assert page.evaluate("navigator.language") == "uk-UA"
    noon_utc = "new Date('2026-07-01T12:00:00Z').toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })"
    assert page.evaluate(noon_utc) == "15:00"  # Kyiv is UTC+3 in summer


@pytest.mark.parametrize("title", ["Buy milk", "Ünïcødé ✓ задача", "x" * 200])
def test_titles_round_trip_through_the_api(api: APIRequestContext, title: str):
    created = api.post("/api/tasks", data={"title": title}).json()
    listed = api.get("/api/tasks").json()
    assert created in listed


@pytest.mark.only_browser("chromium")
def test_runs_only_in_chromium(page: Page, browser_name: str):
    assert browser_name == "chromium"
    page.goto("/")
    expect(page).to_have_title("TaskBoard")


@pytest.mark.skip_browser("webkit")
def test_skipped_in_webkit(page: Page, browser_name: str):
    assert browser_name != "webkit"


def test_every_worker_gets_its_own_server(app_server: TaskBoardServer, worker_id: str):
    # worker_id is "master" without pytest-xdist and "gw0", "gw1", ... with -n.
    assert app_server.url.startswith("http://127.0.0.1:")
    assert worker_id == "master" or worker_id.startswith("gw")
