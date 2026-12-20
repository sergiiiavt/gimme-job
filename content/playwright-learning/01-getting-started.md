# Getting started with Playwright for Python

Playwright drives real Chromium, Firefox and WebKit browsers from a test. This path teaches it the way most Python teams use it: through pytest and the `pytest-playwright` plugin, with the synchronous API. Every Python example in the ten chapters is copied from a lab that runs in this site's CI, so the code you read is code that passed.

This chapter covers the pieces involved, installation, the first test, the base URL, how to run tests, and how the lab is laid out. The next chapter, [Locators](/learn/automation?topic=playwright-locators&track=playwright), is where real test writing starts.

**Prerequisites:** basic Python (functions, imports, a virtual environment) and a first look at pytest. The [Test automation](/learn/automation) path covers why UI tests are worth the cost and when they are not.

## How the pieces fit

Four layers sit between your test and the page:

```diagram
your test (pytest function)
   │ asks for fixtures: page, context, browser
pytest-playwright plugin ── CLI options: --browser, --headed, --tracing …
   │ creates and closes them around each test
playwright (Python package, sync API)
   │ sends commands over a pipe
Playwright driver (bundled Node.js process)
   │ speaks each engine's protocol
Chromium · Firefox · WebKit (browser builds downloaded by `playwright install`)
```

The Python package ships its own driver, so you do not install Node.js. The browsers are separate downloads, pinned to the Playwright version: Playwright 1.66.0 expects specific builds of each engine, and `playwright install` fetches exactly those.

| Piece | What it gives you |
| --- | --- |
| `playwright` | The API: `Page`, `Locator`, `expect`, network routing, tracing |
| `pytest-playwright` | Fixtures (`page`, `context`, `browser`, `new_context`), CLI options, artifacts on failure |
| pytest | Test discovery, fixtures, parametrization, plugins such as pytest-xdist |
| Browser builds | Chromium, Firefox and WebKit matched to the installed Playwright version |

Playwright also has an async API (`playwright.async_api`). It needs a separate plugin, `pytest-playwright-asyncio`. Unless your code under test is itself asyncio-based, the sync API is simpler to read and debug, and it is what this path uses.

## Installation

Pin versions. A Playwright upgrade changes browser builds, and an unpinned install on CI is how a suite breaks overnight without a single code change. The lab's `requirements.txt` pins everything:

```text
playwright==1.66.0
pytest==9.2.0
pytest-playwright==0.10.0
pytest-xdist==3.9.0
pytest-rerunfailures==16.7
```

Then install the packages and a browser:

```bash
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m playwright install chromium
```

On a Linux CI machine, add `--with-deps` so Playwright also installs the system libraries the browser needs. Install only the engines you run: Chromium alone is enough to start, and every engine you add is another download and another column of failures to triage.

## The first test

```python
def test_home_page_has_title_and_heading(page: Page):
    page.goto("/")
    expect(page).to_have_title("TaskBoard")
    expect(page.get_by_role("heading", name="TaskBoard")).to_be_visible()
```

Three things happen without any setup code. The plugin launches a browser once per session, creates a fresh browser context for this test, and opens a page in it. When the test ends, the context is closed, so cookies and storage never leak into the next test.

`page.goto("/")` works because of a base URL. `expect(...)` is Playwright's assertion. Unlike a plain `assert`, it retries until the condition holds or the timeout (5 seconds by default) runs out. [Web-first assertions](/learn/automation?topic=playwright-assertions&track=playwright) explains why that matters more than anything else in UI testing.

A slightly longer test shows the usual rhythm, locate, act, assert:

```python
def test_wrong_password_shows_an_error(page: Page):
    page.goto("/login")
    page.get_by_label("Email").fill("alice@example.test")
    page.get_by_label("Password").fill("wrong")
    page.get_by_role("button", name="Sign in").click()
    expect(page.get_by_role("alert")).to_have_text("Invalid email or password")
```

