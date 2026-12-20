# Actionability and auto-waiting

Before `click()`, `fill()` or `hover()` touches an element, Playwright waits until the element can take that action: visible, stable, enabled, not covered by something else. When a call waits too long, the call log says which check failed. Reading that log is the fastest way to tell an app defect from a test defect. A button can be visible and enabled while an overlay receives the pointer input at its coordinates. [Inspect that case in the Playground](/playgrounds/playwright?scene=overlay&action=click&lang=en).

This chapter covers the action matrix, hit targets, forcing an action, the enabled, visible and stable checks, how the retry loop works, and how to reproduce a failure.

**Prerequisites:** [Locators](/learn/automation?topic=playwright-locators&track=playwright).

[Technical reference: locators and actions](/learn/automation?topic=playwright-ref-locators&track=playwright-reference&lang=en).

## Action matrix

Playground: [Click and actions](/playgrounds/playwright?topic=actions&lang=en) · [Form controls](/playgrounds/playwright?topic=form-controls&lang=en) · [Actionability recording](/playgrounds/playwright?topic=actionability&lang=en).

The checks depend on the API. The table covers a subset of actions. A dash means that the action does not require that check.

| Action | Visible | Stable | Receives events | Enabled | Editable | Not inert |
| --- | --- | --- | --- | --- | --- | --- |
| [`click()`](/playgrounds/playwright?scene=ready&action=click&lang=en) | Yes | Yes | Yes | Yes | — | Yes |
| [`hover()`](/playgrounds/playwright?scene=ready&action=hover&lang=en) | Yes | Yes | Yes | — | — | — |
| `fill()` | Yes | — | — | Yes | Yes | Yes |
| `screenshot()` | Yes | Yes | — | — | — | — |

