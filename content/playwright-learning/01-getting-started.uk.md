# Початок роботи з Playwright для Python

Playwright керує справжніми браузерами Chromium, Firefox і WebKit прямо з тесту. Цей курс навчає його так, як ним користується більшість Python-команд: через pytest і плагін `pytest-playwright`, із синхронним API. Кожен приклад на Python у десяти розділах скопійовано з лабораторного проєкту, який проганяється в CI цього сайту, тож код, який ви читаєте, уже пройшов перевірку.

Цей розділ пояснює, з чого складається інструмент, як його встановити, як написати перший тест, навіщо потрібен базовий URL, як запускати тести і як улаштована лабораторія. Справжнє написання тестів починається в наступному розділі, [Локатори](/learn/automation?topic=playwright-locators&track=playwright).

**Передумови:** базовий Python (функції, імпорти, віртуальне оточення) і перше знайомство з pytest. Курс [Автоматизація тестування](/learn/automation) пояснює, коли UI-тести варті своєї ціни, а коли ні.

## Як поєднуються частини

Між тестом і сторінкою є чотири шари:

```diagram
your test (pytest function)
   │ asks for fixtures: page, context, browser
pytest-playwright plugin ── CLI options: --browser, --headed, --tracing …
   │ creates and closes them around each test
playwright (Python package, sync API)
   │ sends commands over a pipe
Playwright driver (bundled Node.js process)
   │ speaks each engine's protocol
Chromium · Firefox · WebKit (browser builds downloaded by `playwright install`)
```

Python-пакет містить власний драйвер, тож Node.js встановлювати не потрібно. Браузери завантажуються окремо і прив'язані до версії Playwright: Playwright 1.66.0 очікує конкретні збірки кожного рушія, і `playwright install` завантажує саме їх.

| Частина | Що дає |
| --- | --- |
| `playwright` | API: `Page`, `Locator`, `expect`, перехоплення мережі, трейси |
| `pytest-playwright` | Фікстури (`page`, `context`, `browser`, `new_context`), опції CLI, артефакти при падінні |
| pytest | Пошук тестів, фікстури, параметризація, плагіни на кшталт pytest-xdist |
| Збірки браузерів | Chromium, Firefox і WebKit, узгоджені з установленою версією Playwright |

У Playwright є й асинхронний API (`playwright.async_api`). Для нього потрібен окремий плагін, `pytest-playwright-asyncio`. Якщо сам застосунок, який ви тестуєте, не побудований на asyncio, синхронний API простіше читати й налагоджувати. Саме його використовує цей курс.

## Встановлення

Фіксуйте версії. Оновлення Playwright змінює збірки браузерів, і незафіксоване встановлення в CI — типовий спосіб зламати набір тестів за ніч без жодної зміни коду. У `requirements.txt` лабораторії зафіксовано все:

```text
playwright==1.66.0
pytest==9.2.0
pytest-playwright==0.10.0
pytest-xdist==3.9.0
pytest-rerunfailures==16.7
```

Потім встановіть пакети й браузер:

```bash
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m playwright install chromium
```

На Linux-машині в CI додайте `--with-deps`, щоб Playwright також установив системні бібліотеки, потрібні браузеру. Встановлюйте лише ті рушії, які запускаєте: для початку достатньо Chromium, а кожен доданий рушій — це ще одне завантаження і ще одна колонка падінь, які доведеться розбирати.

## Перший тест

```python
def test_home_page_has_title_and_heading(page: Page):
    page.goto("/")
    expect(page).to_have_title("TaskBoard")
    expect(page.get_by_role("heading", name="TaskBoard")).to_be_visible()
```

Три речі відбуваються без жодного коду налаштування. Плагін запускає браузер один раз на сесію, створює для цього тесту новий контекст браузера і відкриває в ньому сторінку. Коли тест закінчується, контекст закривається, тож cookies і сховище ніколи не потрапляють у наступний тест.

`page.goto("/")` працює завдяки базовому URL. `expect(...)` — це твердження Playwright. На відміну від звичайного `assert`, воно повторює перевірку, доки умова не виконається або не мине таймаут (типово 5 секунд). Розділ [Web-first твердження](/learn/automation?topic=playwright-assertions&track=playwright) пояснює, чому це важливіше за все інше в UI-тестуванні.

Трохи довший тест показує звичний ритм: знайти, виконати дію, перевірити:

```python
def test_wrong_password_shows_an_error(page: Page):
    page.goto("/login")
    page.get_by_label("Email").fill("alice@example.test")
    page.get_by_label("Password").fill("wrong")
    page.get_by_role("button", name="Sign in").click()
    expect(page.get_by_role("alert")).to_have_text("Invalid email or password")
```

Тут немає `sleep` і немає явного очікування. `fill` і `click` чекають на свої цілі, а твердження чекає на повідомлення про помилку. Тест читається як опис того, що робить користувач.

