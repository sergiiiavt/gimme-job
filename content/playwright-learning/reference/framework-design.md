# Framework design and test ownership

A useful automation framework makes the purpose, state and failure of a test easy to see. Keep infrastructure decisions at fixture boundaries and business expectations where the reader can inspect them.

## Page objects and component objects

A page object can name user actions and share selector contracts. For a repeated widget, store a locator scoped to the widget root and build children relative to it. Keep meaningful assertions visible in the test; generic page objects should not accumulate forks for unrelated workflows.

```py
view = OrdersPage(orders)
view.load()
expect(view.status).to_have_text("paid")
```

`test_page_object_exposes_behavior` executes this against the lab's loopback fixture. The page object holds locators rather than handles to DOM nodes. Its method exposes the action and the test exposes the expected business result.

## Test data, identity, and assertions

Prepare state through API fixtures where that path is faster and the UI setup is outside the test's purpose. Use independent identifiers and clean up in an owned fixture. Set up authentication at the narrowest sustainable scope. Keep the final assertion on the result the testing boundary promises, such as a saved row, confirmation or permission denial.

## How to debug a helper

A helper that retries internally or suppresses errors can erase the first failure. Keep timeouts visible and semantics explicit. Log the useful correlation key, and capture the actual Playwright action and result when a helper fails. If a helper's only role is wrapping one locator call with a second spelling, consider whether the API is already clear enough.

## Grow the suite around evidence

Begin with a browser check for the critical user journey and place high-volume contract or data cases at cheaper boundaries. Run specific compatibility checks in additional engines when a failure would matter. Change fixture state and interaction independently so the test identifies the responsible boundary.
