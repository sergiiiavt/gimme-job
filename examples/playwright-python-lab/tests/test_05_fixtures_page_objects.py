from pathlib import Path

import pytest
from playwright.sync_api import BrowserContext, Page, expect

from pages.login_page import LoginPage
from pages.tasks_page import TasksPage


@pytest.fixture
def login_page(page: Page) -> LoginPage:
    login = LoginPage(page)
    login.open()
    return login


@pytest.fixture
def tasks_page(page: Page, login_page: LoginPage) -> TasksPage:
    login_page.sign_in("alice@example.test", "alice-pass")
    tasks = TasksPage(page)
    expect(tasks.heading).to_be_visible()
    return tasks


def test_add_and_complete_a_task(tasks_page: TasksPage):
    tasks_page.add("Prepare release notes")
    tasks_page.complete("Prepare release notes")
    expect(tasks_page.tasks_left).to_have_text("2 tasks left")


def test_filter_shows_only_finished_tasks(tasks_page: TasksPage):
    tasks_page.show("Done")
    expect(tasks_page.items).to_have_count(1)
    expect(tasks_page.items).to_have_text(["Update test dataDelete"])
    expect(tasks_page.items).to_contain_text(["Update test data"])


def test_each_test_starts_with_fresh_data(tasks_page: TasksPage):
    expect(tasks_page.items).to_have_count(3)
    expect(tasks_page.item("Prepare release notes")).to_have_count(0)


def test_each_test_gets_a_new_browser_context(context: BrowserContext, page: Page):
    assert context.cookies() == []
    page.goto("/tasks")
    expect(page).to_have_url("/login?next=/tasks")


def test_two_contexts_are_two_independent_users(new_context, alice_state: Path, admin_state: Path):
    # new_context() applies browser_context_args (base_url included), records
    # traces like the default context, and closes the context after the test.
    alice = TasksPage(new_context(storage_state=alice_state).new_page())
    admin = TasksPage(new_context(storage_state=admin_state).new_page())
    alice.open()
    admin.open()
    alice.add("Only Alice sees this")
    admin.page.reload()
    expect(admin.item("Only Alice sees this")).to_have_count(0)
