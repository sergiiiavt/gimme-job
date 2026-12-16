# Browsers, emulation, accessibility and screenshots

Playwright ships compatible Chromium, Firefox and WebKit builds. Branded Chrome and Edge channels are also available on supported hosts. The Playwright WebKit build is useful coverage for the WebKit engine. Safari on an Apple device remains a separate product target.

## Device emulation and the browser matrix

A device descriptor sets values such as viewport, device scale factor, user agent and touch. BrowserContext also supports locale, timezone, reduced motion, permissions and color scheme. Choose configurations that represent requirements. Run a focused smoke on additional engines and a deeper suite where regressions justify the cost. A descriptor does not reproduce actual device hardware, OS integration or the native browser stack.

```py
context = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
try:
    page = context.new_page()
    page.goto(app_url)
    button = page.get_by_role("button", name="Load orders")
    expect(button).to_be_visible()
    assert 'button "Load orders"' in button.aria_snapshot()
    assert button.screenshot().startswith(b"\x89PNG\r\n\x1a\n")
finally:
    context.close()
```

This is `test_visual_capture_and_accessible_structure` in the Python lab.

## Visual evidence and baselines

A screenshot records pixels. Node Playwright Test can compare a captured image with a reviewed baseline via `toHaveScreenshot()`. Keep browser/OS, fonts, viewport and data stable. Mask volatile values only when they are genuinely irrelevant to the requirement. Review a changed baseline alongside the feature change. A screenshot's difference says where pixels changed. Use a user-visible assertion when diagnosing why.

## Accessibility that can be verified

Verify a control's role and accessible name, keyboard order and focus movement across interactions. `aria_snapshot()` captures the semantic tree; the appropriate matcher can check a contract expressed as an ARIA snapshot. Run an accessibility-rule scanner such as axe where appropriate, then manually check behavior that automated rules cannot establish. Accessibility and visual correctness complement one another.

## A cross-browser failure

Record browser engine, exact version, viewport and platform. Check whether the fixture involves native controls, fonts, scrollbars, form validation or a browser API. Compare behavior with a small reproduction on the relevant target. Keep a separate profile for any branded or physical browser the product promises to support.
