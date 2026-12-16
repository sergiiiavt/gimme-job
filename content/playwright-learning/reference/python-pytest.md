# Python and pytest fixtures

The `playwright` Python package provides sync and async APIs. The `pytest-playwright` plugin provides test fixtures and CLI switches. GimmeJob pins both in the [Python reference lab](https://github.com/sergiiiavt/gimme-job/tree/main/examples/playwright-lab).

## Reproduce the examples

From the repository root:

```sh
uv sync --project examples/playwright-lab --frozen
uv run --project examples/playwright-lab playwright install chromium --only-shell
uv run --project examples/playwright-lab pytest examples/playwright-lab/test_reference.py -q
```

Browser executables are installed separately. Use the matching Playwright version when downloading them.

## Fixture scope and cleanup

The default browser is session-scoped. The context and page fixtures are function-scoped. Wrap shared setup in a fixture on top of `page`. Use `browser_context_args` to configure plugin-created contexts. An explicitly created context has its own lifetime and may not inherit all plugin CLI options. Close it and configure its artifacts explicitly.

```py
@pytest.fixture
def orders(page, app_url):
    page.goto(app_url)
    return page


def test_pytest_fixture_and_state(orders):
    orders.get_by_role("button", name="Load orders").click()
    expect(orders.locator("output")).to_have_text("paid")
```

## Sync, async and reports

The lab uses sync fixtures. An async runner needs the async API and async fixtures. The sync API cannot run inside an active event loop. Parallel pytest execution typically uses pytest-xdist. Use pytest's JUnit output or other reporter plugins. For traces use `--tracing retain-on-failure` and upload the output directory after failures. Node's project system and runner fixtures are covered in [Playwright Test](/learn/automation?topic=playwright-ref-node-runner&track=playwright-reference).
