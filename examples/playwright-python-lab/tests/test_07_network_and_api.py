from pathlib import Path

import pytest
from playwright.sync_api import APIRequestContext, Page, Route, expect

from pages.tasks_page import TasksPage


@pytest.fixture
def browser_context_args(browser_context_args: dict, alice_state: Path) -> dict:
    return {**browser_context_args, "storage_state": alice_state}


def test_mocked_empty_list_shows_the_empty_state(page: Page):
    page.route("**/api/tasks?*", lambda route: route.fulfill(json=[]))
    page.goto("/tasks")
    expect(page.get_by_text("No tasks yet")).to_be_visible()
    expect(page.get_by_test_id("tasks-left")).to_have_text("0 tasks left")


def test_server_error_shows_retry_and_recovers(page: Page):
    failures = {"left": 1}

    def fail_once(route: Route) -> None:
        if failures["left"]:
            failures["left"] -= 1
            route.fulfill(status=500, json={"error": "boom"})
        else:
            route.continue_()

    page.route("**/api/tasks?*", fail_once)
    page.goto("/tasks")
    expect(page.get_by_role("alert")).to_have_text("Could not load tasks. Try again.")
    page.get_by_role("button", name="Retry").click()
    expect(page.get_by_test_id("task-item")).to_have_count(3)


def test_network_failure_is_logged_to_the_console(page: Page):
    errors: list[str] = []
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.route("**/api/tasks?*", lambda route: route.abort("connectionfailed"))
    page.goto("/tasks")
    expect(page.get_by_role("alert")).to_be_visible()
    assert any("Task list request failed" in text for text in errors)


def test_patch_a_real_response(page: Page):
    def add_long_title(route: Route) -> None:
        response = route.fetch()
        tasks = response.json()
        tasks.append({"id": 999, "title": "A" * 120, "done": False})
        route.fulfill(response=response, json=tasks)

    page.route("**/api/tasks?*", add_long_title)
    page.goto("/tasks")
    expect(page.get_by_test_id("task-item")).to_have_count(4)
    expect(page.get_by_test_id("tasks-left")).to_have_text("3 tasks left")


def test_wait_for_the_request_the_click_sends(page: Page):
    tasks = TasksPage(page)
    tasks.open()
    tasks.new_task.fill("Watch the network")
    with page.expect_response(lambda response: response.url.endswith("/api/tasks") and response.request.method == "POST") as created:
        tasks.add_button.click()
    assert created.value.status == 201
    assert created.value.json()["title"] == "Watch the network"


def test_api_validates_the_title(api: APIRequestContext):
    response = api.post("/api/tasks", data={"title": "   "})
    assert response.status == 422
    assert response.json() == {"error": "title_required"}


def test_api_requires_a_session(playwright, base_url: str):
    anonymous = playwright.request.new_context(base_url=base_url)
    response = anonymous.get("/api/tasks")
    assert response.status == 401
    anonymous.dispose()


def test_seed_through_the_api_check_in_the_ui(api: APIRequestContext, page: Page):
    created = api.post("/api/tasks", data={"title": "Seeded by the API"})
    assert created.status == 201
    tasks = TasksPage(page)
    tasks.open()
    expect(tasks.item("Seeded by the API")).to_be_visible()
    expect(tasks.tasks_left).to_have_text("3 tasks left")
