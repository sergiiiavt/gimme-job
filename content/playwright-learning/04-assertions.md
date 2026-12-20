# Web-first assertions

A UI test fails for two kinds of reasons: the application is wrong, or the test looked too early. Playwright's `expect` removes most of the second kind. It re-checks the condition until it holds or a timeout runs out, so the test waits for the state it needs instead of for a guessed duration.

This chapter covers why plain asserts race the page, the assertions you will use most, negation and timeouts, matching text exactly, soft assertions, and what to assert in the first place.

**Prerequisites:** [Locators](/learn/automation?topic=playwright-locators&track=playwright) and [Actionability and auto-waiting](/learn/automation?topic=playwright-actionability&track=playwright).

[Technical reference: assertions and clock](/learn/automation?topic=playwright-ref-assertions-clock&track=playwright-reference&lang=en).

## A plain assert races the page

Playground: [Read values](/playgrounds/playwright?topic=reads&lang=en) · [Read vs retry](/playgrounds/playwright?topic=waiting&lang=en).

TaskBoard loads its list from the API after the page itself has loaded. With `?delay=1000` the API answers a second later. Reading the counter once gets whatever is on screen at that instant:

```python
def test_reading_a_value_once_races_the_page(page: Page):
    page.goto("/tasks?delay=1000")
    snapshot = page.get_by_test_id("tasks-left").inner_text()
    assert snapshot == ""
    expect(page.get_by_test_id("tasks-left")).to_have_text("2 tasks left")
```

The test passes only because it asserts the empty value on purpose. Written the usual way, `assert counter.inner_text() == "2 tasks left"` would fail on a slow machine and pass on a fast one: the definition of a flaky test. The `expect` line waits for the text to arrive.

```diagram
plain assert:   read ──► compare ──► fail (data not there yet)
expect:         read ──► compare ──► retry ──► … ──► pass (data arrived)
                                       └── or fail after the timeout, with a call log
```

## Assertions you will use most

Playground: [Assertions](/playgrounds/playwright?topic=expect&lang=en) · [Hidden elements](/playgrounds/playwright?topic=hidden&lang=en) · [Element states](/playgrounds/playwright?topic=visibility&lang=en).

| Assertion | Waits until |
| --- | --- |
| `to_be_visible()`, `to_be_hidden()` | The element is shown, or is hidden or absent |
| `to_have_text(text)` | The full text matches a string, a regex or, for a list, each item in order |
| `to_contain_text(text)` | The text contains the value; with a list, each value appears in a matching element, in order |
| `to_have_count(n)` | The locator matches exactly `n` elements |
| `to_have_value(value)` | An input's current value matches |
| `to_be_checked()`, `to_be_enabled()`, `to_be_disabled()` | The control is in that state |
| `to_have_attribute(name, value)`, `to_have_class(value)` | An attribute or class matches |
| `to_have_accessible_name(name)`, `to_have_role(role)` | Accessibility properties match |
| `expect(page).to_have_url(url)`, `to_have_title(title)` | The page has navigated, or has the title |

A slow list shows several of them waiting in turn:

```python
def test_web_first_assertion_waits_for_slow_data(page: Page):
    page.goto("/tasks?delay=1500")
    expect(page.get_by_test_id("task-item")).to_have_count(3)
    expect(page.get_by_test_id("tasks-left")).to_have_text("2 tasks left")
    expect(page.get_by_test_id("loading")).to_be_hidden()
```

State assertions are often clearer than text:

```python
def test_checkbox_and_attribute_state(page: Page):
    page.goto("/tasks")
    done = page.get_by_test_id("task-item").filter(has_text="Update test data")
    expect(done.get_by_role("checkbox")).to_be_checked()
    expect(done).to_have_class("done")
    expect(page.get_by_role("button", name="All")).to_have_attribute("aria-pressed", "true")
```

## Negation, regex and timeouts

Every assertion has a `not_` form: `not_to_be_visible()`, `not_to_have_text()`, `not_to_have_attribute()`. A negative assertion also waits, until the condition stops being true. `expect(alert).not_to_be_visible()` passes as soon as the alert is gone, and fails only if it is still there at the timeout.

