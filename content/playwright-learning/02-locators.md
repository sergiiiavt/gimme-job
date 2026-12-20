# Locators

A locator is a description of how to find an element, not the element itself. Playwright resolves it again every time you act on it or assert on it. That one design decision removes the stale-element errors older tools are known for, and it is why the way you write locators decides how stable a suite is.

This chapter covers what a locator is, which locator to choose, roles and accessible names, filtering and chaining, strictness, test ids, and working with lists. It builds on [Getting started](/learn/automation?topic=playwright-getting-started&track=playwright). [Technical reference: locators](/learn/automation?topic=playwright-ref-locators&track=playwright-reference&lang=en).

**Prerequisites:** [Getting started with Playwright for Python](/learn/automation?topic=playwright-getting-started&track=playwright).

## A locator is a query, re-run on demand

Playground: [Dynamic DOM](/playgrounds/playwright?topic=locator-lifecycle&lang=en).

`page.get_by_role("button", name="Add task")` finds nothing when you call it. It returns a `Locator` that remembers the query. When you call `.click()`, Playwright runs the query, waits until exactly one element matches and is ready, and acts on it. If the page re-renders the button a moment later, the next call simply finds the new one.

```diagram
locator = page.get_by_role("button", name="Add task")   ← nothing happens yet
locator.click()   → resolve → wait until actionable → click
   (page re-renders the list)
locator.click()   → resolve again → finds the new button → click
```

This is also why storing an element in a variable and reusing it after the page changes is not a concern here: you store the query, not a DOM node.

## Which locator to choose

Playground: [Label](/playgrounds/playwright?topic=label&lang=en) · [Placeholder](/playgrounds/playwright?topic=placeholder&lang=en) · [Text](/playgrounds/playwright?topic=text&lang=en) · [Alt text](/playgrounds/playwright?topic=alt-text&lang=en) · [Title](/playgrounds/playwright?topic=title&lang=en) · [CSS / XPath](/playgrounds/playwright?topic=css-xpath&lang=en).

Prefer locators that describe what a user perceives. They survive markup refactors, and a failure tells you something real, such as a button that lost its accessible name.

| Locator | Finds elements by | Use it for |
| --- | --- | --- |
| `get_by_role(role, name=...)` | ARIA role and accessible name | Buttons, links, headings, checkboxes, dialogs: the first choice |
| `get_by_label(text)` | The associated `<label>` or `aria-label` | Form fields |
| `get_by_placeholder(text)` | Placeholder text | Fields with no label (and file a bug about the missing label) |
| `get_by_text(text)` | Element text, including hidden matches | Non-interactive content |
| `get_by_alt_text`, `get_by_title` | `alt` and `title` attributes | Images, icons with tooltips |
| `get_by_test_id(id)` | `data-testid` | Elements with no stable user-facing handle |
| `locator("css or xpath")` | Markup structure | A last resort; it breaks when the markup does |

The first test of the chapter uses three of them:

```python
def test_locate_by_role_label_and_text(page: Page):
    page.goto("/tasks")
    expect(page.get_by_role("heading", name="Tasks")).to_be_visible()
    page.get_by_label("New task").fill("Check locators")
    page.get_by_role("button", name="Add task").click()
    expect(page.get_by_text("Check locators")).to_be_visible()
```

## Roles and accessible names

Playground: [Role and name](/playgrounds/playwright?topic=role&lang=en) · [Role options](/playgrounds/playwright?topic=role-options&lang=en) · [Hidden elements](/playgrounds/playwright?topic=hidden&lang=en).

`get_by_role` matches implicit and explicit ARIA roles and computed accessible names. A `<button>` has the role `button`, an `<h1>` has `heading`, `<input type="checkbox">` has `checkbox`, a `<nav aria-label="Filter">` is a `navigation` named "Filter". The accessible name may come from text content, an associated label, `aria-label` or `aria-labelledby`, depending on the element.

Name matching is case-insensitive and matches a substring by default. Every TaskBoard row has a button named "Delete *title*", so `name="Delete"` matches all three. `exact=True` requires the whole name:

```python
def test_name_matching_is_substring_unless_exact(page: Page):
    page.goto("/tasks")
    expect(page.get_by_role("button", name="Delete")).to_have_count(3)
    expect(page.get_by_role("button", name="Delete", exact=True)).to_have_count(0)
    filters = page.get_by_role("navigation", name="Filter")
    expect(filters.get_by_role("button")).to_have_count(3)
    expect(filters.get_by_role("button", name="All")).to_have_attribute("aria-pressed", "true")
```

`get_by_role` also takes state options such as `checked=True`, `pressed=True`, `expanded=True` or `level=2` for headings. A visible element may legitimately have no requested role; inspect its semantics, name, visibility and frame before deciding whether there is an accessibility defect.

## Filtering and chaining

