# Network mocking and API testing

A browser test usually depends on a backend you do not fully control. Playwright sits between the page and the network, so a test can replace a response, fail a request on purpose, change real data on the way through, or wait for a specific call. The same library also sends HTTP requests directly, which makes it a capable API testing tool and a fast way to prepare data for UI tests.

This chapter covers routing, mocking responses, simulating failures, patching real responses, waiting for network calls, API tests with `APIRequestContext`, and combining API setup with UI checks.

**Prerequisites:** [Authentication and saved state](/learn/automation?topic=playwright-authentication&track=playwright). Basic HTTP (methods, status codes, JSON).

## How routing works

`page.route(pattern, handler)` registers a handler for every request whose URL matches. The request stops in Playwright until the handler decides what happens:

```diagram
page ── fetch("/api/tasks?filter=all") ──► route handler
                                              ├─ route.fulfill(...)   answer without the server
                                              ├─ route.abort(...)     fail like a broken network
                                              ├─ route.fetch()        call the server, then edit the answer
                                              └─ route.continue_()    let it through unchanged
```

| Method | Use it to |
| --- | --- |
| `route.fulfill(json=..., status=...)` | Return a fixed response: empty lists, errors, edge cases |
| `route.abort("connectionfailed")` | Simulate a network failure |
| `route.fetch()` then `route.fulfill(response=..., json=...)` | Keep real data but change part of it |
| `route.continue_()` | Pass the request on, optionally with changed headers or body |
| `route.fallback()` | Hand the request to the next matching handler |

Patterns are globs or regexes matched against the full URL. TaskBoard's list request always carries a query string, so `**/api/tasks?*` matches it and leaves `POST /api/tasks` alone. A route added to `context` instead of `page` applies to every page in that context.

## Mock a response

The empty state is easy to forget and awkward to set up with real data. A mock makes it one line:

```python
def test_mocked_empty_list_shows_the_empty_state(page: Page):
    page.route("**/api/tasks?*", lambda route: route.fulfill(json=[]))
    page.goto("/tasks")
    expect(page.get_by_text("No tasks yet")).to_be_visible()
    expect(page.get_by_test_id("tasks-left")).to_have_text("0 tasks left")
```

Register routes before the action that triggers the request, here before `goto`. A route added after the request was sent has nothing to intercept.

## Simulate failures

Error handling is where front ends are weakest and test suites are thinnest, because real servers rarely fail on cue. A handler can fail the first call and let the retry through:

```python
def test_server_error_shows_retry_and_recovers(page: Page):
    failures = {"left": 1}

    def fail_once(route: Route) -> None:
        if failures["left"]:
            failures["left"] -= 1
            route.fulfill(status=500, json={"error": "boom"})
        else:
            route.continue_()

    page.route("**/api/tasks?*", fail_once)
    page.goto("/tasks")
    expect(page.get_by_role("alert")).to_have_text("Could not load tasks. Try again.")
    page.get_by_role("button", name="Retry").click()
    expect(page.get_by_test_id("task-item")).to_have_count(3)
```

A dropped connection is different from an HTTP 500: `fetch` rejects instead of returning a response. TaskBoard logs it to the console, and the test listens for that:

```python
def test_network_failure_is_logged_to_the_console(page: Page):
    errors: list[str] = []
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.route("**/api/tasks?*", lambda route: route.abort("connectionfailed"))
    page.goto("/tasks")
    expect(page.get_by_role("alert")).to_be_visible()
    assert any("Task list request failed" in text for text in errors)
```

## Patch a real response

Sometimes you want the real backend with one change: a very long title, an unusual status, an extra item. `route.fetch()` performs the request and returns the response for you to edit:

```python
def test_patch_a_real_response(page: Page):
    def add_long_title(route: Route) -> None:
        response = route.fetch()
        tasks = response.json()
        tasks.append({"id": 999, "title": "A" * 120, "done": False})
        route.fulfill(response=response, json=tasks)

    page.route("**/api/tasks?*", add_long_title)
    page.goto("/tasks")
    expect(page.get_by_test_id("task-item")).to_have_count(4)
    expect(page.get_by_test_id("tasks-left")).to_have_text("3 tasks left")
```

