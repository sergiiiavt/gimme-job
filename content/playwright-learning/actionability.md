# Actionability and auto-waiting

When `locator.click()` waits, the call log tells you whether the locator has not found an element yet or whether it found a target that cannot receive the action. A button can be visible and enabled while an overlay receives the pointer input at its coordinates. [Inspect that case in the Playground](/playgrounds/playwright?scene=overlay&action=click&lang=en).

## Action matrix

The checks depend on the API. The table covers a subset of actions. A dash means that the action does not require that check.

| Action | Visible | Stable | Receives events | Enabled | Editable | Not inert |
| --- | --- | --- | --- | --- | --- | --- |
| [`click()`](/playgrounds/playwright?scene=ready&action=click&lang=en) | Yes | Yes | Yes | Yes | — | Yes |
| [`hover()`](/playgrounds/playwright?scene=ready&action=hover&lang=en) | Yes | Yes | Yes | — | — | — |
| `fill()` | Yes | — | — | Yes | Yes | Yes |
| `screenshot()` | Yes | Yes | — | — | — | — |

The [official matrix](https://playwright.dev/docs/actionability) lists the remaining actions. For commands targeting one element, the locator also has to resolve to exactly one element. Multiple matches produce a strict mode violation. The action can also time out while waiting for a match or a required state.

## Pointer events

`intercepts pointer events` means that the hit target at the chosen point is neither the element nor one of its descendants. The center of the Save button, for example, may be behind a backdrop even when the button's text is visible. In the [overlay recording](/playgrounds/playwright?scene=overlay&action=click&lang=en), the locator resolves and the element is visible, enabled, and stable. The call log then names the overlay. [Hover on the same fixture](/playgrounds/playwright?scene=overlay&action=hover&lang=en) waits for the same reason.

A native modal dialog shows up the same way. While a `<dialog>` opened with `showModal()` is open, clicking a button behind it logs `<dialog open="">…</dialog> intercepts pointer events`. Playwright's inert check, described under Enabled, looks only for the `inert` attribute and does not report modal blocking.

Keyboard input has no hit-target check. `press()` and `focus()` run none of the checks in the matrix. In the live overlay fixture, Tab and Enter activate the covered button and it records `click`, while the recorded `click()` times out. A test that passes with the keyboard does not show that a mouse user can reach the control.

In Trace Viewer, select the failed action, find the intercepting element in the Log tab, and inspect the snapshot around the target. If the overlay is a dialog the user must dismiss, dismiss it in the test. If it marks a transition, wait for the app's observable completion condition. If it unexpectedly covers a usable control, preserve the trace as evidence of the UI defect.

## Forcing an action

`force: true` turns off the actionability checks for that call: visible, stable, enabled, not inert, and receives events. It also skips the step that runs `page.addLocatorHandler()` handlers before the action. Playwright still scrolls, computes the click point, and dispatches the input, and browser hit testing still decides which element receives it.

The lab checks three consequences in Chromium:

- On the covered button, `click({ force: true })` resolves while the overlay receives the click. The button records no `click`.
- On the disabled button, the call resolves at once instead of waiting for the button to become enabled. The browser delivers no `click` to a disabled button.
- On the hidden button, the call fails immediately with `Element is not visible` instead of retrying until the timeout.

A forced action that resolves only shows that input was sent. Assert the effect the user should observe.

## Enabled

[Clicking the disabled button](/playgrounds/playwright?scene=disabled&action=click&lang=en) waits for the enabled check and ends with `element is not enabled` in the log. [Hovering over that same button](/playgrounds/playwright?scene=disabled&action=hover&lang=en) completes and the fixture records a `pointerenter` event. This is useful when a tooltip explains why a control is disabled. The recording is from Chromium. Browsers have differed in which events reach disabled form controls, so check such a tooltip in every browser you ship to.

In a real flow, inspect what enables the control, such as a valid form, a loaded permission, or a completed request. Playwright's enabled state also accounts for supported HTML disabled states and `aria-disabled` ancestry. [Enabled definition](https://playwright.dev/docs/actionability#enabled).

Actions that require an enabled element also require it not to be inert: neither the element nor an ancestor may carry the `inert` attribute. A click on such a button logs `element is inert`. `hover()` does not run that check, but hit testing skips inert content, so its log names another element, often `<body>`, as intercepting pointer events. [Not inert definition](https://playwright.dev/docs/actionability#not-inert).

## Visibility

The fixture's hidden button stays in the DOM. The test-id locator still resolves, while [the click log](/playgrounds/playwright?scene=hidden&action=click&lang=en) reports `element is not visible`. This is distinct from waiting for an element to be added. Playwright's visible check uses a non-empty bounding box and computed visibility. An element with `opacity: 0` can meet that definition. [Visibility definition](https://playwright.dev/docs/actionability#visible).

## Stability

Playwright looks for the same bounding box across at least two consecutive animation frames. If it reports an unstable element, inspect movement and layout changes around the target rather than treating a captured still image as proof of readiness. [Stability definition](https://playwright.dev/docs/actionability#stable).

## Implementation

In Playwright 1.66.0, follow the pointer action from `_retryPointerAction` into `_performPointerAction` in [server/dom.ts](https://github.com/microsoft/playwright/blob/v1.66.0/packages/playwright-core/src/server/dom.ts). The code coordinates state checks, scrolling, selection of a clickable point, validation of the hit target, and dispatch. The retry loop in `_retryAction` handles recoverable results such as a missing state or an intercepted hit target within the action's deadline. Between attempts it waits 0, 20, 100, 100, and then 500 ms, which is where the `waiting 20ms`, `waiting 100ms`, and `waiting 500ms` lines in the recorded logs come from. The call log folds repeated identical lines into one entry with a count such as `2 ×`. The checks evaluated inside the page are in [injectedScript.ts](https://github.com/microsoft/playwright/blob/v1.66.0/packages/injected/src/injectedScript.ts).

An action timeout bounds the wait for that action. A retrying assertion such as `expect(locator).toHaveText()` separately waits for a postcondition. A successful click only establishes that Playwright completed the action. Confirm the relevant effect, for example a saved row or confirmation message. [Locator API](https://playwright.dev/docs/api/class-locator#locator-click) · [Assertions](https://playwright.dev/docs/test-assertions)

## Trace and reproduction

The Playground serves the live HTML fixture and the saved Playwright traces side by side. The fixture responds to your manual input. The recorded run shows the exact selected state and action, with a fixed 1200 ms timeout, an observed DOM event or the original call log, and a downloadable Chromium trace.

The [complete fixture](/playwright-lab/actionability.html?scene=overlay) can be opened directly. The lab lives in `examples/playwright-lab` in the GimmeJob repository. From the lab directory:

```sh
npm ci
npx playwright-core install chromium --only-shell
npm test
```

The runner reads the same HTML file as the Playground and checks both the action outcome and the event on the target. It also checks the forced, keyboard, inert, and modal cases described above. `npm run record` regenerates the versioned recordings. Open a downloaded ZIP in [Trace Viewer](https://trace.playwright.dev/) to inspect the original run.
