import json
from pathlib import Path

import pytest
from playwright.sync_api import Browser, Page, expect

from pages.login_page import LoginPage
from pages.tasks_page import TasksPage


@pytest.fixture
def browser_context_args(browser_context_args: dict, alice_state: Path) -> dict:
    return {**browser_context_args, "storage_state": alice_state}


def test_saved_state_skips_the_login_form(page: Page):
    page.goto("/tasks")
    expect(page.get_by_role("heading", name="Tasks")).to_be_visible()
    expect(page.get_by_text("Signed in as Alice")).to_be_visible()


def test_storage_state_file_holds_the_session_cookie(alice_state: Path):
    state = json.loads(alice_state.read_text())
    session = next(cookie for cookie in state["cookies"] if cookie["name"] == "session")
    assert session["httpOnly"] is True
    assert session["value"]


def test_admin_sees_admin_only_controls(browser: Browser, base_url: str, admin_state: Path):
    context = browser.new_context(base_url=base_url, storage_state=admin_state)
    tasks = TasksPage(context.new_page())
    tasks.open()
    expect(tasks.page.get_by_role("button", name="Clear completed")).to_be_visible()
    tasks.page.get_by_role("button", name="Clear completed").click()
    expect(tasks.items).to_have_count(2)
    context.close()


def test_member_does_not_see_admin_controls(page: Page):
    TasksPage(page).open()
    expect(page.get_by_role("button", name="Clear completed")).to_be_hidden()


def test_sign_out_uses_its_own_session(browser: Browser, base_url: str):
    # Signing out ends the session on the server. Doing it with the shared
    # saved state would sign out every later test that reuses that state.
    context = browser.new_context(base_url=base_url)
    page = context.new_page()
    page.goto("/login")
    LoginPage(page).sign_in("alice@example.test", "alice-pass")
    page.get_by_role("button", name="Sign out").click()
    expect(page).to_have_url("/login")
    page.goto("/tasks")
    expect(page).to_have_url("/login?next=/tasks")
    context.close()
