# Fixtures, isolation and page objects

A suite of five tests can live in one file with copy-pasted setup. A suite of five hundred cannot. pytest fixtures and Playwright's browser contexts give each test a clean, fast starting point, and page objects keep the knowledge of how a screen works in one place. Together they decide whether a suite is still maintainable a year from now.

This chapter covers the fixtures pytest-playwright provides, how isolation works, writing your own fixtures, overriding context options, page objects, and several users in one test.

**Prerequisites:** [Web-first assertions](/learn/automation?topic=playwright-assertions&track=playwright) and pytest fixtures at the level of `yield` and `scope`.

## The fixtures you get

| Fixture | Scope | What it is |
| --- | --- | --- |
| `playwright` | session | The Playwright instance: browser types, `devices`, `request`, `selectors` |
| `browser_name` | session | `"chromium"`, `"firefox"` or `"webkit"`, from `--browser` |
| `browser` | session | One launched browser, shared by all tests in the session |
| `browser_context_args` | session | The options dictionary for new contexts, including `base_url` |
| `new_context` | function | A factory for extra contexts with the same options and artifacts |
| `context` | function | A fresh browser context for this test |
| `page` | function | A page in that context |

Launching a browser takes about a second; creating a context takes tens of milliseconds. So the browser is shared and the context is not. A context is an isolated browser profile: its own cookies, local storage, cache and permissions.

```diagram
session ── browser (launched once)
             ├── test 1 ── context A ── page   (cookies, storage: A only)
             ├── test 2 ── context B ── page   (starts empty)
             └── test 3 ── context C ── page
```

## Isolation you can rely on

Each test starts signed out, with no cookies, because its context is new:

```python
def test_each_test_gets_a_new_browser_context(context: BrowserContext, page: Page):
    assert context.cookies() == []
    page.goto("/tasks")
    expect(page).to_have_url("/login?next=/tasks")
```

Browser isolation is only half of it. The server still remembers what earlier tests did. TaskBoard keeps tasks per user, and the lab resets them before every test with an autouse fixture:

```python
@pytest.fixture(autouse=True)
def fresh_data(app_server: TaskBoardServer) -> None:
    app_server.state.reset()
```

In a real project the reset is an API call, a database transaction that is rolled back, or a unique user per test. Whatever the mechanism, the rule is the same: a test may not depend on what another test left behind. Tests that pass only in one order fail as soon as you run them in parallel.

```python
def test_each_test_starts_with_fresh_data(tasks_page: TasksPage):
    expect(tasks_page.items).to_have_count(3)
    expect(tasks_page.item("Prepare release notes")).to_have_count(0)
```

## Your own fixtures

A fixture is setup that a test asks for by name. Fixtures can depend on other fixtures, which lets you build a chain: open the login page, sign in, return the tasks screen.

```python
@pytest.fixture
def login_page(page: Page) -> LoginPage:
    login = LoginPage(page)
    login.open()
    return login


@pytest.fixture
def tasks_page(page: Page, login_page: LoginPage) -> TasksPage:
    login_page.sign_in("alice@example.test", "alice-pass")
    tasks = TasksPage(page)
    expect(tasks.heading).to_be_visible()
    return tasks
```

Both fixtures receive the same `page`, because pytest creates a function-scoped fixture once per test and shares it. The test then reads as a scenario:

```python
def test_add_and_complete_a_task(tasks_page: TasksPage):
    tasks_page.add("Prepare release notes")
    tasks_page.complete("Prepare release notes")
    expect(tasks_page.tasks_left).to_have_text("2 tasks left")
```

Put fixtures used by many files in `conftest.py`, and fixtures used by one file in that file. Signing in through the form in every test works but is slow; [Authentication](/learn/automation?topic=playwright-authentication&track=playwright) replaces it with saved state.

## Overriding context options

`browser_context_args` returns the dictionary passed to every new context. Override it to change viewport, locale, permissions or saved sign-in state for a module or the whole suite. Most lab modules start each test signed in as Alice:

```python
@pytest.fixture
def browser_context_args(browser_context_args: dict, alice_state: Path) -> dict:
    return {**browser_context_args, "storage_state": alice_state}
```

Always start from the incoming dictionary. Returning a new one drops `base_url` and any options set on the command line. The plugin declares this fixture with session scope; the lab's overrides are function-scoped, which works because only per-test fixtures read it. For one test, the `browser_context_args` marker does the same job, shown in [Browsers, devices and parallel runs](/learn/automation?topic=playwright-running-at-scale&track=playwright).

## Page objects

A page object wraps one screen: its locators, and the few operations a test performs there. Tests then say what they do, and the details of how live in one class.

```python
class TasksPage:
    def __init__(self, page: Page) -> None:
        self.page = page
        self.heading = page.get_by_role("heading", name="Tasks")
        self.new_task = page.get_by_label("New task")
        self.add_button = page.get_by_role("button", name="Add task")
        self.items = page.get_by_test_id("task-item")
        self.tasks_left = page.get_by_test_id("tasks-left")
```

Because locators are lazy, building them in `__init__` costs nothing and they stay valid as the page changes. Operations are short and end in a known state:

```python
    def add(self, title: str) -> None:
        self.new_task.fill(title)
        self.add_button.click()
        expect(self.item(title)).to_be_visible()
```

| Keep in the page object | Keep in the test |
| --- | --- |
| Locators for the screen | The scenario and its data |
| Multi-step operations (`add`, `sign_in`) | Assertions about the behaviour under test |
| Waits that complete an operation | Decisions about what counts as correct |

A page object that asserts business rules, or a hundred-method class for one screen, makes tests harder to read, not easier. If a method is used once, inline it.

## Several users in one test

Some behaviour only exists between users: sharing, permissions, chat. The `new_context` fixture creates more contexts with the same options as `context`. They are traced like the default one and closed after the test:

```python
def test_two_contexts_are_two_independent_users(new_context, alice_state: Path, admin_state: Path):
    # new_context() applies browser_context_args (base_url included), records
    # traces like the default context, and closes the context after the test.
    alice = TasksPage(new_context(storage_state=alice_state).new_page())
    admin = TasksPage(new_context(storage_state=admin_state).new_page())
    alice.open()
    admin.open()
    alice.add("Only Alice sees this")
    admin.page.reload()
    expect(admin.item("Only Alice sees this")).to_have_count(0)
```

Two contexts in one browser are two independent users. You do not need a second browser.

## Common mistakes

- **Sharing a page across tests** with a session or module scope. State leaks, and one failure breaks every test after it.
- **Relying on test order.** If test B needs data from test A, it fails alone and fails under pytest-xdist.
- **Replacing `browser_context_args` instead of extending it.** The base URL disappears and every `goto("/...")` fails.
- **Page objects that assert everything.** Keep the checks that define the behaviour in the test.
- **Opening a second browser for a second user.** A second context is faster and fully isolated.

## Summary

- The browser is shared for the session; each test gets its own context and page.
- Reset server-side data too, or a test can depend on another test's leftovers.
- Build setup as fixtures that depend on each other, and put shared ones in `conftest.py`.
- Override `browser_context_args` by extending the incoming dictionary.
- Page objects hold locators and operations; tests hold scenarios and assertions.
- `new_context` gives one test several independent users.