Keeping status and headers from the real response, and changing only the body, keeps the test close to production. For whole recorded sessions, `page.route_from_har()` replays a HAR file instead.

## Wait for a specific call

When the outcome of a click is a request, wait for that request explicitly. `expect_response` is a context manager: start waiting, perform the action inside the block, then read the response:

```python
def test_wait_for_the_request_the_click_sends(page: Page):
    tasks = TasksPage(page)
    tasks.open()
    tasks.new_task.fill("Watch the network")
    with page.expect_response(lambda response: response.url.endswith("/api/tasks") and response.request.method == "POST") as created:
        tasks.add_button.click()
    assert created.value.status == 201
    assert created.value.json()["title"] == "Watch the network"
```

Starting the wait before the click is the point: if you clicked first and then started waiting, a fast response could arrive in between and the wait would hang until the timeout. `expect_request`, `expect_event` and `expect_popup` follow the same pattern.

## API tests with `APIRequestContext`

`playwright.request.new_context()` creates an HTTP client with a base URL, default headers and a cookie jar. It needs no browser, so API tests run in milliseconds. The lab's `api` fixture signs in once and reuses the session cookie:

```python
def test_api_validates_the_title(api: APIRequestContext):
    response = api.post("/api/tasks", data={"title": "   "})
    assert response.status == 422
    assert response.json() == {"error": "title_required"}


def test_api_requires_a_session(playwright, base_url: str):
    anonymous = playwright.request.new_context(base_url=base_url)
    response = anonymous.get("/api/tasks")
    assert response.status == 401
    anonymous.dispose()
```

Passing a dictionary as `data` sends it as JSON. `form=` sends a form, `multipart=` a file upload, `params=` a query string. A response with a 4xx or 5xx status does not raise; check `response.status` or `response.ok` yourself, as with any HTTP client. Dispose of contexts you create.

| Check | Example |
| --- | --- |
| Status | `assert response.status == 201` |
| Body | `assert response.json()["title"] == "..."` |
| Headers | `assert response.headers["content-type"] == "application/json"` |
| Rejection | `assert anonymous.get("/api/tasks").status == 401` |

## API setup, UI assertion

Preparing data through the UI is slow and makes a test fail for reasons unrelated to its subject. Create data through the API, then check the screen:

```python
def test_seed_through_the_api_check_in_the_ui(api: APIRequestContext, page: Page):
    created = api.post("/api/tasks", data={"title": "Seeded by the API"})
    assert created.status == 201
    tasks = TasksPage(page)
    tasks.open()
    expect(tasks.item("Seeded by the API")).to_be_visible()
    expect(tasks.tasks_left).to_have_text("3 tasks left")
```

The API client and the browser are separate clients signed in as the same user, so the server sees one account and two sessions. `page.request` is an alternative that shares the browser context's cookies.

## Common mistakes

- **Routing after navigation.** The request has already gone. Register routes first.
- **Mocking the feature under test.** Mock the dependency, such as a failing payment provider, not the behaviour you claim to verify.
- **Patterns that match too much.** `**/api/tasks*` would also catch `POST /api/tasks` and break the add form. Make patterns specific.
- **Clicking, then waiting for the response.** Start `expect_response` first and click inside the block.
- **Treating a 500 as an exception.** API responses with error statuses are returned, not raised; assert the status.

## Summary

- `page.route` intercepts matching requests; the handler fulfils, aborts, fetches and edits, or continues them.
- Mocks make empty states, errors and edge cases cheap to test.
- `route.fetch()` keeps the real backend and changes one detail.
- `expect_response` waits for the request an action sends; start it before the action.
- `APIRequestContext` tests HTTP endpoints directly and prepares data for UI tests in milliseconds.
