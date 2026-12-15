import re

from playwright.sync_api import Page, expect


def test_home_page_has_title_and_heading(page: Page):
    page.goto("/")
    expect(page).to_have_title("TaskBoard")
    expect(page.get_by_role("heading", name="TaskBoard")).to_be_visible()


def test_sign_in_link_opens_login_page(page: Page):
    page.goto("/")
    page.get_by_role("link", name="Sign in").click()
    expect(page).to_have_url(re.compile(r"/login$"))
    expect(page.get_by_role("heading", name="Sign in")).to_be_visible()


def test_wrong_password_shows_an_error(page: Page):
    page.goto("/login")
    page.get_by_label("Email").fill("alice@example.test")
    page.get_by_label("Password").fill("wrong")
    page.get_by_role("button", name="Sign in").click()
    expect(page.get_by_role("alert")).to_have_text("Invalid email or password")
