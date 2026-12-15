# Debugging: traces, inspector and codegen

A failing UI test is a question: what did the page look like, and what did Playwright try, at the moment it failed? Playwright records enough to answer that after the fact, and gives you tools to step through a test live. Using them in the right order turns most failures into a five-minute job instead of an afternoon of re-running with print statements.

This chapter covers a debugging order that works, traces from pytest, recording traces yourself, the inspector, codegen, screenshots and video, and capturing what the page reports about itself.

**Prerequisites:** [Network mocking and API testing](/learn/automation?topic=playwright-network-and-api&track=playwright) and [Actionability and auto-waiting](/learn/automation?topic=playwright-actionability&track=playwright).

## A debugging order

```diagram
1. read the error ── expected vs actual, call log, aria snapshot
        │ not enough?
2. open the trace ── DOM before and after each action, network, console
        │ still unclear?
3. re-run that one test headed ── --headed --slowmo 500
        │ need to poke at the page?
4. pause in the inspector ── PWDEBUG=1 or page.pause()
```

Most failures stop at step 1 or 2. A failed assertion prints the expected and the actual value, a call log of what Playwright waited for, and an aria snapshot of the element. A failed action prints the check that did not pass, for example `element is not enabled` or which element `intercepts pointer events`. Read that before touching code.

## Traces from pytest

A trace is a ZIP file with every action, a DOM snapshot before and after it, network requests, console messages and the test source. pytest-playwright records one per test:

| Option | Keeps |
| --- | --- |
| `--tracing on` | A trace for every test |
| `--tracing retain-on-failure` | Traces of failed tests only: the usual choice, locally and on CI |
| `--screenshot only-on-failure` | A screenshot when a test fails |
| `--video retain-on-failure` | A video of failed tests |
| `--output DIR` | Where artifacts go; `test-results` by default |

The lab's `pytest.ini` sets the first two of the failure options. A failing test leaves a folder named after it:

```text
test-results/tests-test-01-first-test-py-test-home-page-has-title-and-heading-chromium/
    trace.zip
    test-failed-1.png
```

Open it with the bundled viewer, or drag the file onto trace.playwright.dev, which reads it in the browser without uploading it:

```bash
python -m playwright show-trace test-results/<test folder>/trace.zip
```

In the viewer, pick the failed action, then compare the Before and After snapshots. The Log tab shows the same call log as the error. The Network tab shows whether the data the page needed ever arrived, which separates a slow backend from a broken locator.

## Recording a trace yourself

Sometimes you want a trace of one part of a flow, or of a context you created. The plugin's `--tracing` option already traces the default `context`, and starting a second trace on it fails with "Tracing has been already started". The lab gives manual tracing its own context:

```python
@pytest.fixture
def own_context(browser: Browser, base_url: str, alice_state: Path):
    # --tracing in pytest.ini already traces the default `context` fixture,
    # so manual tracing gets a context of its own.
    context = browser.new_context(base_url=base_url, storage_state=alice_state)
    yield context
    context.close()


def test_record_a_trace_for_one_flow(own_context: BrowserContext, tmp_path: Path):
    own_context.tracing.start(screenshots=True, snapshots=True, sources=True)
    tasks = TasksPage(own_context.new_page())
    tasks.open()
    tasks.add("Traced task")
    trace = tmp_path / "trace.zip"
    own_context.tracing.stop(path=trace)
    with zipfile.ZipFile(trace) as archive:
        assert "trace.trace" in archive.namelist()
```

Long flows are easier to read in the viewer when steps are grouped:

```python
def test_group_steps_in_the_trace(own_context: BrowserContext, tmp_path: Path):
    own_context.tracing.start(snapshots=True)
    own_context.tracing.group("Add a task")
    tasks = TasksPage(own_context.new_page())
    tasks.open()
    tasks.add("Grouped step")
    own_context.tracing.group_end()
    own_context.tracing.stop(path=tmp_path / "grouped.zip")
    assert (tmp_path / "grouped.zip").stat().st_size > 0
```

Traces contain whatever the page showed and sent: cookies, tokens, form data. Treat them like logs from production. Keep them as short-lived CI artifacts, not files you commit or attach to public tickets.

## The inspector

To step through a test live, set `PWDEBUG=1` and disable pytest's output capture:

```bash
PWDEBUG=1 python -m pytest -s tests/test_05_fixtures_page_objects.py -k add_and_complete
```

The browser opens headed, the default timeout becomes 0 (no timeout), and the Playwright Inspector pauses before the first action. You can step action by action, see which element each locator highlights, and try locators against the live page. To skip straight to an interesting point, put `page.pause()` in the test where you want to stop, run in debug mode, and click Resume: the test runs until it reaches the pause. Remove it before committing.

On Windows PowerShell, set the variable first with `$env:PWDEBUG=1`, then run pytest.

## Codegen

`playwright codegen` opens a browser and writes code as you click:

```bash
python -m playwright codegen --target python-pytest http://127.0.0.1:8000/login
```

It is good at one thing: finding a sensible locator for an element you are not sure how to reach. It is poor at writing tests. A recording has no assertions worth keeping, no fixtures, no data setup and every incidental click you made. Use it to discover locators, then write the test yourself with page objects and real assertions.

## Screenshots, video and readable logs

Screenshots of one element are smaller and easier to compare than full pages:

```python
def test_screenshot_of_one_element(page: Page, tmp_path: Path):
    TasksPage(page).open()
    path = tmp_path / "list.png"
    page.get_by_role("list", name="Tasks").screenshot(path=path)
    assert path.read_bytes()[:4] == b"\x89PNG"
```

`describe()` gives a locator a human name in call logs and traces, which helps when a page object builds a long chain:

```python
def test_describe_a_locator_for_readable_logs(page: Page):
    TasksPage(page).open()
    counter = page.get_by_test_id("tasks-left").describe("tasks left counter")
    expect(counter).to_have_text("2 tasks left")
```

Video is the most expensive artifact and the least precise; a trace shows the same moments with the DOM attached. Record video only where a reviewer without Playwright needs to watch the failure.

## What the page reports

Front-end errors often explain a UI failure before any locator does. Collect uncaught exceptions with the `pageerror` event, and console output with `console`:

```python
def test_page_errors_are_collected(page: Page):
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(error.message))
    page.goto("/tasks")
    page.evaluate("setTimeout(() => { throw new Error('render failed') })")
    expect(page.get_by_test_id("task-item")).to_have_count(3)
    page.wait_for_timeout(100)
    assert errors == ["render failed"]
```

The short `wait_for_timeout` is here only because the error is thrown by a timer the test itself scheduled. In normal tests, wait for a state with `expect`, never for a duration.

## Common mistakes

- **Re-running a failure ten times instead of opening the trace.** The trace already has the DOM at the moment of failure.
- **Starting a second trace on the plugin's context.** It fails; use `--tracing` or a context of your own.
- **Committing `page.pause()`.** CI hangs until the job timeout.
- **Pasting a codegen recording as a test.** Keep the locators, write the test.
- **Sharing traces publicly.** They hold cookies and form data.

## Summary

- Read the error first: expected and actual values, call log and aria snapshot answer most failures.
- `--tracing retain-on-failure` keeps a trace of every failed test under `test-results`.
- Open traces with `playwright show-trace` or trace.playwright.dev and compare Before and After snapshots.
- `PWDEBUG=1 pytest -s` or `page.pause()` stops a test in the inspector.
- Codegen is a locator finder, not a test writer.
- Collect `pageerror` and `console` events to see what the page reported.
