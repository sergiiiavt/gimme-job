# Playwright actionability lab

The lab runs the same local HTML fixture used by the GimmeJob Playground. Playwright routes its fixture URL to the checked-in file. It checks the action outcome and the DOM event for each combination of scene and locator action. It also asserts the forced, keyboard, inert and modal-dialog behaviour that the reference describes without a recording.

```sh
npm ci
npx playwright-core install chromium --only-shell
npm test
```

Run `npm run record` after changing the fixture or bumping Playwright. This refreshes the Chromium version, date, error logs and full traces under `public/playwright-lab/captures/`. Recording rewrites the absolute paths that Playwright stores in trace call stacks to repository-relative ones (`trace-zip.mjs`), so published traces do not reveal the recording machine's user name or folder layout; `npm test` and `tests/playwright-lab-captures.test.mjs` fail if one slips through. Review the captured results and rerun `npm test`. Open a ZIP with `npx playwright-core show-trace path/to/trace.zip` or upload it to [Playwright Trace Viewer](https://trace.playwright.dev/).

## Python and Node reference examples

The lab includes browser lifecycle, strict locators and rerendering, clock-controlled assertions, frames and downloads, popups, auth storage, routing and HAR replay, API requests, pytest fixtures, traces, accessibility snapshots, and a page object.

From the repository root:

```sh
uv sync --project examples/playwright-lab --frozen
uv run --project examples/playwright-lab playwright install chromium --only-shell
uv run --project examples/playwright-lab pytest examples/playwright-lab/test_reference.py -q
```

The Node `npm test` command also runs `runner.spec.ts` with the pinned Playwright Test runner, in addition to verifying the eight recordings. Its runner output is stored in `.results`.
