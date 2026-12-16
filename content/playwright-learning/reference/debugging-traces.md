# Debugging, Trace Viewer and Codegen

Start from the first unexpected state. A final screenshot can show an error page while concealing the transition that got there. A trace lets you examine action logs, snapshots, network and console around the transition.

## Reading a failed action

In the [overlay run](/playgrounds/playwright?scene=overlay&action=click&lang=en), inspection shows a resolved locator and an intercepting overlay. Compare snapshots and inspect the hit target in the call log. For an assertion mismatch, compare expected and received values, then correlate the preceding action with Console and Network.

## Capturing a trace

```py
context.tracing.start(screenshots=True, snapshots=True)
page = context.new_page()
page.goto(app_url)
page.get_by_role("button", name="Load orders").click()
expect(page.locator("output")).to_have_text("paid")
context.tracing.stop(path=path)
```

`test_trace_can_be_inspected` verifies the lab's archive. Use `playwright show-trace path/to/trace.zip` or [Trace Viewer](https://trace.playwright.dev/). With Node runner tracing, test metadata and assertions are recorded alongside browser actions. Raw context tracing has a different evidence set. Redact traces before sharing real user sessions.

## Inspector, UI Mode and Codegen

Inspector steps through a live run and highlights matching locators. Try `PWDEBUG=1` or a temporary `page.pause()` locally. UI Mode is the Node runner interface for test execution and watch. Codegen records interactions and suggests selectors. Review those selectors against business semantics, add assertions and make account state explicit before placing generated code in a suite.
