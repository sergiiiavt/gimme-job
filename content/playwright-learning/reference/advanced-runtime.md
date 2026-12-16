# Remote browsers, evaluation and specialist APIs

Use ordinary locators, contexts and request fixtures for the common case. Runtime-specific APIs are useful when the evidence or product boundary is inherently specific to an engine or platform.

## Evaluation boundary

`page.evaluate()` runs JavaScript in the page's browser environment. Pass serializable arguments or supported handles explicitly. The test process's globals are separate from the page's globals. `locator.evaluate()` resolves the locator then gives the browser function that element. Use locators for actionability and input. Use evaluation to inspect browser state or prepare a controlled fixture.

Handles refer to live objects until disposed or their execution context is destroyed by navigation. A locator can resolve a new node after rerender. In the locator lab, evaluation replaces a DOM node, then the locator finds the replacement and performs a normal click.

## Connections and protocol visibility

Use Playwright's documented `connect()` when the server is a Playwright browser server and version compatibility is known. Chromium's CDP attaches to an existing browser and is more limited than the Playwright protocol connection. CDPSession can observe or issue Chromium-specific commands; do not assume that code transfers to Firefox or WebKit. Keep the engine and version with any protocol evidence.

## Platform-specific entry points

Playwright has dedicated APIs and documented maturity for topics such as Electron, Android, WebView2 and extensions. Their platform, channel, launch and persistent-context constraints differ. Read the specialist guide before designing CI. Component testing and browser-specific protocol support also have their own version-specific contracts.

## When to use a specialised API

Identify what the normal test boundary cannot observe. For an extension service worker, persistence and lifecycle may be the actual subject. For app UI, ordinary selectors and browser events often describe the behavior more directly. Add the specialised adapter only where the product boundary warrants it.
