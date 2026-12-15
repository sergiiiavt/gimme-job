import time

import pytest
from playwright.sync_api import Error, Page, TimeoutError, expect

FIXTURE = "/lab/actionability.html"


def open_scene(page: Page, scene: str):
    page.goto(f"{FIXTURE}?scene={scene}")
    return page.get_by_test_id("target"), page.locator("#result")


def test_covered_button_times_out_and_names_the_overlay(page: Page):
    button, result = open_scene(page, "overlay")
    with pytest.raises(TimeoutError) as failure:
        button.click(timeout=1200)
    assert "intercepts pointer events" in failure.value.message
    expect(result).to_have_attribute("data-event", "none")


def test_disabled_button_blocks_click_but_not_hover(page: Page):
    button, result = open_scene(page, "disabled")
    with pytest.raises(TimeoutError) as failure:
        button.click(timeout=1200)
    assert "element is not enabled" in failure.value.message
    button.hover()
    expect(result).to_have_attribute("data-event", "pointerenter")


def test_trial_click_runs_the_checks_without_clicking(page: Page):
    button, result = open_scene(page, "ready")
    button.click(trial=True)
    expect(result).to_have_attribute("data-event", "pointerenter")
    button.click()
    expect(result).to_have_attribute("data-event", "click")


def test_force_click_skips_checks_and_proves_nothing(page: Page):
    button, result = open_scene(page, "overlay")
    button.click(force=True)
    expect(result).to_have_attribute("data-event", "none")

    button, result = open_scene(page, "disabled")
    started = time.monotonic()
    button.click(force=True, timeout=1200)
    assert time.monotonic() - started < 1
    expect(result).not_to_have_attribute("data-event", "click")


def test_force_click_on_hidden_element_fails_at_once(page: Page):
    button, _ = open_scene(page, "hidden")
    with pytest.raises(Error, match="Element is not visible"):
        button.click(force=True, timeout=1200)


def test_keyboard_reaches_a_button_the_mouse_cannot(page: Page):
    button, result = open_scene(page, "overlay")
    button.press("Enter")
    expect(result).to_have_attribute("data-event", "click")