Playground: [Chaining](/playgrounds/playwright?topic=chaining&lang=en) · [Filters](/playgrounds/playwright?topic=filter&lang=en) · [Table rows](/playgrounds/playwright?topic=rows&lang=en) · [and / or](/playgrounds/playwright?topic=combinations&lang=en).

Real pages repeat structure: rows, cards, list items. Start with the repeated element, then narrow it.

- `filter(has_text=...)` keeps elements whose text contains a string or matches a regex.
- `filter(has=locator)` keeps elements that contain a match for another locator.
- `has_not` and `has_not_text` are the negative forms.
- Calling a locator method on a locator searches inside it: `row.get_by_role("checkbox")`.

```python
def test_narrow_a_list_with_filter_and_chaining(page: Page):
    page.goto("/tasks")
    rows = page.get_by_test_id("task-item")
    expect(rows).to_have_count(3)
    review = rows.filter(has_text="Review pull request")
    review.get_by_role("checkbox").check()
    expect(review.get_by_role("checkbox")).to_be_checked()
    expect(rows.filter(has=page.get_by_role("checkbox", checked=True))).to_have_count(2)
```

The last line reads as "rows that contain a checked checkbox", which is exactly the question being asked. That is the goal: a locator that states intent.

`and_` and `or_` combine two locators that describe the same element, for example a button that must also have a certain title.

## Strictness

Playground: [Strict mode](/playgrounds/playwright?topic=strictness&lang=en).

An action needs one target. If a locator matches several elements when you click, fill or check, Playwright does not guess the first one. It throws a strict mode violation and lists the matches:

```python
def test_ambiguous_locator_is_a_strict_mode_violation(page: Page):
    page.goto("/tasks")
    delete_buttons = page.get_by_role("button", name="Delete")
    expect(delete_buttons).to_have_count(3)
    with pytest.raises(Error, match="strict mode violation"):
        delete_buttons.click(timeout=1000)
    page.on("dialog", lambda dialog: dialog.accept())
    page.get_by_role("button", name="Delete Update test data").click()
    expect(delete_buttons).to_have_count(2)
```

Strictness protects you from a test that passes by clicking the wrong row. It applies to every operation that needs one element: actions, and single-value reads such as `inner_text()` or `get_attribute()`. Assertions built for lists, such as `to_have_count` or `to_have_text` with a list of strings, accept many matches on purpose.

`first`, `last` and `nth(i)` also make a locator unambiguous, but they encode position. Position changes when sorting, data or layout changes, so prefer a filter that names the element you mean.

## Test ids

Playground: [Test ID](/playgrounds/playwright?topic=test-id&lang=en).

When an element has no user-facing handle, such as a container or a counter whose text changes, a test id is the honest choice. Playwright reads `data-testid` by default:

| Element in TaskBoard | Locator |
| --- | --- |
| Each task row | `get_by_test_id("task-item")` |
| "2 tasks left" counter | `get_by_test_id("tasks-left")` |
| "Loading tasks…" message | `get_by_test_id("loading")` |

If your application uses another attribute, call `playwright.selectors.set_test_id_attribute("data-qa")` once, before creating contexts. Test ids are a contract between developers and testers: agree on them, keep them out of styling, and do not reuse one id for different things.

## Lists and frames

Playground: [first / last / nth](/playgrounds/playwright?topic=nth&lang=en) · [List assertions](/playgrounds/playwright?topic=list-assertions&lang=en).

To check a whole list, assert on the locator rather than looping. `expect(rows).to_have_count(3)` and `expect(rows).to_contain_text([...])` wait for the list to settle. `rows.all()` returns a Python list of locators for the elements that exist at that moment, without waiting. It is useful for iterating over a list that has already loaded, and a source of flakiness when it runs before the data arrives.

Content inside an `<iframe>` lives in another document. Reach it with `page.locator("iframe").content_frame` (or `page.frame_locator(...)`), then use the same locator methods inside it.

## Common mistakes

- **Copying CSS selectors from DevTools.** `div:nth-child(3) > span.btn` breaks with the next markup change. Use roles and labels.
- **Ignoring a strict mode violation with `.first`.** The violation is telling you the locator is ambiguous; make it specific instead.
- **Substring surprises.** `name="Delete"` matches "Delete Write test plan". Use `exact=True` or a fuller name when it matters.
- **Iterating over `all()` too early.** It does not wait. Assert the count first, or assert on the locator directly.
- **Test ids on everything.** They are for elements with no user-facing handle. A button already has a role and a name.

## Summary

- A locator is a lazy query that is resolved again for every action and assertion.
- Choose `get_by_role` first, then labels and text, then test ids; CSS and XPath are a last resort.
- Name matching is a case-insensitive substring unless you pass `exact=True`.
- Narrow repeated structures with `filter(has_text=...)`, `filter(has=...)` and chaining.
- Actions are strict: several matches raise an error instead of clicking the first one.
