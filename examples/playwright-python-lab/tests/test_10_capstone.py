from pathlib import Path

import pytest
from playwright.sync_api import APIRequestContext, Dialog, Page, expect

from pages.tasks_page import TasksPage


@pytest.fixture
def browser_context_args(browser_context_args: dict, alice_state: Path) -> dict:
    return {**browser_context_args, "storage_state": alice_state}


@pytest.fixture
def tasks(page: Page) -> TasksPage:
    tasks = TasksPage(page)
    tasks.open()
    return tasks


def test_release_checklist(api: APIRequestContext, tasks: TasksPage):
    # Arrange through the API: fast, and not what this test is about.
    for title in ["Freeze the branch", "Run the regression suite"]:
        assert api.post("/api/tasks", data={"title": title}).status == 201
    tasks.page.reload()
    expect(tasks.items).to_have_count(5)

    # Act through the UI, the way a user would.
    tasks.complete("Freeze the branch")
    tasks.complete("Run the regression suite")
    expect(tasks.tasks_left).to_have_text("2 tasks left")

    # Assert what the user sees, then what the system stored.
    tasks.show("Done")
    expect(tasks.items).to_contain_text(["Update test data", "Freeze the branch", "Run the regression suite"])
    stored = {task["title"]: task["done"] for task in api.get("/api/tasks").json()}
    assert stored["Freeze the branch"] is True
    assert stored["Run the regression suite"] is True


def test_delete_asks_for_confirmation(tasks: TasksPage):
    messages: list[str] = []

    def answer(dialog: Dialog) -> None:
        messages.append(dialog.message)
        if len(messages) == 1:
            dialog.dismiss()
        else:
            dialog.accept()

    tasks.page.on("dialog", answer)
    delete = tasks.page.get_by_role("button", name="Delete Write test plan")
    delete.click()
    expect(tasks.items).to_have_count(3)
    delete.click()
    expect(tasks.items).to_have_count(2)
    assert messages == ['Delete "Write test plan"?'] * 2


def test_empty_title_is_rejected_in_the_ui(tasks: TasksPage):
    tasks.new_task.fill("   ")
    tasks.add_button.click()
    expect(tasks.page.get_by_role("alert")).to_have_text("Enter a task title")
    expect(tasks.items).to_have_count(3)
