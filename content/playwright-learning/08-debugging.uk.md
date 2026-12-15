# Налагодження: трейси, інспектор і codegen

Тест, що впав, — це питання: як виглядала сторінка і що намагався зробити Playwright у момент падіння? Playwright записує достатньо, щоб відповісти на нього постфактум, і дає інструменти, щоб пройти тест крок за кроком наживо. Якщо користуватися ними в правильному порядку, більшість падінь розбирається за п'ять хвилин, а не за пів дня перезапусків із print.

Розділ пояснює робочий порядок налагодження, трейси з pytest, власний запис трейсів, інспектор, codegen, скриншоти й відео, а також збирання того, що сторінка повідомляє про себе.

**Передумови:** [Мокування мережі та тестування API](/learn/automation?topic=playwright-network-and-api&track=playwright) і [Готовність до дії та автоочікування](/learn/automation?topic=playwright-actionability&track=playwright).

## Порядок налагодження

```diagram
1. read the error ── expected vs actual, call log, aria snapshot
        │ not enough?
2. open the trace ── DOM before and after each action, network, console
        │ still unclear?
3. re-run that one test headed ── --headed --slowmo 500
        │ need to poke at the page?
4. pause in the inspector ── PWDEBUG=1 or page.pause()
```

Більшість падінь закінчуються на кроці 1 або 2. Твердження, що не пройшло, виводить очікуване й фактичне значення, журнал виклику з тим, на що чекав Playwright, і aria-знімок елемента. Дія, що не вдалася, виводить перевірку, яка не пройшла, наприклад `element is not enabled` або який елемент `intercepts pointer events`. Прочитайте це, перш ніж чіпати код.

## Трейси з pytest

Трейс — це ZIP-файл з кожною дією, знімком DOM до і після неї, мережевими запитами, повідомленнями консолі та кодом тесту. pytest-playwright записує по одному на тест:

| Опція | Зберігає |
| --- | --- |
| `--tracing on` | Трейс кожного тесту |
| `--tracing retain-on-failure` | Трейси лише тестів, що впали: звичний вибір локально і в CI |
| `--screenshot only-on-failure` | Скриншот, коли тест падає |
| `--video retain-on-failure` | Відео тестів, що впали |
| `--output DIR` | Куди класти артефакти; типово `test-results` |

`pytest.ini` лабораторії задає перші дві з опцій для падінь. Тест, що впав, залишає теку зі своєю назвою:

```text
test-results/tests-test-01-first-test-py-test-home-page-has-title-and-heading-chromium/
    trace.zip
    test-failed-1.png
```

Відкрийте її вбудованим переглядачем або перетягніть файл на trace.playwright.dev, який читає його в браузері, нікуди не надсилаючи:

```bash
python -m playwright show-trace test-results/<test folder>/trace.zip
```

У переглядачі виберіть дію, що впала, і порівняйте знімки Before і After. Вкладка Log показує той самий журнал виклику, що й помилка. Вкладка Network показує, чи взагалі прийшли дані, потрібні сторінці, і це відрізняє повільний бекенд від зламаного локатора.

## Власний запис трейсу

Іноді потрібен трейс лише частини сценарію або контексту, який ви створили самі. Опція `--tracing` плагіна вже записує трейс типового `context`, і запуск другого трейсу на ньому падає з "Tracing has been already started". Лабораторія дає ручному запису власний контекст:

```python
@pytest.fixture
def own_context(browser: Browser, base_url: str, alice_state: Path):
    # --tracing in pytest.ini already traces the default `context` fixture,
    # so manual tracing gets a context of its own.
    context = browser.new_context(base_url=base_url, storage_state=alice_state)
    yield context
    context.close()


def test_record_a_trace_for_one_flow(own_context: BrowserContext, tmp_path: Path):
    own_context.tracing.start(screenshots=True, snapshots=True, sources=True)
    tasks = TasksPage(own_context.new_page())
    tasks.open()
    tasks.add("Traced task")
    trace = tmp_path / "trace.zip"
    own_context.tracing.stop(path=trace)
    with zipfile.ZipFile(trace) as archive:
        assert "trace.trace" in archive.namelist()
```

Довгі сценарії легше читати в переглядачі, коли кроки згруповано:

```python
def test_group_steps_in_the_trace(own_context: BrowserContext, tmp_path: Path):
    own_context.tracing.start(snapshots=True)
    own_context.tracing.group("Add a task")
    tasks = TasksPage(own_context.new_page())
    tasks.open()
    tasks.add("Grouped step")
    own_context.tracing.group_end()
    own_context.tracing.stop(path=tmp_path / "grouped.zip")
    assert (tmp_path / "grouped.zip").stat().st_size > 0
```