## Базовий URL

Якщо вписати `http://localhost:8000` у кожен `goto`, тести прив'яжуться до одного середовища. pytest-playwright бере `base_url` і передає його кожному контексту браузера, тож відносні шляхи розв'язуються відносно нього. Задати його можна через `--base-url`, у `pytest.ini` або фікстурою. Лабораторія запускає власний сервер і перевизначає фікстуру:

```python
@pytest.fixture(scope="session")
def app_server() -> Iterator[TaskBoardServer]:
    server = start_server()
    yield server
    server.shutdown()


@pytest.fixture(scope="session")
def base_url(app_server: TaskBoardServer) -> str:
    return app_server.url
```

З фікстурою той самий набір тестів може працювати з локальним сервером, контейнером або стейджингом. Змінюється лише базовий URL.

## Запуск тестів

| Команда | Результат |
| --- | --- |
| `python -m pytest` | Запустити все без вікна браузера в Chromium |
| `python -m pytest -k sign_in` | Запустити тести, назва яких збігається |
| `python -m pytest --headed --slowmo 300` | Бачити браузер, 300 мс між діями |
| `python -m pytest --browser firefox` | Інший рушій, якщо він установлений |
| `python -m pytest --tracing retain-on-failure` | Зберегти трейс кожного тесту, що впав |
| `python -m pytest -x` | Зупинитися на першому падінні |

Ці опції застосовуються до типових фікстур плагіна `browser`, `context` і `page`. Контекст, який ви створюєте самі через `browser.new_context()`, їх не отримує. Ця деталь знову знадобиться в розділі [Налагодження](/learn/automation?topic=playwright-debugging&track=playwright).

`pytest.ini` лабораторії задає типові значення, щоб простий `pytest` поводився однаково на будь-якій машині:

```text
[pytest]
testpaths = tests
pythonpath = .
addopts = --browser chromium --tracing retain-on-failure --screenshot only-on-failure
```

## Лабораторія

Для швидких інтерактивних прикладів локаторів і дій без встановлення Playwright відкрийте [Playwright Playground](/playgrounds/playwright?topic=role&lang=uk). Лабораторія TaskBoard нижче запускає справжні тести.

Лабораторія лежить у [`examples/playwright-python-lab`](https://github.com/sergiiiavt/gimme-job/tree/main/examples/playwright-python-lab) у репозиторії GimmeJob. Вона тестує TaskBoard — невеликий список задач зі сторінкою входу, сторінкою задач і JSON API. Застосунок — це HTTP-сервер на стандартній бібліотеці, який pytest запускає на вільному порту, тож окрім зафіксованих пакетів лабораторії нічого не потрібно.

| Шлях | Вміст |
| --- | --- |
| `taskboard/` | Застосунок: `server.py` і три HTML-сторінки |
| `conftest.py` | Сервер, базовий URL, скидання даних, збережений стан входу, API-клієнт |
| `pages/` | Page objects для входу та задач |
| `tests/test_01_…` до `test_10_…` | По одному файлу на розділ |
| `ci/playwright-tests.yml` | Workflow GitHub Actions для такого набору тестів |

Два акаунти існують лише всередині лабораторії: `alice@example.test` з паролем `alice-pass` і `admin@example.test` з `admin-pass`. Фікстура скидає задачі всіх користувачів перед кожним тестом, тож тести можна запускати в будь-якому порядку.

## Типові помилки

- **Встановлення без фіксації версій.** `pip install playwright` сьогодні й через місяць дасть різні браузери. Зафіксуйте пакет, і браузери підтягнуться за ним.
- **Забутий `playwright install`.** Пакет встановлюється без проблем, а перший тест падає з повідомленням про відсутній виконуваний файл. Браузери — окремий крок, і в CI він теж потрібен.
- **`assert` для вмісту сторінки.** `assert page.title() == "TaskBoard"` перевіряє один раз і змагається зі сторінкою. Використовуйте `expect`.
- **Абсолютні URL усюди.** Задайте базовий URL один раз і пишіть шляхи.
- **Налагодження наосліп у headless-режимі.** Запустіть один тест, що падає, з `--headed --slowmo` або запишіть трейс, перш ніж змінювати код.

## Підсумок

- pytest-playwright дає кожному тесту новий контекст і сторінку та закриває їх після тесту.
- Python-пакет містить власний драйвер; збірки браузерів встановлюються окремо і прив'язані до версії Playwright.
- Базовий URL робить тести незалежними від середовища.
- Знайти, виконати дію, перевірити: дії чекають на свої цілі, а `expect` чекає на результат, тож тестам не потрібні паузи.
- Десять тестових файлів лабораторії відповідають десяти розділам, і кожен фрагмент коду тут узято з них.
