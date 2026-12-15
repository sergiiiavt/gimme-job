# Browsers, devices, parallel runs and retries

A suite that runs in one browser on one laptop is a start. A suite a team depends on runs in the browsers users have, at the screen sizes they use, fast enough that people do not skip it, and with failures that mean something. This chapter is about getting there without turning the suite into a matrix nobody can read.

It covers choosing browsers, emulating devices and locales, per-test context options, parametrized tests, parallel runs with pytest-xdist, and retries and flaky tests.

**Prerequisites:** [Fixtures, isolation and page objects](/learn/automation?topic=playwright-fixtures-page-objects&track=playwright) and [Debugging](/learn/automation?topic=playwright-debugging&track=playwright).

## Choosing browsers

Each `--browser` option runs the whole suite once more in that engine, and test ids show which one ran: `test_home_page_has_title_and_heading[chromium]`.

```bash
python -m playwright install chromium firefox webkit
python -m pytest --browser chromium --browser firefox --browser webkit
python -m pytest --browser chromium --browser-channel chrome
```

| Engine | Covers | Notes |
| --- | --- | --- |
| Chromium | Chrome, Edge and other Chromium browsers | The default; `--browser-channel chrome` or `msedge` runs the branded build |
| Firefox | Firefox | A Playwright build of Firefox |
| WebKit | The engine behind Safari | Not Safari itself, but the closest automated option, on any OS |

Running every test in three engines triples the cost. A common split: the whole suite in Chromium on every pull request, and the full engine matrix nightly or before a release. When a test only makes sense in some engines, mark it rather than branching inside it:

```python
@pytest.mark.only_browser("chromium")
def test_runs_only_in_chromium(page: Page, browser_name: str):
    assert browser_name == "chromium"
    page.goto("/")
    expect(page).to_have_title("TaskBoard")


@pytest.mark.skip_browser("webkit")
def test_skipped_in_webkit(page: Page, browser_name: str):
    assert browser_name != "webkit"
```

## Devices

`playwright.devices` holds descriptors for common phones and tablets: viewport, device scale factor, user agent, touch support and whether it is a mobile browser. Unpack one into a context:

```python
def test_phone_layout_hides_the_user_name(playwright: Playwright, browser: Browser, base_url: str, alice_state: Path):
    pixel = playwright.devices["Pixel 7"]
    context = browser.new_context(**pixel, base_url=base_url, storage_state=alice_state)
    page = context.new_page()
    TasksPage(page).open()
    assert page.viewport_size["width"] < 600
    expect(page.get_by_text("Signed in as Alice")).to_be_hidden()
    expect(page.get_by_role("button", name="Sign out")).to_be_visible()
    context.close()
```

For a whole run, `--device "Pixel 7"` applies a descriptor to the default context. Emulation is not a real device: it reproduces screen size, touch events and the user agent, but not the phone's CPU, GPU, real Safari or the on-screen keyboard. It catches layout and responsive behaviour well, and it does not replace a check on real hardware for anything performance-related.

## Per-test context options

Locale, time zone, colour scheme, permissions and geolocation are context options. The `browser_context_args` marker sets them for one test, on top of the module's options:

```python
@pytest.mark.browser_context_args(viewport={"width": 480, "height": 800}, locale="uk-UA", timezone_id="Europe/Kyiv")
def test_context_options_from_a_marker(page: Page):
    page.goto("/")
    assert page.viewport_size == {"width": 480, "height": 800}
    assert page.evaluate("navigator.language") == "uk-UA"
    noon_utc = "new Date('2026-07-01T12:00:00Z').toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })"
    assert page.evaluate(noon_utc) == "15:00"  # Kyiv is UTC+3 in summer
```

The test checks the wall-clock time rather than the time zone's name. Chromium reports `Europe/Kyiv` under its older ICU name `Europe/Kiev`, so an assertion on the name fails while the behaviour users see is correct. Assert the behaviour.

