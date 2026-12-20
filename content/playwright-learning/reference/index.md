# Find a Playwright API or symptom

Open the material by API, mechanism or symptom. The same topics link to complete examples, upstream docs and the relevant recording. Python examples run with pytest. Node Playwright Test has a separate runner reference.

## By mechanism

[Learning Path](/learn/automation?topic=playwright-getting-started&track=playwright&lang=en) · [Interactive Playground](/playgrounds/playwright?topic=role&lang=en)

- [Object lifetime](/learn/automation?topic=playwright-ref-architecture&track=playwright-reference) — Browser, context, page, driver
- [Locators](/learn/automation?topic=playwright-ref-locators&track=playwright-reference) — Role, accessible name, test id
- [Actionability](/learn/automation?topic=playwright-actionability&track=playwright) — Click readiness, force, hit target
- [Assertions and clock](/learn/automation?topic=playwright-ref-assertions-clock&track=playwright-reference) — Expectations, timeouts, fake time
- [Pages and events](/learn/automation?topic=playwright-ref-pages-events&track=playwright-reference) — Navigation, iframes, popups and files
- [Contexts and auth](/learn/automation?topic=playwright-ref-contexts-auth&track=playwright-reference) — Cache, cookies, accounts and storage
- [Network](/learn/automation?topic=playwright-ref-network-mocking&track=playwright-reference) — Interception, mocks, HAR, WebSocket
- [HTTP API](/learn/automation?topic=playwright-ref-api-testing&track=playwright-reference) — Direct service calls, shared cookies
- [Python and pytest](/learn/automation?topic=playwright-ref-python-pytest&track=playwright-reference) — pytest fixtures and browser setup
- [Node Playwright Test](/learn/automation?topic=playwright-ref-node-runner&track=playwright-reference) — Projects, runner fixtures and reporters
- [Debugging](/learn/automation?topic=playwright-ref-debugging-traces&track=playwright-reference) — Trace, Inspector, UI Mode and Codegen
- [Browsers and visual checks](/learn/automation?topic=playwright-ref-browsers-visual-accessibility&track=playwright-reference) — Engines, emulation, visuals and a11y
- [CI and reliability](/learn/automation?topic=playwright-ref-ci-reliability&track=playwright-reference) — Workers, retry, sharding and CI
- [Framework design](/learn/automation?topic=playwright-ref-framework-design&track=playwright-reference) — Page object, state and test ownership
- [Advanced runtime](/learn/automation?topic=playwright-ref-advanced-runtime&track=playwright-reference) — CDP, remote connection, platform APIs

## By symptom

- `strict mode violation` → [Several matches](/learn/automation?topic=playwright-ref-locators&track=playwright-reference&section=strict-mode-violation).
- `intercepts pointer events` → [Hit target](/learn/automation?topic=playwright-actionability&track=playwright&section=pointer-events) or [open the recording](/playgrounds/playwright?scene=overlay&action=click&lang=en).
- Assertion sees an old value → [Read vs retry](/learn/automation?topic=playwright-ref-assertions-clock&track=playwright-reference).
- Callback misses a popup or download → [Register the wait before the action](/learn/automation?topic=playwright-ref-pages-events&track=playwright-reference&section=popup-download-and-file-chooser).
- Test fails only in parallel → [Worker and data isolation](/learn/automation?topic=playwright-ref-ci-reliability&track=playwright-reference).

## Upstream API and specialist guides

For the complete set of methods and option signatures, open [Python API](https://playwright.dev/python/docs/api/class-playwright) or [Node API](https://playwright.dev/docs/api/class-playwright). For version changes use [release notes](https://playwright.dev/docs/release-notes). Additional starting points include [component testing](https://playwright.dev/docs/test-components), [Chrome extensions](https://playwright.dev/docs/chrome-extensions), [Electron](https://playwright.dev/docs/api/class-electron), [Android](https://playwright.dev/docs/api/class-android), [WebView2](https://playwright.dev/docs/webview2), [agents](https://playwright.dev/docs/test-agents) and [the CLI](https://playwright.dev/docs/test-cli).
