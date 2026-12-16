# Network, mocks, HAR and WebSocket

Observe a response when it is evidence. Install a route when the test needs to change what the browser receives. Register both handlers before the triggering action, and narrow the matcher by URL, method or operation.

## Requests and their visible effects

```py
with page.expect_response(lambda response: response.url.endswith("/api/orders")) as pending:
    page.get_by_role("button", name="Load orders").click()
assert pending.value.status == 200
expect(page.locator("output")).to_have_text("refunded")
```

The lab's `test_mocked_network_is_observable` installs `page.route("**/api/orders", lambda route: route.fulfill(json=[{"id": 42, "status": "refunded"}]))` before navigation. One assertion verifies the response and the other verifies the rendered effect.

## Forward, replace, or abort

`continue_()` forwards immediately and skips remaining matching handlers. `fallback()` passes to the next handler. `fulfill()` supplies a response and `abort()` simulates a transport failure. `route.fetch()` reads the upstream response so you can retain its shape and replace selected values. Page routing takes precedence over context routing. A context route can intercept the first request of a newly opened page.

Service workers may handle requests before they reach ordinary routes. A new context with `service_workers="block"` helps when the worker is incidental to the test. For an actual service-worker test, inspect that layer directly. Routing disables HTTP caching as documented by the route APIs.

## Recorded HAR and socket traffic

`test_replay_har` records a fixture using `record_har_path`, closes the context to finish writing, then replays through `route_from_har(har, not_found="abort")` in a fresh context. Abort exposes unrecorded traffic. Remove credentials and private bodies before sharing an archive. A concise route fixture is easier to review when a test exercises one response.

Observe WebSocket frame events from a socket returned by the `websocket` event. Register `route_web_socket()` before opening a socket when testing a mocked exchange. Under failure, distinguish an HTTP error response from an aborted request. They take different browser code paths and may need separate UI assertions.
