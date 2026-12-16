# Browser, context, page and driver

A browser process can host many isolated BrowserContexts. Each context can own multiple Pages, and each page contains a tree of Frames. Choose the owner by lifetime. The browser is the expensive shared process. The context owns test state. Page and Frame are where you locate elements and perform actions.

## Object lifetime

Use BrowserContext as the unit of isolation. A second Page inside the same context shares cookies with the first. A second context gives a separate cookie jar and origin storage. Closing the context closes its pages and finalizes relevant artifacts such as recorded video or HAR. Give explicitly created contexts a `finally` or fixture teardown.

```py
context = browser.new_context()
try:
    page = context.new_page()
    page.goto(app_url)
    expect(page.get_by_role("button", name="Load orders")).to_be_visible()
finally:
    context.close()
```

This example runs as `test_browser_context_lifecycle` in the Python lab. For exact install commands see [Python and pytest](/learn/automation?topic=playwright-ref-python-pytest&track=playwright-reference).

## What happens after a call

The Python client starts a bundled driver process and communicates with it over a pipe. The driver owns the browser connection. The Node library can instantiate its driver locally. A Locator is a recipe the driver evaluates at action time. The browser-side injected script can inspect geometry and hit targets, while native-style input is sent through the browser engine's adapter. See the [Python transport source for 1.66.0](https://github.com/microsoft/playwright-python/blob/v1.66.0/playwright/_impl/transport.py) and [the driver entry point](https://github.com/microsoft/playwright/blob/v1.66.0/packages/playwright-core/src/cli/driver.ts).

## Choosing a connection

Use `launch()` when your process owns the browser. Use `connect()` with a Playwright server and match the server and client major/minor version. `connect_over_cdp()` attaches to Chromium through CDP and exposes a lower-fidelity connection. The existing default context reflects the attached browser's state. For fresh isolated tests, launch a matching browser with new contexts. [BrowserType API](https://playwright.dev/python/docs/api/class-browsertype)

## A state leak with a misleading symptom

If two tabs unexpectedly share a login, inspect the contexts that created them. A tab opened via `context.new_page()` reuses that context. A fixture that holds a Page at session scope can carry navigation, handlers and state across tests. Check context ownership before adding cleanup or retries. [Browser contexts and auth](/learn/automation?topic=playwright-ref-contexts-auth&track=playwright-reference)
