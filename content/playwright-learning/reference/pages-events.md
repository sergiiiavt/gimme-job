# Navigation, frames, popups and files

A Page is a tab or popup. A Frame is a document inside a page. Pick the correct object before diagnosing a selector. A successful navigation command says little about whether the business data and UI are ready.

## Navigation and readiness

Use `goto()` for a URL, `wait_for_url()` for a route transition and a locator assertion for the rendered result. `load` and `domcontentloaded` describe browser lifecycle milestones. Apps can continue loading data afterward. Long-lived requests make network silence an unreliable test oracle. Check the element or value that marks the user's actual success.

## Frames and shadow DOM

A locator scoped to the main page cannot search inside a separate iframe document. Enter it via `page.frame_locator('iframe[title="Receipt"]')`. FrameLocator is strict when the frame selector matches several frames. Playwright locators normally pierce open shadow roots. XPath does not pierce them, and closed shadow roots are unavailable through ordinary locators.

## Popup, download and file chooser

Register the listener before the event-producing action. A late listener can miss an event that completed before the next line.

```py
receipt = page.frame_locator('iframe[title="Receipt"]')
with page.expect_download() as pending:
    receipt.get_by_role("link", name="Download").click()
download = pending.value
target = tmp_path / download.suggested_filename
download.save_as(target)
assert target.read_text(encoding="utf-8") == "paid"
```

The lab runs this as `test_frame_locator_and_download`. Save downloads before the context closes. `page.expect_popup()` narrows scope to the opener. `context.expect_page()` catches a page created anywhere in that context. For uploads, use `set_input_files()` where the input is available and `expect_file_chooser()` when a user action triggers it.

## Dialogs and events

Unobserved JavaScript dialogs are dismissed automatically. A registered dialog listener must accept or dismiss its dialog or the triggering action can stall. For ongoing diagnostics, listen to `console`, `pageerror` or `requestfailed`. HTTP 404 or 500 still produce an HTTP response. `requestfailed` covers transport-level failure. [Network and mocking](/learn/automation?topic=playwright-ref-network-mocking&track=playwright-reference)
