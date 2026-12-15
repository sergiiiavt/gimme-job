import zipfile
from pathlib import Path

import pytest
from playwright.sync_api import Browser, BrowserContext, Page, expect

from pages.tasks_page import TasksPage


@pytest.fixture
def browser_context_args(browser_context_args: dict, alice_state: Path) -> dict:
    return {**browser_context_args, "storage_state": alice_state}


@pytest.fixture
def own_context(browser: Browser, base_url: str, alice_state: Path):
    # --tracing in pytest.ini already traces the default `context` fixture,
    # so manual tracing gets a context of its own.
    context = browser.new_context(base_url=base_url, storage_state=alice_state)
    yield context
    context.close()


def test_record_a_trace_for_one_flow(own_context: BrowserContext, tmp_path: Path):
    own_context.tracing.start(screenshots=True, snapshots=True, sources=True)
    tasks = TasksPage(own_context.new_page())
    tasks.open()
    tasks.add("Traced task")
    trace = tmp_path / "trace.zip"
    own_context.tracing.stop(path=trace)
    with zipfile.ZipFile(trace) as archive:
        assert "trace.trace" in archive.namelist()


def test_group_steps_in_the_trace(own_context: BrowserContext, tmp_path: Path):
    own_context.tracing.start(snapshots=True)
    own_context.tracing.group("Add a task")
    tasks = TasksPage(own_context.new_page())
    tasks.open()
    tasks.add("Grouped step")
    own_context.tracing.group_end()
    own_context.tracing.stop(path=tmp_path / "grouped.zip")
    assert (tmp_path / "grouped.zip").stat().st_size > 0


def test_screenshot_of_one_element(page: Page, tmp_path: Path):
    TasksPage(page).open()
    path = tmp_path / "list.png"
    page.get_by_role("list", name="Tasks").screenshot(path=path)
    assert path.read_bytes()[:4] == b"\x89PNG"


def test_describe_a_locator_for_readable_logs(page: Page):
    TasksPage(page).open()
    counter = page.get_by_test_id("tasks-left").describe("tasks left counter")
    expect(counter).to_have_text("2 tasks left")


def test_page_errors_are_collected(page: Page):
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(error.message))
    page.goto("/tasks")
    page.evaluate("setTimeout(() => { throw new Error('render failed') })")
    expect(page.get_by_test_id("task-item")).to_have_count(3)
    page.wait_for_timeout(100)
    assert errors == ["render failed"]
