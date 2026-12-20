# Locators, strictness and dynamic DOM

A locator resolves the current DOM each time an action or locator assertion uses it. A component can replace a button between calls. The locator can then resolve its replacement as long as the selector contract survives the rerender.

## Choose the contract

Playground: [Role and name](/playgrounds/playwright?topic=role&lang=en) · [Role options](/playgrounds/playwright?topic=role-options&lang=en) · [Test ID](/playgrounds/playwright?topic=test-id&lang=en).

Playground: [Label](/playgrounds/playwright?topic=label&lang=en) · [Placeholder](/playgrounds/playwright?topic=placeholder&lang=en) · [Text](/playgrounds/playwright?topic=text&lang=en) · [Alt text](/playgrounds/playwright?topic=alt-text&lang=en) · [Title](/playgrounds/playwright?topic=title&lang=en) · [CSS / XPath](/playgrounds/playwright?topic=css-xpath&lang=en).

`get_by_role("button", name="Pay")` selects the accessible role and name. Names may come from labels or ARIA, so inspect the accessibility tree when visible text and accessible name disagree. `get_by_label` suits a form field. `get_by_test_id` gives the team an explicit contract when human-facing text changes by locale or has no stable semantics. CSS is useful for a technical property the other APIs cannot express. Treat selector chains tied to container depth as a maintenance cost.

## Strict mode violation

Playground: [Strict mode](/playgrounds/playwright?topic=strictness&lang=en) · [first / last / nth](/playgrounds/playwright?topic=nth&lang=en).

`count()` can return two. `click()` then fails because it has two targets. Scope the search to the business entity before choosing an action.

```py
order = page.get_by_role("listitem").filter(has_text="Order 42")
open_order = order.get_by_role("button", name="Open")
open_order.click()
expect(order.get_by_role("button", name="Opened")).to_be_visible()
```

`test_scoped_locator_survives_a_rerender` in the Python lab first captures the two-match error, then replaces the target node and clicks the correctly scoped replacement. `nth()` is appropriate when position is part of the requirement. A sort or insertion can silently change what an ordinal selector points to.

## Search boundaries and collections

Playground: [Dynamic DOM](/playgrounds/playwright?topic=locator-lifecycle&lang=en) · [Chaining](/playgrounds/playwright?topic=chaining&lang=en) · [Filters](/playgrounds/playwright?topic=filter&lang=en) · [Table rows](/playgrounds/playwright?topic=rows&lang=en) · [and / or](/playgrounds/playwright?topic=combinations&lang=en).

`outer.filter(has=inner)` evaluates the inner locator relative to each outer candidate. Both locators must belong to the same frame. Use [FrameLocator](/learn/automation?topic=playwright-ref-pages-events&track=playwright-reference&section=frames-and-shadow-dom) for an iframe. `locator.all()` snapshots the set of locators available at the time of the call and does not wait for a dynamic collection to finish loading. Wait for a stable observable state or use a retrying list assertion before consuming it.

## Actions and state

Playground: [Click and actions](/playgrounds/playwright?topic=actions&lang=en) · [Form controls](/playgrounds/playwright?topic=form-controls&lang=en) · [Hidden elements](/playgrounds/playwright?topic=hidden&lang=en) · [Element states](/playgrounds/playwright?topic=visibility&lang=en) · [Actionability recording](/playgrounds/playwright?topic=actionability&lang=en).

`fill()` replaces text; `press_sequentially()` enters characters. `check()` and `uncheck()` set checkbox state, and `select_option()` selects native options. A locator may match an attached, hidden or disabled element; matching, visibility, enabled/editable state and receiving pointer events are separate conditions. Role locators exclude hidden elements by default, whereas CSS can match them. See the [actionability matrix](/learn/automation?topic=playwright-actionability&track=playwright&section=action-matrix&lang=en) for the checks by action.

## Debug the match

Use the call log or Inspector to check the selector and matching elements. When there are zero matches, verify page, frame, role and accessible name. For several matches, inspect what distinguishes the intended record. Once the target resolves uniquely, use the [actionability checks](/learn/automation?topic=playwright-actionability&track=playwright) to diagnose failures acting on that target.
