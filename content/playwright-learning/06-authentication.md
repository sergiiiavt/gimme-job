# Authentication and saved state

Most screens worth testing sit behind a sign-in. Typing an email and password at the start of every test is slow, repeats the same steps hundreds of times, and makes every test fail when the login page has a bug. Playwright can sign in once, save the browser's state to a file, and start each test from that state, already signed in.

This chapter covers what storage state contains, saving it once per session, reusing it, roles, what breaks shared state, signing in through the API, and keeping state files safe.

**Prerequisites:** [Fixtures, isolation and page objects](/learn/automation?topic=playwright-fixtures-page-objects&track=playwright).

## What storage state is

A signed-in browser remembers the user in one of a few places, depending on the application:

| Where the app keeps the session | Saved by `storage_state()` |
| --- | --- |
| Cookies (TaskBoard's `session` cookie, `HttpOnly`) | Yes |
| Local storage | Yes |
| IndexedDB (Firebase Authentication, for example) | Only with `indexed_db=True` |
| Session storage | No; it does not survive page loads, and Playwright has no API to persist it |
| A token held only in JavaScript memory | No; sign in again or set it through the app |

`context.storage_state(path=...)` writes that state as JSON. Passing the file as `storage_state` when creating a context starts the context with the same cookies and storage, which is exactly what the server sees on a signed-in request.

```diagram
session start ── sign in once through the form ── storage_state(path="alice.json")
                                                        │
test 1 ── new context(storage_state="alice.json") ── already signed in
test 2 ── new context(storage_state="alice.json") ── already signed in
test 3 ── new context()                           ── signed out (tests the login page)
```

## Save the state once per session

The lab signs in through the real form once, waits until the tasks page confirms it worked, and saves the state. A small helper keeps it reusable for several accounts:

```python
def save_signed_in_state(browser: Browser, base_url: str, credentials: tuple[str, str], path: Path) -> Path:
    context = browser.new_context(base_url=base_url)
    page = context.new_page()
    page.goto("/login")
    LoginPage(page).sign_in(*credentials)
    expect(page.get_by_role("heading", name="Tasks")).to_be_visible()
    context.storage_state(path=path)
    context.close()
    return path


@pytest.fixture(scope="session")
def alice_state(browser: Browser, base_url: str, tmp_path_factory: pytest.TempPathFactory) -> Path:
    return save_signed_in_state(browser, base_url, ALICE, tmp_path_factory.mktemp("auth") / "alice.json")
```

The `expect` before saving matters. Without it, the state might be saved before the sign-in request finished, and every test would start signed out with a confusing failure far from the cause.

Session scope means one sign-in per pytest process. Under pytest-xdist each worker is its own process, so each worker signs in once. That suits the lab, where every worker also has its own server. Against a shared environment, check that the application allows several sessions for one account at the same time.

## Reuse it

A module that should start signed in extends `browser_context_args`:

```python
@pytest.fixture
def browser_context_args(browser_context_args: dict, alice_state: Path) -> dict:
    return {**browser_context_args, "storage_state": alice_state}


def test_saved_state_skips_the_login_form(page: Page):
    page.goto("/tasks")
    expect(page.get_by_role("heading", name="Tasks")).to_be_visible()
    expect(page.get_by_text("Signed in as Alice")).to_be_visible()
```

The saved file is plain JSON. Reading it in a test is a quick way to confirm what a "signed-in" state actually consists of:

```python
def test_storage_state_file_holds_the_session_cookie(alice_state: Path):
    state = json.loads(alice_state.read_text())
    session = next(cookie for cookie in state["cookies"] if cookie["name"] == "session")
    assert session["httpOnly"] is True
    assert session["value"]
```

## Roles

Permissions are a classic source of bugs: a control shown to the wrong user, or an endpoint that checks nothing. Save one state per role and test both sides:

```python
def test_admin_sees_admin_only_controls(browser: Browser, base_url: str, admin_state: Path):
    context = browser.new_context(base_url=base_url, storage_state=admin_state)
    tasks = TasksPage(context.new_page())
    tasks.open()
    expect(tasks.page.get_by_role("button", name="Clear completed")).to_be_visible()
    tasks.page.get_by_role("button", name="Clear completed").click()
    expect(tasks.items).to_have_count(2)
    context.close()


def test_member_does_not_see_admin_controls(page: Page):
    TasksPage(page).open()
    expect(page.get_by_role("button", name="Clear completed")).to_be_hidden()
```

The admin test uses `browser.new_context()` rather than the `new_context` fixture because this module's `browser_context_args` already sets `storage_state`; the fixture would receive the key twice. A hidden button is only half of a permission check. The API must refuse the action too, which is a one-line API test (see [Network mocking and API testing](/learn/automation?topic=playwright-network-and-api&track=playwright)).

## What breaks shared state

A saved state is a copy of a live session. Anything that ends the session on the server invalidates every test that reuses the file:

- signing out,
- changing the password,
- a session that expires before the suite finishes,
- a server that allows only one session per account.

Tests that sign out therefore sign in on their own:

```python
def test_sign_out_uses_its_own_session(browser: Browser, base_url: str):
    # Signing out ends the session on the server. Doing it with the shared
    # saved state would sign out every later test that reuses that state.
    context = browser.new_context(base_url=base_url)
    page = context.new_page()
    page.goto("/login")
    LoginPage(page).sign_in("alice@example.test", "alice-pass")
    page.get_by_role("button", name="Sign out").click()
    expect(page).to_have_url("/login")
    page.goto("/tasks")
    expect(page).to_have_url("/login?next=/tasks")
    context.close()
```

The symptom of a broken shared state is distinctive: one test passes, and then a whole run of later tests land on the login page.

## Sign in through the API

The form needs testing, but only in the tests about the form. Everywhere else, signing in through the API is faster and does not depend on the login page's markup. Playwright's `APIRequestContext` keeps cookies like a browser does:

```python
@pytest.fixture
def api(playwright: Playwright, base_url: str) -> Iterator[APIRequestContext]:
    context = playwright.request.new_context(base_url=base_url)
    response = context.post("/api/login", data={"email": ALICE[0], "password": ALICE[1]})
    assert response.ok, response.text()
    yield context
    context.dispose()
```

An API request context can also write its cookies with `storage_state(path=...)`, so a browser context can start from a session created over HTTP. Whether that is enough depends on the app: if sign-in also sets something in local storage through JavaScript, only a browser sign-in reproduces it.

## Keep state files safe

A storage state file contains live session cookies. Anyone with the file is signed in as that user until the session expires. Playwright's documentation suggests a `playwright/.auth` folder listed in `.gitignore`; the lab writes state to pytest's temporary directory, which is never committed. Use dedicated test accounts with the least privilege the tests need, never a personal account, and never commit credentials. On CI, take passwords from secrets.

## Common mistakes

- **Saving state before sign-in completes.** Wait for something only a signed-in user sees, then save.
- **Signing out with the shared state.** Every later test that reuses it lands on the login page.
- **Committing `.auth` files.** They are credentials. Ignore the folder.
- **Testing only the role you signed in as.** Check that other roles cannot see or call the action.
- **Assuming session storage is saved.** It is not; an app that keeps the session there needs another approach.

## Summary

- `storage_state` saves cookies, local storage and, on request, IndexedDB, so tests can start signed in.
- Save state once per session with a fixture, after confirming the sign-in worked.
- Keep one state per role, and test that each role sees and can call only what it should.
- Anything that ends the server session invalidates shared state; tests that sign out sign in on their own.
- State files are credentials: keep them out of Git and use dedicated test accounts.
