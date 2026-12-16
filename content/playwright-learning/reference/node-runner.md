# Playwright Test in Node and TypeScript

`@playwright/test` is the Node runner. BrowserContext and Page retain the same semantics as Python. Projects, worker fixtures, reporter APIs and test-level snapshots are Node runner features.

## Projects and configuration

A project names a test configuration such as Chromium desktop, WebKit mobile or an authenticated suite. `use` sets the project's built-in options, including base URL, browser, storage state and trace. Use project dependencies for visible setup such as signing in with a designated account. Pick combinations according to actual browser compatibility and product risk.

## Fixture and report lifetime

With `test.extend`, put setup before `await use(value)` and teardown after it. Keep mutable browser state test-scoped. Keep expensive worker fixtures safe to initialize after a failure replaces the worker. Use `test.step` for business evidence in traces, HTML reports for investigation, JUnit for CI and blob reports when merging shard results. Use `test.info()` for attempt information and test-owned output paths.

## A runnable fixture

```ts
const test = base.extend<{ orderStatus: Locator }>({
  orderStatus: async ({ page }, provide) => {
    await page.setContent('<button onclick="document.querySelector(\'output\').textContent=\'paid\'">Load orders</button><output>pending</output>');
    await provide(page.locator("output"));
  },
});
```

The matching test uses `test.step` and `expect(orderStatus).toHaveText("paid")`. Run it from `examples/playwright-lab` with `npm test` after installing dependencies and Chromium.

## Python to Node map

| Concern | Python | Node Playwright Test |
| --- | --- | --- |
| Runner | pytest + pytest-playwright | @playwright/test |
| Fixture extension | pytest fixtures | test.extend |
| Retrying assertion | expect(locator).to_have_text | await expect(locator).toHaveText |
| Browser matrix | repeated --browser | projects |
| Distribution | pytest-xdist and CI jobs | workers and --shard |

See [the official Node setup](https://playwright.dev/docs/test-configuration) and [CI and retries](/learn/automation?topic=playwright-ref-ci-reliability&track=playwright-reference). The GimmeJob actionability recording uses Node Playwright core. The accompanying Python examples run through pytest.
