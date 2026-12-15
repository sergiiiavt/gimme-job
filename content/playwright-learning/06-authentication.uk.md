# Автентифікація та збережений стан

Більшість екранів, які варто тестувати, ховаються за входом. Вводити email і пароль на початку кожного тесту повільно, сотні разів повторює ті самі кроки і змушує падати всі тести, коли на сторінці входу з'являється баг. Playwright може увійти один раз, зберегти стан браузера у файл і починати кожен тест з цього стану, вже з виконаним входом.

Розділ пояснює, що містить storage state, як зберегти його раз на сесію, як використовувати його повторно, ролі, що ламає спільний стан, вхід через API і безпечне зберігання файлів стану.

**Передумови:** [Фікстури, ізоляція та page objects](/learn/automation?topic=playwright-fixtures-page-objects&track=playwright).

## Що таке storage state

Браузер після входу пам'ятає користувача в одному з кількох місць, залежно від застосунку:

| Де застосунок тримає сесію | Чи зберігає `storage_state()` |
| --- | --- |
| Cookies (cookie `session` у TaskBoard, `HttpOnly`) | Так |
| Local storage | Так |
| IndexedDB (наприклад, Firebase Authentication) | Лише з `indexed_db=True` |
| Session storage | Ні; він не переживає завантаження сторінки, і в Playwright немає API, щоб його зберегти |
| Токен лише в пам'яті JavaScript | Ні; увійдіть знову або задайте його через застосунок |

`context.storage_state(path=...)` записує цей стан у JSON. Якщо передати файл як `storage_state` під час створення контексту, контекст стартує з тими самими cookies і сховищем — саме це сервер бачить у запиті від користувача, який увійшов.

```diagram
session start ── sign in once through the form ── storage_state(path="alice.json")
                                                        │
test 1 ── new context(storage_state="alice.json") ── already signed in
test 2 ── new context(storage_state="alice.json") ── already signed in
test 3 ── new context()                           ── signed out (tests the login page)
```

## Збережіть стан раз на сесію

Лабораторія один раз входить через справжню форму, чекає, поки сторінка задач підтвердить успіх, і зберігає стан. Невелика допоміжна функція дозволяє використати це для кількох акаунтів:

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

`expect` перед збереженням важливий. Без нього стан міг би зберегтися до завершення запиту на вхід, і кожен тест стартував би без входу, падаючи заплутано і далеко від причини.

Область session означає один вхід на процес pytest. Під pytest-xdist кожен воркер — окремий процес, тож кожен воркер входить один раз. Лабораторії це підходить, бо в кожного воркера ще й власний сервер. Якщо середовище спільне, перевірте, чи дозволяє застосунок кілька одночасних сесій для одного акаунта.

## Повторне використання

Модуль, який має стартувати з виконаним входом, розширює `browser_context_args`:

```python
@pytest.fixture
def browser_context_args(browser_context_args: dict, alice_state: Path) -> dict:
    return {**browser_context_args, "storage_state": alice_state}


def test_saved_state_skips_the_login_form(page: Page):
    page.goto("/tasks")
    expect(page.get_by_role("heading", name="Tasks")).to_be_visible()
    expect(page.get_by_text("Signed in as Alice")).to_be_visible()
```

Збережений файл — звичайний JSON. Прочитати його в тесті — швидкий спосіб переконатися, з чого насправді складається стан «після входу»:

```python
def test_storage_state_file_holds_the_session_cookie(alice_state: Path):
    state = json.loads(alice_state.read_text())
    session = next(cookie for cookie in state["cookies"] if cookie["name"] == "session")
    assert session["httpOnly"] is True
    assert session["value"]
```

## Ролі

Дозволи — класичне джерело багів: елемент керування показано не тому користувачу або endpoint нічого не перевіряє. Збережіть стан для кожної ролі й перевірте обидва боки:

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

Тест адміністратора використовує `browser.new_context()`, а не фікстуру `new_context`, бо `browser_context_args` цього модуля вже задає `storage_state`; фікстура отримала б цей ключ двічі. Прихована кнопка — лише половина перевірки дозволів. API теж має відмовити в дії, і це тест на один рядок (див. [Мокування мережі та тестування API](/learn/automation?topic=playwright-network-and-api&track=playwright)).

## Що ламає спільний стан

Збережений стан — копія живої сесії. Усе, що завершує сесію на сервері, робить недійсними всі тести, які повторно використовують файл:

- вихід з акаунта,
- зміна пароля,
- сесія, що спливає раніше, ніж закінчується набір тестів,
- сервер, який дозволяє лише одну сесію на акаунт.

Тому тести, що виходять з акаунта, входять самостійно:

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

Симптом зламаного спільного стану впізнаваний: один тест проходить, а потім ціла низка наступних тестів опиняється на сторінці входу.

## Вхід через API

Форму треба тестувати, але лише в тестах про форму. Усюди інде вхід через API швидший і не залежить від розмітки сторінки входу. `APIRequestContext` у Playwright зберігає cookies так само, як браузер:

```python
@pytest.fixture
def api(playwright: Playwright, base_url: str) -> Iterator[APIRequestContext]:
    context = playwright.request.new_context(base_url=base_url)
    response = context.post("/api/login", data={"email": ALICE[0], "password": ALICE[1]})
    assert response.ok, response.text()
    yield context
    context.dispose()
```

Контекст запитів API теж може записати свої cookies через `storage_state(path=...)`, тож контекст браузера може стартувати із сесії, створеної через HTTP. Чи цього достатньо, залежить від застосунку: якщо під час входу JavaScript ще щось записує в local storage, відтворити це може лише вхід у браузері.

## Безпечне зберігання файлів стану

Файл storage state містить живі cookies сесії. Будь-хто з цим файлом увійшов під цим користувачем, доки сесія не спливе. Документація Playwright радить теку `playwright/.auth`, внесену в `.gitignore`; лабораторія записує стан у тимчасову теку pytest, яку ніколи не комітять. Використовуйте окремі тестові акаунти з мінімальними правами, потрібними тестам, ніколи не особистий акаунт, і ніколи не комітьте облікові дані. У CI беріть паролі із секретів.

## Типові помилки

- **Збереження стану до завершення входу.** Дочекайтеся того, що бачить лише користувач після входу, і тоді зберігайте.
- **Вихід з акаунта зі спільним станом.** Усі наступні тести, що його використовують, опиняються на сторінці входу.
- **Коміт файлів `.auth`.** Це облікові дані. Додайте теку в ignore.
- **Перевірка лише своєї ролі.** Переконайтеся, що інші ролі не бачать дії і не можуть її викликати.
- **Віра в те, що session storage зберігається.** Не зберігається; застосунку, який тримає там сесію, потрібен інший підхід.

## Підсумок

- `storage_state` зберігає cookies, local storage і, на запит, IndexedDB, тож тести можуть стартувати з виконаним входом.
- Зберігайте стан раз на сесію фікстурою, після того як переконалися, що вхід спрацював.
- Тримайте окремий стан для кожної ролі й перевіряйте, що кожна роль бачить і може викликати лише те, що їй дозволено.
- Усе, що завершує серверну сесію, робить спільний стан недійсним; тести, що виходять з акаунта, входять самостійно.
- Файли стану — це облікові дані: тримайте їх поза Git і використовуйте окремі тестові акаунти.
