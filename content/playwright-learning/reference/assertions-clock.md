# Assertions, timeouts and clock

Use the assertion whose condition corresponds to the observable result. The timeout of a click bounds the action. An expectation for the resulting state has its own retry window and can fail after the click succeeded.

## A read versus a retrying assertion

Playground: [Read values](/playgrounds/playwright?topic=reads&lang=en) · [Read vs retry](/playgrounds/playwright?topic=waiting&lang=en).

`assert locator.inner_text() == "Paid"` reads once and compares once after the locator becomes available. `expect(locator).to_have_text("Paid")` re-reads the current element until the matcher passes or its timeout expires. Similarly, `is_visible()` is an immediate check. Use a retrying matcher for a future state and an immediate check deliberately for branching on what exists now.

## Collection and state assertions

Playground: [Assertions](/playgrounds/playwright?topic=expect&lang=en) · [List assertions](/playgrounds/playwright?topic=list-assertions&lang=en).

`to_have_count(n)` retries until the collection has n matches. `to_have_text([...])` matches the entire ordered list; `to_contain_text([...])` matches an ordered subset. `to_be_visible()`, `to_be_attached()`, `to_be_enabled()` and `to_have_value()` check distinct conditions. See [web-first assertions](/learn/automation?topic=playwright-assertions&track=playwright&section=assertions-you-will-use-most&lang=en) for the complete examples.

## Which deadline fired?

Record the exact stack and call log. `locator.click: Timeout …` belongs to an action. A matcher reports expected and received values. Navigation has its own wait settings and lifecycle. Node Playwright Test also imposes a test timeout for the test body with its fixtures and hooks, while assertion timeout is configured separately. A lower-level wait can still be cut short by the surrounding test deadline. The Python pytest plugin has its own fixture setup and does not expose the Node runner's `timeout` configuration. [Timeouts](https://playwright.dev/docs/test-timeouts)

## Advance time inside the page

```py
page.clock.install()
page.set_content("<output>Pending</output><script>setTimeout(() => document.querySelector('output').textContent = 'Paid', 60000)</script>")
expect(page.locator("output")).to_have_text("Pending")
page.clock.fast_forward(60_000)
expect(page.locator("output")).to_have_text("Paid")
```

The lab executes this as `test_retrying_assertion_and_clock`. Install the clock before application code registers timers. `set_fixed_time` fixes the time returned by Date while timers continue. `fast_forward` advances time with at most one firing for due repeating timers. Use `run_for` when each timer tick matters. The browser clock controls page APIs, not server time or completion of a network request.

## Investigating a passing retry

Repeatedly waiting for a missing postcondition can hide why it never occurs. Check the application signal, response or emitted event tied to the state. For event-driven actions, subscribe before the trigger. For an application that updates after a timer, verify both the before-state and after-state under controlled time.