The [official matrix](https://playwright.dev/python/docs/actionability) lists the remaining actions. For commands targeting one element, the locator also has to resolve to exactly one element. Multiple matches produce a strict mode violation. The action can also time out while waiting for a match or a required state.

`click(trial=True)` runs every check and stops before the click itself. It is a cheap way to ask whether an element is actionable without changing anything. The pointer still moves to the element, so hover effects do fire, and the lab's fixture records `pointerenter`.

## Pointer events

`intercepts pointer events` means that the hit target at the chosen point is neither the element nor one of its descendants. The center of the Save button, for example, may be behind a backdrop even when the button's text is visible. In the [overlay recording](/playgrounds/playwright?scene=overlay&action=click&lang=en), the locator resolves and the element is visible, enabled, and stable. The call log then names the overlay. [Hover on the same fixture](/playgrounds/playwright?scene=overlay&action=hover&lang=en) waits for the same reason. The lab checks the same thing from Python:

```python
def test_covered_button_times_out_and_names_the_overlay(page: Page):
    button, result = open_scene(page, "overlay")
    with pytest.raises(TimeoutError) as failure:
        button.click(timeout=1200)
    assert "intercepts pointer events" in failure.value.message
    expect(result).to_have_attribute("data-event", "none")
```

A native modal dialog shows up the same way. While a `<dialog>` opened with `showModal()` is open, clicking a button behind it logs `<dialog open="">…</dialog> intercepts pointer events`. Playwright's inert check, described under Enabled, looks only for the `inert` attribute and does not report modal blocking.

Keyboard input has no hit-target check. `press()` and `focus()` run none of the checks in the matrix:

```python
def test_keyboard_reaches_a_button_the_mouse_cannot(page: Page):
    button, result = open_scene(page, "overlay")
    button.press("Enter")
    expect(result).to_have_attribute("data-event", "click")
```

A test that passes with the keyboard does not show that a mouse user can reach the control.

In Trace Viewer, select the failed action, find the intercepting element in the Log tab, and inspect the snapshot around the target. If the overlay is a dialog the user must dismiss, dismiss it in the test. If it marks a transition, wait for the app's observable completion condition. If it unexpectedly covers a usable control, preserve the trace as evidence of the UI defect.

## Forcing an action

`force=True` turns off the actionability checks for that call: visible, stable, enabled, not inert, and receives events. It also skips the step that runs `page.add_locator_handler()` handlers before the action. Playwright still scrolls, computes the click point, and dispatches the input, and browser hit testing still decides which element receives it.

The lab checks three consequences in Chromium:

- On the covered button, `click(force=True)` resolves while the overlay receives the click. The button records no `click`.
- On the disabled button, the call resolves at once instead of waiting for the button to become enabled. The browser delivers no `click` to a disabled button.
- On the hidden button, the call fails immediately with `Element is not visible` instead of retrying until the timeout.

```python
def test_force_click_skips_checks_and_proves_nothing(page: Page):
    button, result = open_scene(page, "overlay")
    button.click(force=True)
    expect(result).to_have_attribute("data-event", "none")

    button, result = open_scene(page, "disabled")
    started = time.monotonic()
    button.click(force=True, timeout=1200)
    assert time.monotonic() - started < 1
    expect(result).not_to_have_attribute("data-event", "click")
```

A forced action that resolves only shows that input was sent. Assert the effect the user should observe.

## Enabled

[Clicking the disabled button](/playgrounds/playwright?scene=disabled&action=click&lang=en) waits for the enabled check and ends with `element is not enabled` in the log. [Hovering over that same button](/playgrounds/playwright?scene=disabled&action=hover&lang=en) completes and the fixture records a `pointerenter` event. This is useful when a tooltip explains why a control is disabled. The recording is from Chromium. Browsers have differed in which events reach disabled form controls, so check such a tooltip in every browser you ship to.

In a real flow, inspect what enables the control, such as a valid form, a loaded permission, or a completed request. Playwright's enabled state also accounts for supported HTML disabled states and `aria-disabled` ancestry. [Enabled definition](https://playwright.dev/python/docs/actionability#enabled).

Actions that require an enabled element also require it not to be inert: neither the element nor an ancestor may carry the `inert` attribute. A click on such a button logs `element is inert`. `hover()` does not run that check, but hit testing skips inert content, so its log names another element, often `<body>`, as intercepting pointer events. [Not inert definition](https://playwright.dev/python/docs/actionability#not-inert).

## Visibility

Playground: [Element states](/playgrounds/playwright?topic=visibility&lang=en).

The fixture's hidden button stays in the DOM. The test-id locator still resolves, while [the click log](/playgrounds/playwright?scene=hidden&action=click&lang=en) reports `element is not visible`. This is distinct from waiting for an element to be added. Playwright's visible check uses a non-empty bounding box and computed visibility. An element with `opacity: 0` can meet that definition. [Visibility definition](https://playwright.dev/python/docs/actionability#visible).

## Stability

Playwright looks for the same bounding box across at least two consecutive animation frames. If it reports an unstable element, inspect movement and layout changes around the target rather than treating a captured still image as proof of readiness. [Stability definition](https://playwright.dev/python/docs/actionability#stable).

## Implementation

The Python package sends each action to the same driver the other languages use, so the checks are identical. In Playwright 1.66.0, follow the pointer action from `_retryPointerAction` into `_performPointerAction` in [server/dom.ts](https://github.com/microsoft/playwright/blob/v1.66.0/packages/playwright-core/src/server/dom.ts). The code coordinates state checks, scrolling, selection of a clickable point, validation of the hit target, and dispatch. The retry loop in `_retryAction` handles recoverable results such as a missing state or an intercepted hit target within the action's deadline. Between attempts it waits 0, 20, 100, 100, and then 500 ms, which is where the `waiting 20ms`, `waiting 100ms`, and `waiting 500ms` lines in the recorded logs come from. The call log folds repeated identical lines into one entry with a count such as `2 ×`. The checks evaluated inside the page are in [injectedScript.ts](https://github.com/microsoft/playwright/blob/v1.66.0/packages/injected/src/injectedScript.ts).

An action timeout bounds the wait for that action. A retrying assertion such as `expect(locator).to_have_text()` separately waits for a postcondition. A successful click only establishes that Playwright completed the action. Confirm the relevant effect, for example a saved row or confirmation message. [Locator API](https://playwright.dev/python/docs/api/class-locator#locator-click) · [Assertions](https://playwright.dev/python/docs/test-assertions)

## Trace and reproduction

The Playground serves the live HTML fixture and the saved Playwright traces side by side. The fixture responds to your manual input. The recorded run shows the exact selected state and action, with a fixed 1200 ms timeout, an observed DOM event or the original call log, and a downloadable Chromium trace. The recordings come from a small Node.js runner in `examples/playwright-lab`; the Python lab serves the same fixture at `/lab/actionability.html` and checks the same behaviour in `tests/test_03_actionability.py`.

The [complete fixture](/playwright-lab/actionability.html?scene=overlay) can be opened directly. To run the Python checks from `examples/playwright-python-lab`:

```bash
python -m pytest tests/test_03_actionability.py --headed --slowmo 300
```

Open a downloaded ZIP in [Trace Viewer](https://trace.playwright.dev/) to inspect the original run.

## Common mistakes

- **Reaching for `force=True` to make a test pass.** It hides the exact defect the test should report, and a forced click on a disabled button passes silently.
- **Raising the timeout before reading the log.** A covered or disabled element waits forever, however long the timeout is.
- **Trusting a keyboard path to prove mouse access.** `press()` skips the hit-target check.
- **Treating a resolved action as success.** An action finishing means input was sent. Assert what the user should see.
- **Waiting with `sleep` for an animation.** The stable check already waits for the element to stop moving.

## Summary

- Each action waits for its own set of checks; the matrix says which.
- `intercepts pointer events` names the element that would receive the input instead.
- `force=True` skips every check, not just one, and proves nothing about the outcome.
- `trial=True` runs the checks without performing the action, but the pointer still moves.
- The call log and the trace show which check failed and why, so read them before changing a timeout.