The default timeout is 5 seconds. Pass `timeout=` to one assertion when you know an operation is slow, or call `expect.set_options(timeout=...)` once to change the default. Raising it everywhere hides slow pages and makes failures take longer to report.

```python
def test_text_regex_negation_and_custom_timeout(page: Page):
    page.goto("/tasks?delay=2000")
    items = page.get_by_test_id("task-item")
    expect(items.first).to_have_text(re.compile(r"^Write"), timeout=8000)
    expect(items).to_contain_text(["Write test plan", "Update test data"])
    expect(page.get_by_role("alert")).not_to_be_visible()
    expect(page).to_have_url(re.compile(r"/tasks\?delay=2000$"))
```

## What `to_have_text` compares

Playground: [List assertions](/playgrounds/playwright?topic=list-assertions&lang=en).

`to_have_text` compares the element's whole text, including its descendants. A TaskBoard row holds the title and a "Delete" button, so the row's text is "Update test dataDelete":

```python
def test_filter_shows_only_finished_tasks(tasks_page: TasksPage):
    tasks_page.show("Done")
    expect(tasks_page.items).to_have_count(1)
    expect(tasks_page.items).to_have_text(["Update test dataDelete"])
    expect(tasks_page.items).to_contain_text(["Update test data"])
```

The first assertion is correct but brittle, because it depends on what else is in the row. Either assert on a narrower element (the label inside the row) or use `to_contain_text`. When a text assertion fails, the error shows the expected and actual values and an aria snapshot of the element, which usually makes the mismatch obvious.

## Soft assertions

A normal failed `expect` stops the test. `expect.soft` records the failure and lets the test continue, which helps when one page has several independent things to check:

```python
def test_soft_assertions_report_every_failure_at_the_end(page: Page):
    page.goto("/tasks")
    expect.soft(page.get_by_role("heading", name="Tasks")).to_be_visible()
    expect.soft(page.get_by_test_id("task-item")).to_have_count(3)
    expect.soft(page.get_by_test_id("tasks-left")).to_have_text("2 tasks left")
```

In Python this needs pytest-playwright: the plugin collects soft failures during the test and, when it ends, fails it with one `ExceptionGroup` that lists every miss. Use soft assertions for independent checks only. If later steps depend on an earlier check, a soft failure just produces a cascade of confusing errors.

## What to assert

An assertion should check what the user, or the next system, relies on: the saved row, the error message, the new URL, the item count. Two rules keep assertions honest:

- **Assert the outcome, not the action.** `click()` returning means the click was sent. `expect(row).to_be_visible()` means the task exists.
- **Assert once per behaviour.** Ten assertions on styling details make a test fail for reasons nobody cares about. Pick the few facts that prove the behaviour.

| Instead of | Assert |
| --- | --- |
| `assert locator.is_visible()` | `expect(locator).to_be_visible()` |
| `assert locator.inner_text() == "Saved"` | `expect(locator).to_have_text("Saved")` |
| `time.sleep(2)` then `assert` | Just the `expect`, which waits |
| `assert page.url == ".../tasks"` | `expect(page).to_have_url(...)` |
| Counting `all()` with `len()` | `expect(locator).to_have_count(n)` |

## Common mistakes

- **Using `is_visible()` or `inner_text()` in an `assert`.** These read once. They are for branching logic, not for checking state.
- **Global timeout inflation.** A 30-second default turns every real failure into a 30-second wait.
- **Asserting text on a container.** The row's text includes its buttons. Target the element that holds the text.
- **Soft assertions on dependent steps.** Use them for independent checks on one screen.
- **Not asserting at all after an action.** A test that only clicks proves only that the click did not throw.

## Summary

- `expect` retries until the condition holds; a plain `assert` checks once and races the page.
- Prefer state assertions (`to_be_checked`, `to_have_count`, `to_have_url`) over parsing text.
- Negative assertions wait for the condition to stop being true.
- `to_have_text` compares the whole text of the element and its descendants.
- `expect.soft` collects failures and reports them together when the test ends.
