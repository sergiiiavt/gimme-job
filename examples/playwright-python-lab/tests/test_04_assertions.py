import re
from pathlib import Path

import pytest
from playwright.sync_api import Page, expect


@pytest.fixture
def browser_context_args(browser_context_args: dict, alice_state: Path) -> dict:
    return {**browser_context_args, "storage_state": alice_state}


def test_web_first_assertion_waits_for_slow_data(page: Page):
    page.goto("/tasks?delay=1500")
    expect(page.get_by_test_id("task-item")).to_have_count(3)
    expect(page.get_by_test_id("tasks-left")).to_have_text("2 tasks left")
    expect(page.get_by_test_id("loading")).to_be_hidden()


def test_reading_a_value_once_races_the_page(page: Page):
    page.goto("/tasks?delay=1000")
    snapshot = page.get_by_test_id("tasks-left").inner_text()
    assert snapshot == ""
    expect(page.get_by_test_id("tasks-left")).to_have_text("2 tasks left")


def test_text_regex_negation_and_custom_timeout(page: Page):
    page.goto("/tasks?delay=2000")
    items = page.get_by_test_id("task-item")
    expect(items.first).to_have_text(re.compile(r"^Write"), timeout=8000)
    expect(items).to_contain_text(["Write test plan", "Update test data"])
    expect(page.get_by_role("alert")).not_to_be_visible()
    expect(page).to_have_url(re.compile(r"/tasks\?delay=2000$"))


def test_checkbox_and_attribute_state(page: Page):
    page.goto("/tasks")
    done = page.get_by_test_id("task-item").filter(has_text="Update test data")
    expect(done.get_by_role("checkbox")).to_be_checked()
    expect(done).to_have_class("done")
    expect(page.get_by_role("button", name="All")).to_have_attribute("aria-pressed", "true")


def test_soft_assertions_report_every_failure_at_the_end(page: Page):
    page.goto("/tasks")
    expect.soft(page.get_by_role("heading", name="Tasks")).to_be_visible()
    expect.soft(page.get_by_test_id("task-item")).to_have_count(3)
    expect.soft(page.get_by_test_id("tasks-left")).to_have_text("2 tasks left")
