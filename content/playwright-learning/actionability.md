# Actionability and auto-waiting

When `locator.click()` waits, the action log can tell you whether the locator failed to find an element or whether it found a target that cannot receive the action yet. A button can be visible and enabled while an overlay receives the pointer input at its coordinates. [Inspect that case in the Playground](/playgrounds/playwright?scene=overlay&action=click&lang=en).

## Action matrix

The checks depend on the API. The table covers a subset of actions. A dash means that the action does not require that check.

| Action | Visible | Stable | Receives events | Enabled | Editable | Not inert |
| --- | --- | --- | --- | --- | --- | --- |
| [`click()`](/playgrounds/playwright?scene=ready&action=click&lang=en) | Yes | Yes | Yes | Yes | — | Yes |
| [`hover()`](/playgrounds/playwright?scene=ready&action=hover&lang=en) | Yes | Yes | Yes | — | — | — |
| `fill()` | Yes | — | — | Yes | Yes | Yes |
| `screenshot()` | Yes | Yes | — | — | — | — |

The [official matrix](https://playwright.dev/docs/actionability) lists the remaining actions. For commands targeting one element, locator resolution also has to be unambiguous. Multiple matches produce a strictness violation. The action can also time out while waiting for a match or a required state.

## Pointer events

`intercepts pointer events` means the hit target at the chosen point is outside the intended element. The center of the Save button, for example, may be behind a backdrop even when the button's text is visible. In the [overlay recording](/playgrounds/playwright?scene=overlay&action=click&lang=en), the locator resolves and the element is visible, enabled, and stable. The action log then identifies the overlay. [Hover on the same fixture](/playgrounds/playwright?scene=overlay&action=hover&lang=en) waits for the same reason.

In Trace Viewer, select the failed action, check the action log for the intercepting element, and inspect the snapshot around the target. If the overlay is a dialog the user must dismiss, dismiss it in the test. If it marks a transition, wait for the app's observable completion condition. If it unexpectedly covers a usable control, preserve the trace as evidence of the UI defect.

`click({ force: true })` skips the check that the target receives pointer events. Browser hit testing still applies to the dispatched input. A forced call can return while the overlay receives the click, so assert the effect the user should observe.

## Enabled

[Clicking the disabled button](/playgrounds/playwright?scene=disabled&action=click&lang=en) waits for the enabled check and ends with `element is not enabled` in the log. [Hovering over that same button](/playgrounds/playwright?scene=disabled&action=hover&lang=en) completes and the fixture records a `pointerenter` event. This is useful when a tooltip explains why a control is disabled.

In a real flow, inspect what enables the control, such as a valid form, a loaded permission, or a completed request. Playwright's enabled state also accounts for supported HTML disabled states and `aria-disabled` ancestry. [Enabled definition](https://playwright.dev/docs/actionability#enabled).

## Visibility

The fixture's hidden button stays in the DOM. The test-id locator still resolves, while [the click log](/playgrounds/playwright?scene=hidden&action=click&lang=en) reports `element is not visible`. This is distinct from waiting for an element to be added. Playwright's visible check uses a non-empty bounding box and computed visibility. An element with `opacity: 0` can meet that definition. [Visibility definition](https://playwright.dev/docs/actionability#visible).

Stability is a separate check. Playwright looks for the same bounding box across at least two consecutive animation frames. If it reports an unstable element, inspect movement and layout changes around the target rather than treating a captured still image as proof of readiness. [Stability definition](https://playwright.dev/docs/actionability#stable).

## Implementation in Playwright 1.66.0

Follow the pointer action from `_retryPointerAction` into `_performPointerAction` in [server/dom.ts](https://github.com/microsoft/playwright/blob/v1.66.0/packages/playwright-core/src/server/dom.ts). The code coordinates state checks, scrolling, selection of a clickable point, validation of the hit target, and dispatch. The retry loop handles recoverable results such as a missing state or an intercepted hit target within the action's deadline. The checks evaluated inside the page are in [injectedScript.ts](https://github.com/microsoft/playwright/blob/v1.66.0/packages/injected/src/injectedScript.ts).

An action timeout bounds the wait for that action. A retrying assertion such as `expect(locator).toHaveText()` separately waits for a postcondition. A successful click only establishes that Playwright completed the action. Confirm the relevant effect, for example a saved row or confirmation message. [Locator API](https://playwright.dev/docs/api/class-locator#locator-click) · [Assertions](https://playwright.dev/docs/test-assertions)

## Trace and reproduction

The Playground serves the live HTML fixture and the saved Playwright traces side by side. The fixture responds to your manual input. The recorded run shows the exact selected state and action, with a fixed 1200 ms timeout, an observed DOM event or the original failure log, and a downloadable Chromium trace.

The [complete fixture](/playwright-lab/actionability.html?scene=overlay) can be opened directly. The lab lives in `examples/playwright-lab` in the GimmeJob repository. From the lab directory:

```sh
npm ci
npx playwright-core install chromium --only-shell
npm test
```

The runner reads the same HTML file as the Playground and checks both the action outcome and the event on the target. `npm run record` regenerates the versioned recordings. Open a downloaded ZIP in [Trace Viewer](https://trace.playwright.dev/) to inspect the original run.
