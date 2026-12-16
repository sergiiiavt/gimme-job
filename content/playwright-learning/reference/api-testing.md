# HTTP API and browser sessions

Playwright can prepare state through HTTP and test both a service contract and its visible outcome. Choose whose cookies the request should use.

## Standalone requests

```py
request = playwright.request.new_context(base_url=app_url)
try:
    response = request.get("/api/orders")
    assert response.ok
    assert response.json() == [{"id": 42, "status": "paid"}]
finally:
    request.dispose()
```

This runs in `test_api_context_has_its_own_cookie_jar` against a loopback fixture. By default a non-2xx response can be returned for assertion. `fail_on_status_code` changes that behavior. Dispose explicit request contexts. Their responses are retained so their bodies can be read later.

## Requests associated with a browser context

`page.request` and `browser_context.request` share cookies with the browser context. A request can use the signed-in browser identity, and a Set-Cookie response can update that identity. A standalone context is isolated. Routes that intercept browser traffic are a separate mechanism from APIRequestContext issuing a service request.

## Setup, behavior, and a misleading 200

Prepare per-test entities through an authorized setup endpoint and clean up by their identifiers. Verify behavior at the appropriate boundary. A server permission belongs in an API check, while the visible action and feedback belong in a browser assertion.

A redirect to login can yield a 200 with an HTML body. Check status, final URL and expected response shape. For asynchronous state changes, watch the documented readiness signal with a bounded wait, rather than assuming the response implies immediate UI readiness.
