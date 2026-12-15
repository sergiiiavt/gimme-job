# CI and the capstone project

Tests that only run on someone's laptop protect nobody. This last chapter puts the suite into continuous integration, shows how to read a CI failure, and then walks through the capstone: an end-to-end test that uses everything from the earlier chapters, followed by a project to build yourself.

It covers what a CI job needs, a GitHub Actions workflow, the Docker alternative, triaging failures, the capstone tests, and the exercise.

**Prerequisites:** all earlier chapters, in particular [Authentication](/learn/automation?topic=playwright-authentication&track=playwright), [Network mocking and API testing](/learn/automation?topic=playwright-network-and-api&track=playwright) and [Browsers, devices, parallel runs and retries](/learn/automation?topic=playwright-running-at-scale&track=playwright).

## What a CI job needs

| Need | How |
| --- | --- |
| The same versions as locally | A pinned `requirements.txt`; browsers follow the Playwright version |
| Browsers and their system libraries | `python -m playwright install --with-deps chromium` |
| A target | A base URL: a server the job starts, a preview deployment or a staging host |
| Isolation | Data each test owns, so parallel workers do not collide |
| Evidence on failure | Traces and screenshots uploaded as artifacts |
| A time limit | A job timeout, so a hung test cannot block the queue for hours |

CI machines are smaller and busier than laptops. Playwright's CI guide favours stability over raw speed and suggests few workers there. On a GitHub-hosted runner, two workers is a reasonable start; raise it only if the suite stays green.

## A GitHub Actions workflow

The lab includes a workflow for a project laid out like it:

```yaml
name: Playwright tests

on:
  pull_request:
  push:
    branches: [main]

jobs:
  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v7

      - uses: actions/setup-python@v7
        with:
          python-version: '3.13'
          cache: pip

      - name: Install pinned test dependencies
        run: python -m pip install -r requirements.txt

      - name: Install Chromium and its system libraries
        run: python -m playwright install --with-deps chromium

      - name: Run the suite
        run: python -m pytest -n 2 --tracing retain-on-failure --screenshot only-on-failure --output test-results

      - name: Keep traces of failed tests
        if: failure()
        uses: actions/upload-artifact@v7
        with:
          name: playwright-traces
          path: test-results/
          retention-days: 7
```

`if: failure()` uploads artifacts only when something failed, and a short retention keeps traces, which contain cookies and form data, from living for months. This site runs the lab itself in its own CI on every pull request.

Instead of installing browsers, a job can run inside Microsoft's image, which has Python, Playwright's browsers and their libraries preinstalled. Pin the tag to the Playwright version you install, for example `mcr.microsoft.com/playwright/python:v1.66.0-noble`.

## Triage a CI failure

```diagram
red job
  ├── download the playwright-traces artifact
  ├── open the failed test's trace.zip in trace.playwright.dev
  ├── read the failed action or assertion: expected, actual, call log
  │     ├── the app is wrong ─────────── file a bug, attach the trace
  │     ├── the test looked too early ── replace the read-and-assert with expect
  │     ├── data collided ────────────── give the test its own data
  │     └── environment was down ─────── fix or quarantine the environment, not the test
  └── run it locally with the same seed of data, headed, to confirm the fix
```

Resist re-running the job until it passes. A failure that disappears on re-run is still information: it was flaky in the app or in the test, and the trace of the failed attempt says which.

## Capstone: a release checklist

The capstone tests combine API setup, saved sign-in, page objects, UI actions and assertions on both what the user sees and what the server stored:

```python
def test_release_checklist(api: APIRequestContext, tasks: TasksPage):
    # Arrange through the API: fast, and not what this test is about.
    for title in ["Freeze the branch", "Run the regression suite"]:
        assert api.post("/api/tasks", data={"title": title}).status == 201
    tasks.page.reload()
    expect(tasks.items).to_have_count(5)

    # Act through the UI, the way a user would.
    tasks.complete("Freeze the branch")
    tasks.complete("Run the regression suite")
    expect(tasks.tasks_left).to_have_text("2 tasks left")

    # Assert what the user sees, then what the system stored.
    tasks.show("Done")
    expect(tasks.items).to_contain_text(["Update test data", "Freeze the branch", "Run the regression suite"])
    stored = {task["title"]: task["done"] for task in api.get("/api/tasks").json()}
    assert stored["Freeze the branch"] is True
    assert stored["Run the regression suite"] is True
```

The `tasks` fixture opens the tasks page for a user signed in through saved state:

```python
@pytest.fixture
def tasks(page: Page) -> TasksPage:
    tasks = TasksPage(page)
    tasks.open()
    return tasks
```

Native browser dialogs (`alert`, `confirm`, `prompt`) are dismissed automatically unless you handle them. TaskBoard asks before deleting, so the test answers "Cancel" first and "OK" second, and records what it was asked:

```python
def test_delete_asks_for_confirmation(tasks: TasksPage):
    messages: list[str] = []

    def answer(dialog: Dialog) -> None:
        messages.append(dialog.message)
        if len(messages) == 1:
            dialog.dismiss()
        else:
            dialog.accept()

    tasks.page.on("dialog", answer)
    delete = tasks.page.get_by_role("button", name="Delete Write test plan")
    delete.click()
    expect(tasks.items).to_have_count(3)
    delete.click()
    expect(tasks.items).to_have_count(2)
    assert messages == ['Delete "Write test plan"?'] * 2
```

The validation path gets its own short test, because a failure there should say "validation" and nothing else:

```python
def test_empty_title_is_rejected_in_the_ui(tasks: TasksPage):
    tasks.new_task.fill("   ")
    tasks.add_button.click()
    expect(tasks.page.get_by_role("alert")).to_have_text("Enter a task title")
    expect(tasks.items).to_have_count(3)
```

## The exercise

Extend the lab, test first. Each step uses one chapter:

| Step | Add | Chapter |
| --- | --- | --- |
| 1 | A test that the "Active" filter hides finished tasks | Locators, Assertions |
| 2 | A page-object method `delete(title)` that handles the dialog | Fixtures and page objects |
| 3 | A test that a member calling `POST /api/tasks/clear-completed` gets HTTP 403 | Network and API |
| 4 | A mocked empty response for the Done filter, and a check of the empty state | Network and API |
| 5 | Run the suite in Firefox and WebKit and fix what differs | Running at scale |
| 6 | Make one test fail on purpose, push it, and triage it from the CI trace | CI |

Done well, the result is a suite of about sixty tests that runs in well under a minute, signs in once per worker, never sleeps, and leaves a trace for every failure. That is the shape of a Playwright suite a team can keep.

## Common mistakes

- **Unpinned versions on CI.** The job installs a new Playwright, and tests break with no code change.
- **No artifacts.** A red job without a trace is a guessing game. Upload `test-results` on failure.
- **Long artifact retention.** Traces hold session data. Keep them for days, not months.
- **Re-running until green.** The failed attempt is the interesting one; open its trace.
- **One giant end-to-end test.** When it fails, nobody knows which behaviour broke. Keep capstone tests focused on one journey each.

## Summary

- A CI job needs pinned versions, browsers with system libraries, a base URL, isolated data, artifacts and a timeout.
- Upload traces only on failure and keep them briefly.
- Triage from the trace: app defect, early read, data collision or environment.
- Good end-to-end tests arrange through the API, act through the UI, and assert on both the screen and stored data.
- Native dialogs are dismissed by default; handle them with `page.on("dialog", ...)` when the test cares.
