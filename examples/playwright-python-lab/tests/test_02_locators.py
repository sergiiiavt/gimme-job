from pathlib import Path

import pytest
from playwright.sync_api import Error, Page, expect


@pytest.fixture
def browser_context_args(browser_context_args: dict, alice_state: Path) -> dict:
    return {**browser_context_args, "storage_state": alice_state}


def test_locate_by_role_label_and_text(page: Page):
    page.goto("/tasks")
    expect(page.get_by_role("heading", name="Tasks")).to_be_visible()
    page.get_by_label("New task").fill("Check locators")
    page.get_by_role("button", name="Add task").click()
    expect(page.get_by_text("Check locators")).to_be_visible()


def test_narrow_a_list_with_filter_and_chaining(page: Page):
    page.goto("/tasks")
    rows = page.get_by_test_id("task-item")
    expect(rows).to_have_count(3)
    review = rows.filter(has_text="Review pull request")
    review.get_by_role("checkbox").check()
    expect(review.get_by_role("checkbox")).to_be_checked()
    expect(rows.filter(has=page.get_by_role("checkbox", checked=True))).to_have_count(2)


def test_ambiguous_locator_is_a_strict_mode_violation(page: Page):
    page.goto("/tasks")
    delete_buttons = page.get_by_role("button", name="Delete")
    expect(delete_buttons).to_have_count(3)
    with pytest.raises(Error, match="strict mode violation"):
        delete_buttons.click(timeout=1000)
    page.on("dialog", lambda dialog: dialog.accept())
    page.get_by_role("button", name="Delete Update test data").click()
    expect(delete_buttons).to_have_count(2)


def test_name_matching_is_substring_unless_exact(page: Page):
    page.goto("/tasks")
    expect(page.get_by_role("button", name="Delete")).to_have_count(3)
    expect(page.get_by_role("button", name="Delete", exact=True)).to_have_count(0)
    filters = page.get_by_role("navigation", name="Filter")
    expect(filters.get_by_role("button")).to_have_count(3)
    expect(filters.get_by_role("button", name="All")).to_have_attribute("aria-pressed", "true")