There is no `sleep` and no explicit wait. `fill` and `click` wait for their targets, and the assertion waits for the alert. The test reads like a description of what a user does.

## The base URL

Hard-coding `http://localhost:8000` into every `goto` ties tests to one environment. pytest-playwright reads a `base_url` and passes it to every browser context, so relative paths resolve against it. You can set it with `--base-url`, in `pytest.ini`, or as a fixture. The lab starts its own server and overrides the fixture:

```python
@pytest.fixture(scope="session")
def app_server() -> Iterator[TaskBoardServer]:
    server = start_server()
    yield server
    server.shutdown()


@pytest.fixture(scope="session")
def base_url(app_server: TaskBoardServer) -> str:
    return app_server.url
```

With a fixture, the same suite can point at a local server, a container or a staging host. Only the base URL changes.

## Running tests

| Command | Effect |
| --- | --- |
| `python -m pytest` | Run everything headless in Chromium |
| `python -m pytest -k sign_in` | Run tests whose name matches |
| `python -m pytest --headed --slowmo 300` | Watch the browser, 300 ms between actions |
| `python -m pytest --browser firefox` | Use another engine, if installed |
| `python -m pytest --tracing retain-on-failure` | Keep a trace for each failed test |
| `python -m pytest -x` | Stop at the first failure |

These options apply to the plugin's default `browser`, `context` and `page` fixtures. A context you create yourself with `browser.new_context()` does not get them, a detail that matters again in [Debugging](/learn/automation?topic=playwright-debugging&track=playwright).

The lab's `pytest.ini` sets defaults so a bare `pytest` behaves the same on every machine:

```text
[pytest]
testpaths = tests
pythonpath = .
addopts = --browser chromium --tracing retain-on-failure --screenshot only-on-failure
```

## The lab

Use the [Playwright Playground](/playgrounds/playwright?topic=role&lang=en) for quick interactive locator and action examples without installing Playwright. The TaskBoard lab below runs real tests.

The lab is in [`examples/playwright-python-lab`](https://github.com/sergiiiavt/gimme-job/tree/main/examples/playwright-python-lab) in the GimmeJob repository. It tests TaskBoard, a small task list with a sign-in page, a tasks page and a JSON API. The app is a standard-library HTTP server that pytest starts on a free port, so the lab has no dependencies beyond the pinned packages.

| Path | Contents |
| --- | --- |
| `taskboard/` | The app: `server.py` and three HTML pages |
| `conftest.py` | Server, base URL, data reset, saved sign-in state, API client |
| `pages/` | Page objects for sign-in and tasks |
| `tests/test_01_…` to `test_10_…` | One file per chapter |
| `ci/playwright-tests.yml` | A GitHub Actions workflow for a suite like this |

Two accounts exist only inside the lab: `alice@example.test` with password `alice-pass`, and `admin@example.test` with `admin-pass`. A fixture resets every user's tasks before each test, so tests can run in any order.

## Common mistakes

- **Installing without pins.** `pip install playwright` today and next month give different browsers. Pin the package, and the browsers follow.
- **Forgetting `playwright install`.** The package installs fine, then the first test fails with a message about a missing executable. Browsers are a separate step, and CI needs it too.
- **Using `assert` on page content.** `assert page.title() == "TaskBoard"` checks once and races the page. Use `expect`.
- **Absolute URLs everywhere.** Set a base URL once and use paths.
- **Debugging headless and blind.** Run the one failing test with `--headed --slowmo`, or record a trace, before changing code.

## Summary

- pytest-playwright gives each test a fresh context and page, and closes them afterwards.
- The Python package bundles its own driver; browser builds are installed separately and pinned to the Playwright version.
- A base URL keeps tests independent of the environment.
- Locate, act, assert: actions wait for their targets and `expect` waits for the outcome, so tests need no sleeps.
- The lab's ten test files match the ten chapters, and every snippet here comes from them.
