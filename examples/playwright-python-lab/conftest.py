from collections.abc import Iterator
from pathlib import Path

import pytest
from playwright.sync_api import APIRequestContext, Browser, Playwright, expect

from pages.login_page import LoginPage
from taskboard.server import TaskBoardServer, start_server

ALICE = ("alice@example.test", "alice-pass")
ADMIN = ("admin@example.test", "admin-pass")


@pytest.fixture(scope="session")
def app_server() -> Iterator[TaskBoardServer]:
    server = start_server()
    yield server
    server.shutdown()


@pytest.fixture(scope="session")
def base_url(app_server: TaskBoardServer) -> str:
    return app_server.url


@pytest.fixture(autouse=True)
def fresh_data(app_server: TaskBoardServer) -> None:
    app_server.state.reset()


def save_signed_in_state(browser: Browser, base_url: str, credentials: tuple[str, str], path: Path) -> Path:
    context = browser.new_context(base_url=base_url)
    page = context.new_page()
    page.goto("/login")
    LoginPage(page).sign_in(*credentials)
    expect(page.get_by_role("heading", name="Tasks")).to_be_visible()
    context.storage_state(path=path)
    context.close()
    return path


@pytest.fixture(scope="session")
def alice_state(browser: Browser, base_url: str, tmp_path_factory: pytest.TempPathFactory) -> Path:
    return save_signed_in_state(browser, base_url, ALICE, tmp_path_factory.mktemp("auth") / "alice.json")


@pytest.fixture(scope="session")
def admin_state(browser: Browser, base_url: str, tmp_path_factory: pytest.TempPathFactory) -> Path:
    return save_signed_in_state(browser, base_url, ADMIN, tmp_path_factory.mktemp("auth") / "admin.json")


@pytest.fixture
def api(playwright: Playwright, base_url: str) -> Iterator[APIRequestContext]:
    context = playwright.request.new_context(base_url=base_url)
    response = context.post("/api/login", data={"email": ALICE[0], "password": ALICE[1]})
    assert response.ok, response.text()
    yield context
    context.dispose()
