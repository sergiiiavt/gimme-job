# Фікстури, ізоляція та page objects

Набір із п'яти тестів може жити в одному файлі зі скопійованим налаштуванням. Набір із п'ятисот — ні. Фікстури pytest і контексти браузера Playwright дають кожному тесту чисту і швидку відправну точку, а page objects тримають знання про роботу екрана в одному місці. Разом вони вирішують, чи буде набір тестів підтримуваним через рік.

Розділ пояснює фікстури, які дає pytest-playwright, як працює ізоляція, як писати власні фікстури, як перевизначати параметри контексту, page objects і кількох користувачів в одному тесті.

**Передумови:** [Web-first твердження](/learn/automation?topic=playwright-assertions&track=playwright) і фікстури pytest на рівні `yield` і `scope`.

## Фікстури, які ви отримуєте

| Фікстура | Область | Що це |
| --- | --- | --- |
| `playwright` | session | Екземпляр Playwright: типи браузерів, `devices`, `request`, `selectors` |
| `browser_name` | session | `"chromium"`, `"firefox"` або `"webkit"`, з `--browser` |
| `browser` | session | Один запущений браузер, спільний для всіх тестів сесії |
| `browser_context_args` | session | Словник параметрів для нових контекстів, зокрема `base_url` |
| `new_context` | function | Фабрика додаткових контекстів з тими самими параметрами та артефактами |
| `context` | function | Новий контекст браузера для цього тесту |
| `page` | function | Сторінка в цьому контексті |

Запуск браузера займає близько секунди; створення контексту — десятки мілісекунд. Тому браузер спільний, а контекст — ні. Контекст — це ізольований профіль браузера: власні cookies, local storage, кеш і дозволи.

```diagram
session ── browser (launched once)
             ├── test 1 ── context A ── page   (cookies, storage: A only)
             ├── test 2 ── context B ── page   (starts empty)
             └── test 3 ── context C ── page
```

## Ізоляція, на яку можна покластися

Кожен тест починається без входу і без cookies, бо його контекст новий:

```python
def test_each_test_gets_a_new_browser_context(context: BrowserContext, page: Page):
    assert context.cookies() == []
    page.goto("/tasks")
    expect(page).to_have_url("/login?next=/tasks")
```

Ізоляція браузера — лише половина справи. Сервер усе ще пам'ятає, що робили попередні тести. TaskBoard зберігає задачі для кожного користувача, і лабораторія скидає їх перед кожним тестом автоматичною фікстурою:

```python
@pytest.fixture(autouse=True)
def fresh_data(app_server: TaskBoardServer) -> None:
    app_server.state.reset()
```

У реальному проєкті скидання — це виклик API, транзакція бази даних, яку відкочують, або унікальний користувач для кожного тесту. Хай який механізм, правило однакове: тест не може залежати від того, що залишив інший тест. Тести, що проходять лише в одному порядку, падають, щойно їх запускають паралельно.

```python
def test_each_test_starts_with_fresh_data(tasks_page: TasksPage):
    expect(tasks_page.items).to_have_count(3)
    expect(tasks_page.item("Prepare release notes")).to_have_count(0)
```

## Власні фікстури

Фікстура — це налаштування, яке тест запитує за іменем. Фікстури можуть залежати від інших фікстур, і так будується ланцюжок: відкрити сторінку входу, увійти, повернути екран задач.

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

Обидві фікстури отримують ту саму `page`, бо pytest створює фікстуру з областю function один раз на тест і ділиться нею. Тест тоді читається як сценарій:

```python
def test_add_and_complete_a_task(tasks_page: TasksPage):
    tasks_page.add("Prepare release notes")
    tasks_page.complete("Prepare release notes")
    expect(tasks_page.tasks_left).to_have_text("2 tasks left")
```

Фікстури, якими користуються багато файлів, кладіть у `conftest.py`, а ті, що потрібні одному файлу, — у цей файл. Вхід через форму в кожному тесті працює, але повільно; розділ [Автентифікація](/learn/automation?topic=playwright-authentication&track=playwright) замінює його збереженим станом.

## Перевизначення параметрів контексту

`browser_context_args` повертає словник, який передається кожному новому контексту. Перевизначте його, щоб змінити viewport, локаль, дозволи або збережений стан входу для модуля чи всього набору. Більшість модулів лабораторії починають кожен тест від імені Alice:

```python
@pytest.fixture
def browser_context_args(browser_context_args: dict, alice_state: Path) -> dict:
    return {**browser_context_args, "storage_state": alice_state}
```

Завжди починайте з отриманого словника. Якщо повернути новий, зникнуть `base_url` і всі параметри, задані в командному рядку. Плагін оголошує цю фікстуру з областю session; перевизначення в лабораторії мають область function, і це працює, бо її читають лише фікстури окремого тесту. Для одного тесту ту саму роботу виконує маркер `browser_context_args`, показаний у розділі [Браузери, пристрої та паралельний запуск](/learn/automation?topic=playwright-running-at-scale&track=playwright).

## Page objects

Page object обгортає один екран: його локатори і кілька операцій, які на ньому виконує тест. Тести тоді кажуть, що вони роблять, а подробиці того, як саме, живуть в одному класі.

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

Оскільки локатори ліниві, їх створення в `__init__` нічого не коштує, і вони залишаються дійсними, поки сторінка змінюється. Операції короткі й закінчуються відомим станом:

```python
    def add(self, title: str) -> None:
        self.new_task.fill(title)
        self.add_button.click()
        expect(self.item(title)).to_be_visible()
```

| Тримайте в page object | Тримайте в тесті |
| --- | --- |
| Локатори екрана | Сценарій і його дані |
| Багатокрокові операції (`add`, `sign_in`) | Твердження про поведінку, яку тестуєте |
| Очікування, що завершують операцію | Рішення про те, що вважати правильним |

Page object, що перевіряє бізнес-правила, або клас на сотню методів для одного екрана роблять тести важчими для читання, а не легшими. Якщо метод використовується один раз, вбудуйте його в тест.

## Кілька користувачів в одному тесті

Деяка поведінка існує лише між користувачами: спільний доступ, дозволи, чат. Фікстура `new_context` створює додаткові контексти з тими самими параметрами, що й `context`. Вони записують трейси, як і типовий контекст, і закриваються після тесту:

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

Два контексти в одному браузері — це два незалежні користувачі. Другий браузер не потрібен.

## Типові помилки

- **Спільна сторінка для кількох тестів** з областю session чи module. Стан протікає, і одне падіння ламає всі наступні тести.
- **Залежність від порядку тестів.** Якщо тесту B потрібні дані з тесту A, він падає, коли його запускають окремо або під pytest-xdist.
- **Заміна `browser_context_args` замість розширення.** Базовий URL зникає, і кожен `goto("/...")` падає.
- **Page objects, що перевіряють усе.** Перевірки, які визначають поведінку, залишайте в тесті.
- **Другий браузер для другого користувача.** Другий контекст швидший і повністю ізольований.

## Підсумок

- Браузер спільний для сесії; кожен тест отримує власні контекст і сторінку.
- Скидайте й серверні дані, інакше тест може залежати від залишків іншого тесту.
- Будуйте налаштування як фікстури, що залежать одна від одної, а спільні кладіть у `conftest.py`.
- Перевизначайте `browser_context_args`, розширюючи отриманий словник.
- Page objects тримають локатори та операції; тести тримають сценарії та твердження.
- `new_context` дає одному тесту кількох незалежних користувачів.
