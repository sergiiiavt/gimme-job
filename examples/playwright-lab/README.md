# Playwright actionability lab

The lab runs the same local HTML fixture used by the GimmeJob Playground. Playwright routes its fixture URL to the checked-in file. It checks the action outcome and the DOM event for each combination of scene and locator action.

```sh
npm ci
npx playwright-core install chromium --only-shell
npm test
```

Run `npm run record` after changing the fixture or bumping Playwright. This refreshes the Chromium version, date, error logs and full traces under `public/playwright-lab/captures/`. Review the captured results and rerun `npm test`. Open a ZIP with `npx playwright-core show-trace path/to/trace.zip` or upload it to [Playwright Trace Viewer](https://trace.playwright.dev/).