Трейси містять усе, що сторінка показувала й надсилала: cookies, токени, дані форм. Ставтеся до них як до логів із продакшну. Зберігайте їх як короткоживучі артефакти CI, а не як файли, які комітять або прикріплюють до публічних тікетів.

## Інспектор

Щоб пройти тест крок за кроком наживо, задайте `PWDEBUG=1` і вимкніть перехоплення виводу pytest:

```bash
PWDEBUG=1 python -m pytest -s tests/test_05_fixtures_page_objects.py -k add_and_complete
```

Браузер відкривається з вікном, типовий таймаут стає 0 (без таймауту), а Playwright Inspector зупиняється перед першою дією. Можна йти дія за дією, бачити, який елемент підсвічує кожен локатор, і пробувати локатори на живій сторінці. Щоб одразу перейти до цікавого місця, вставте `page.pause()` туди, де хочете зупинитися, запустіть у режимі налагодження і натисніть Resume: тест виконуватиметься, доки не дійде до паузи. Приберіть її перед комітом.

У Windows PowerShell спершу задайте змінну через `$env:PWDEBUG=1`, а потім запустіть pytest.

## Codegen

`playwright codegen` відкриває браузер і пише код, поки ви клікаєте:

```bash
python -m playwright codegen --target python-pytest http://127.0.0.1:8000/login
```

Він добре робить одну річ: знаходить розумний локатор для елемента, до якого ви не знаєте, як дістатися. Тести він пише погано. Запис не має тверджень, які варто залишати, не має фікстур, підготовки даних і містить кожен випадковий клік. Використовуйте його, щоб знайти локатори, а тест пишіть самі з page objects і справжніми твердженнями.

## Скриншоти, відео й зрозумілі журнали

Скриншоти одного елемента менші й простіші для порівняння, ніж знімки всієї сторінки:

```python
def test_screenshot_of_one_element(page: Page, tmp_path: Path):
    TasksPage(page).open()
    path = tmp_path / "list.png"
    page.get_by_role("list", name="Tasks").screenshot(path=path)
    assert path.read_bytes()[:4] == b"\x89PNG"
```

`describe()` дає локатору зрозуміле людині ім'я в журналах виклику і трейсах, що допомагає, коли page object будує довгий ланцюжок:

```python
def test_describe_a_locator_for_readable_logs(page: Page):
    TasksPage(page).open()
    counter = page.get_by_test_id("tasks-left").describe("tasks left counter")
    expect(counter).to_have_text("2 tasks left")
```

Відео — найдорожчий і найменш точний артефакт; трейс показує ті самі моменти разом із DOM. Записуйте відео лише там, де падіння має подивитися рецензент без Playwright.

## Що повідомляє сторінка

Помилки фронтенду часто пояснюють падіння UI раніше, ніж будь-який локатор. Збирайте неперехоплені винятки через подію `pageerror`, а вивід консолі — через `console`:

```python
def test_page_errors_are_collected(page: Page):
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(error.message))
    page.goto("/tasks")
    page.evaluate("setTimeout(() => { throw new Error('render failed') })")
    expect(page.get_by_test_id("task-item")).to_have_count(3)
    page.wait_for_timeout(100)
    assert errors == ["render failed"]
```

Короткий `wait_for_timeout` тут лише тому, що помилку кидає таймер, який запланував сам тест. У звичайних тестах чекайте на стан через `expect`, а не на тривалість.

## Типові помилки

- **Десять перезапусків замість відкриття трейсу.** У трейсі вже є DOM у момент падіння.
- **Запуск другого трейсу на контексті плагіна.** Він падає; використовуйте `--tracing` або власний контекст.
- **Коміт `page.pause()`.** CI висітиме до таймауту завдання.
- **Запис codegen як готовий тест.** Залиште локатори, тест напишіть самі.
- **Публічне поширення трейсів.** Вони містять cookies і дані форм.

## Підсумок

- Спершу прочитайте помилку: очікуване й фактичне значення, журнал виклику та aria-знімок відповідають на більшість падінь.
- `--tracing retain-on-failure` зберігає трейс кожного тесту, що впав, у `test-results`.
- Відкривайте трейси через `playwright show-trace` або trace.playwright.dev і порівнюйте знімки Before і After.
- `PWDEBUG=1 pytest -s` або `page.pause()` зупиняє тест в інспекторі.
- Codegen знаходить локатори, а не пише тести.
- Збирайте події `pageerror` і `console`, щоб бачити, що повідомила сторінка.
