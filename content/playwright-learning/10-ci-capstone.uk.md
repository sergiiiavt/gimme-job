# CI та фінальний проєкт

Тести, які запускаються лише на чиємусь ноутбуці, нікого не захищають. Цей останній розділ переносить набір у безперервну інтеграцію, показує, як читати падіння в CI, а потім розбирає фінальний проєкт: наскрізний тест, що використовує все з попередніх розділів, і завдання, яке ви збудуєте самі.

Розділ пояснює, що потрібно завданню CI, workflow GitHub Actions, альтернативу з Docker, розбір падінь, фінальні тести і вправу.

**Передумови:** усі попередні розділи, особливо [Автентифікація](/learn/automation?topic=playwright-authentication&track=playwright), [Мокування мережі та тестування API](/learn/automation?topic=playwright-network-and-api&track=playwright) і [Браузери, пристрої, паралельний запуск і повтори](/learn/automation?topic=playwright-running-at-scale&track=playwright).

## Що потрібно завданню CI

| Потреба | Як |
| --- | --- |
| Ті самі версії, що й локально | Зафіксований `requirements.txt`; браузери йдуть за версією Playwright |
| Браузери та їхні системні бібліотеки | `python -m playwright install --with-deps chromium` |
| Ціль | Базовий URL: сервер, який запускає завдання, preview-розгортання або стейджинг |
| Ізоляція | Дані, що належать кожному тесту, щоб паралельні воркери не конфліктували |
| Докази при падінні | Трейси й скриншоти, завантажені як артефакти |
| Обмеження часу | Таймаут завдання, щоб тест, що завис, не блокував чергу годинами |

Машини CI менші й завантаженіші за ноутбуки. Посібник Playwright з CI ставить стабільність вище за швидкість і радить там мало воркерів. На runner від GitHub два воркери — розумний початок; збільшуйте, лише якщо набір залишається зеленим.

## Workflow GitHub Actions

Лабораторія містить workflow для проєкту з такою самою структурою:

```yaml
name: Playwright tests

on:
  pull_request:
  push:
    branches: [main]

jobs:
  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v7

      - uses: actions/setup-python@v7
        with:
          python-version: '3.13'
          cache: pip

      - name: Install pinned test dependencies
        run: python -m pip install -r requirements.txt

      - name: Install Chromium and its system libraries
        run: python -m playwright install --with-deps chromium

      - name: Run the suite
        run: python -m pytest -n 2 --tracing retain-on-failure --screenshot only-on-failure --output test-results

      - name: Keep traces of failed tests
        if: failure()
        uses: actions/upload-artifact@v7
        with:
          name: playwright-traces
          path: test-results/
          retention-days: 7
```

`if: failure()` завантажує артефакти лише тоді, коли щось упало, а коротке зберігання не дає трейсам, які містять cookies і дані форм, жити місяцями. Цей сайт запускає саму лабораторію у власному CI на кожен pull request.

Замість установлення браузерів завдання може виконуватися в образі від Microsoft, де вже встановлено Python, браузери Playwright та їхні бібліотеки. Фіксуйте тег на версії Playwright, яку встановлюєте, наприклад `mcr.microsoft.com/playwright/python:v1.66.0-noble`.

## Розбір падіння в CI

```diagram
red job
  ├── download the playwright-traces artifact
  ├── open the failed test's trace.zip in trace.playwright.dev
  ├── read the failed action or assertion: expected, actual, call log
  │     ├── the app is wrong ─────────── file a bug, attach the trace
  │     ├── the test looked too early ── replace the read-and-assert with expect
  │     ├── data collided ────────────── give the test its own data
  │     └── environment was down ─────── fix or quarantine the environment, not the test
  └── run it locally with the same seed of data, headed, to confirm the fix
```

Не перезапускайте завдання, доки воно не пройде. Падіння, що зникає після перезапуску, — теж інформація: щось було нестабільним у застосунку чи в тесті, і трейс спроби, що впала, показує, де саме.

## Фінальний проєкт: чекліст релізу

Фінальні тести поєднують підготовку через API, збережений вхід, page objects, дії в UI і твердження як про те, що бачить користувач, так і про те, що зберіг сервер:

```python
def test_release_checklist(api: APIRequestContext, tasks: TasksPage):
    # Arrange through the API: fast, and not what this test is about.
    for title in ["Freeze the branch", "Run the regression suite"]:
        assert api.post("/api/tasks", data={"title": title}).status == 201
    tasks.page.reload()
    expect(tasks.items).to_have_count(5)

    # Act through the UI, the way a user would.
    tasks.complete("Freeze the branch")
    tasks.complete("Run the regression suite")
    expect(tasks.tasks_left).to_have_text("2 tasks left")

    # Assert what the user sees, then what the system stored.
    tasks.show("Done")
    expect(tasks.items).to_contain_text(["Update test data", "Freeze the branch", "Run the regression suite"])
    stored = {task["title"]: task["done"] for task in api.get("/api/tasks").json()}
    assert stored["Freeze the branch"] is True
    assert stored["Run the regression suite"] is True
```

Фікстура `tasks` відкриває сторінку задач для користувача, який увійшов через збережений стан:

```python
@pytest.fixture
def tasks(page: Page) -> TasksPage:
    tasks = TasksPage(page)
    tasks.open()
    return tasks
```

Нативні діалоги браузера (`alert`, `confirm`, `prompt`) автоматично закриваються, якщо їх не обробити. TaskBoard перепитує перед видаленням, тож тест спершу відповідає "Cancel", потім "OK" і записує, що в нього питали:

```python
def test_delete_asks_for_confirmation(tasks: TasksPage):
    messages: list[str] = []

    def answer(dialog: Dialog) -> None:
        messages.append(dialog.message)
        if len(messages) == 1:
            dialog.dismiss()
        else:
            dialog.accept()

    tasks.page.on("dialog", answer)
    delete = tasks.page.get_by_role("button", name="Delete Write test plan")
    delete.click()
    expect(tasks.items).to_have_count(3)
    delete.click()
    expect(tasks.items).to_have_count(2)
    assert messages == ['Delete "Write test plan"?'] * 2
```

Шлях валідації отримує власний короткий тест, бо його падіння має казати «валідація» і нічого більше:

```python
def test_empty_title_is_rejected_in_the_ui(tasks: TasksPage):
    tasks.new_task.fill("   ")
    tasks.add_button.click()
    expect(tasks.page.get_by_role("alert")).to_have_text("Enter a task title")
    expect(tasks.items).to_have_count(3)
```

## Вправа

Розширте лабораторію, починаючи з тесту. Кожен крок спирається на один розділ:

| Крок | Додайте | Розділ |
| --- | --- | --- |
| 1 | Тест, що фільтр "Active" ховає завершені задачі | Локатори, Твердження |
| 2 | Метод page object `delete(title)`, який обробляє діалог | Фікстури та page objects |
| 3 | Тест, що учасник, викликаючи `POST /api/tasks/clear-completed`, отримує HTTP 403 | Мережа та API |
| 4 | Мокована порожня відповідь для фільтра Done і перевірка порожнього стану | Мережа та API |
| 5 | Запуск набору у Firefox і WebKit і виправлення відмінностей | Запуск у масштабі |
| 6 | Навмисно зламаний тест, push і розбір падіння за трейсом із CI | CI |

Якщо зробити все добре, вийде набір приблизно з шістдесяти тестів, що виконується значно швидше за хвилину, входить раз на воркер, ніколи не спить і залишає трейс для кожного падіння. Саме такий вигляд має набір тестів Playwright, який команда може підтримувати.

## Типові помилки

- **Незафіксовані версії в CI.** Завдання встановлює новий Playwright, і тести ламаються без жодної зміни коду.
- **Жодних артефактів.** Червоне завдання без трейсу — гра у вгадування. Завантажуйте `test-results` при падінні.
- **Довге зберігання артефактів.** Трейси містять дані сесії. Зберігайте їх дні, а не місяці.
- **Перезапуск, доки не стане зеленим.** Цікава саме спроба, що впала; відкрийте її трейс.
- **Один гігантський наскрізний тест.** Коли він падає, ніхто не знає, яка поведінка зламалася. Тримайте кожен фінальний тест на одному сценарії.

## Підсумок

- Завданню CI потрібні зафіксовані версії, браузери із системними бібліотеками, базовий URL, ізольовані дані, артефакти й таймаут.
- Завантажуйте трейси лише при падінні та зберігайте їх недовго.
- Розбирайте падіння за трейсом: дефект застосунку, завчасне читання, конфлікт даних чи проблема середовища.
- Хороші наскрізні тести готують дані через API, діють через UI і перевіряють і екран, і збережені дані.
- Нативні діалоги типово закриваються; обробляйте їх через `page.on("dialog", ...)`, коли тесту це важливо.