| Option | Typical use |
| --- | --- |
| `locale`, `timezone_id` | Date and number formats, translated UI, day boundaries |
| `color_scheme="dark"` | Dark theme |
| `permissions=["geolocation"]`, `geolocation={...}` | Location-based features |
| `viewport`, `device_scale_factor` | Responsive layouts, high-density images |
| `offline=True` | Offline behaviour of web apps |

## Parametrize data, not browsers

`pytest.mark.parametrize` runs one test with several inputs. It suits boundary values and character sets, especially through the API where each case costs milliseconds:

```python
@pytest.mark.parametrize("title", ["Buy milk", "Ünïcødé ✓ задача", "x" * 200])
def test_titles_round_trip_through_the_api(api: APIRequestContext, title: str):
    created = api.post("/api/tasks", data={"title": title}).json()
    listed = api.get("/api/tasks").json()
    assert created in listed
```

Leave the browser dimension to `--browser`. Parametrizing browsers by hand duplicates what the plugin already does and breaks the `skip_browser` and `only_browser` markers.

## Parallel runs with pytest-xdist

`pytest -n 4` starts four worker processes and distributes tests between them. `-n auto` uses one worker per CPU core. Each worker is a separate Python process with its own session fixtures, so each has its own browser and, in the lab, its own TaskBoard server:

```python
def test_every_worker_gets_its_own_server(app_server: TaskBoardServer, worker_id: str):
    # worker_id is "master" without pytest-xdist and "gw0", "gw1", ... with -n.
    assert app_server.url.startswith("http://127.0.0.1:")
    assert worker_id == "master" or worker_id.startswith("gw")
```

```diagram
pytest -n 3
 ├── gw0: browser + server + data ── tests A, D, G …
 ├── gw1: browser + server + data ── tests B, E, H …
 └── gw2: browser + server + data ── tests C, F, I …
```

Each worker pays a fixed start-up cost for its browser and server, so a small suite such as the lab gains little, and a suite of hundreds of tests gains close to the number of workers. Against a shared environment, workers share the backend. Tests then need data they own, such as a unique user or a unique name prefix per test, or they will see each other's changes. Parallel runs do not create order dependencies; they reveal the ones a suite already had.

## Retries and flaky tests

A flaky test passes and fails on the same code. pytest-rerunfailures re-runs failed tests:

```bash
python -m pytest --reruns 2 --reruns-delay 1
python -m pytest --reruns 2 --only-rerun TimeoutError
```

Retries keep a pipeline green while you investigate. They do not fix anything, and a suite that retries everything silently hides real intermittent bugs in the product, such as a race in the UI that users will also hit. A workable policy:

1. Allow at most one or two reruns on CI, and report which tests needed them.
2. Treat a test that needed a rerun as a defect with an owner, not as a pass.
3. Open the trace of the failed attempt. With `--tracing retain-on-failure` it is in `test-results`.
4. Fix the cause: a missing wait for state, shared data, an order dependency, or a real race in the app.

For one known-flaky test you cannot fix yet, `@pytest.mark.flaky(reruns=2)` limits retries to that test, which keeps the exception visible in the code.

## Common mistakes

- **Every test in every browser on every commit.** Costs triple and nobody reads the results. Split by pipeline stage.
- **Treating emulation as real devices.** It covers layout and input, not performance or real Safari.
- **Shared data under `-n`.** Tests that pass alone and fail in parallel are sharing state.
- **Global retries as a fix.** Retries hide flakiness and product races. Count reruns and fix the causes.
- **Asserting implementation names** such as a time zone id instead of what users see.

## Summary

- `--browser` repeats the suite per engine; markers restrict single tests.
- Device descriptors and context options emulate screens, locales, time zones and permissions.
- The `browser_context_args` marker changes context options for one test.
- `pytest -n` runs workers in separate processes, each with its own session fixtures.
- Retries buy time; traces and fixes remove the flakiness.
