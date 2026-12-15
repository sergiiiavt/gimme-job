from playwright.sync_api import Locator, Page, expect


class TasksPage:
    def __init__(self, page: Page) -> None:
        self.page = page
        self.heading = page.get_by_role("heading", name="Tasks")
        self.new_task = page.get_by_label("New task")
        self.add_button = page.get_by_role("button", name="Add task")
        self.items = page.get_by_test_id("task-item")
        self.tasks_left = page.get_by_test_id("tasks-left")

    def open(self) -> None:
        self.page.goto("/tasks")
        expect(self.heading).to_be_visible()

    def item(self, title: str) -> Locator:
        return self.items.filter(has_text=title)

    def add(self, title: str) -> None:
        self.new_task.fill(title)
        self.add_button.click()
        expect(self.item(title)).to_be_visible()

    def complete(self, title: str) -> None:
        self.item(title).get_by_role("checkbox").check()

    def show(self, filter_name: str) -> None:
        self.page.get_by_role("navigation", name="Filter").get_by_role("button", name=filter_name).click()
