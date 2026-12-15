# Браузери, пристрої, паралельний запуск і повтори

Набір тестів, що працює в одному браузері на одному ноутбуці, — це початок. Набір, на який покладається команда, працює в браузерах, якими користуються люди, на розмірах екрана, які вони мають, достатньо швидко, щоб його не пропускали, і з падіннями, що щось означають. Цей розділ про те, як до цього дійти й не перетворити набір на матрицю, яку ніхто не може прочитати.

Розділ пояснює вибір браузерів, емуляцію пристроїв і локалей, параметри контексту для окремого тесту, параметризовані тести, паралельний запуск з pytest-xdist, повтори і нестабільні тести.

**Передумови:** [Фікстури, ізоляція та page objects](/learn/automation?topic=playwright-fixtures-page-objects&track=playwright) і [Налагодження](/learn/automation?topic=playwright-debugging&track=playwright).

## Вибір браузерів

Кожна опція `--browser` проганяє весь набір ще раз у цьому рушії, а ідентифікатори тестів показують, який саме: `test_home_page_has_title_and_heading[chromium]`.

```bash
python -m playwright install chromium firefox webkit
python -m pytest --browser chromium --browser firefox --browser webkit
python -m pytest --browser chromium --browser-channel chrome
```

| Рушій | Покриває | Примітки |
| --- | --- | --- |
| Chromium | Chrome, Edge та інші браузери на Chromium | Типовий; `--browser-channel chrome` або `msedge` запускає брендовану збірку |
| Firefox | Firefox | Збірка Firefox від Playwright |
| WebKit | Рушій, на якому працює Safari | Не сам Safari, а найближчий автоматизований варіант, на будь-якій ОС |

Запуск кожного тесту в трьох рушіях утричі збільшує вартість. Поширений поділ: увесь набір у Chromium на кожен pull request, а повна матриця рушіїв — щоночі або перед релізом. Коли тест має сенс лише в деяких рушіях, позначте його маркером, а не розгалужуйте всередині:

```python
@pytest.mark.only_browser("chromium")
def test_runs_only_in_chromium(page: Page, browser_name: str):
    assert browser_name == "chromium"
    page.goto("/")
    expect(page).to_have_title("TaskBoard")


@pytest.mark.skip_browser("webkit")
def test_skipped_in_webkit(page: Page, browser_name: str):
    assert browser_name != "webkit"
```

## Пристрої

`playwright.devices` містить описи поширених телефонів і планшетів: viewport, коефіцієнт масштабу пристрою, user agent, підтримку дотику і те, чи це мобільний браузер. Розпакуйте опис у контекст:

```python
def test_phone_layout_hides_the_user_name(playwright: Playwright, browser: Browser, base_url: str, alice_state: Path):
    pixel = playwright.devices["Pixel 7"]
    context = browser.new_context(**pixel, base_url=base_url, storage_state=alice_state)
    page = context.new_page()
    TasksPage(page).open()
    assert page.viewport_size["width"] < 600
    expect(page.get_by_text("Signed in as Alice")).to_be_hidden()
    expect(page.get_by_role("button", name="Sign out")).to_be_visible()
    context.close()
```

Для всього прогону `--device "Pixel 7"` застосовує опис до типового контексту. Емуляція — не справжній пристрій: вона відтворює розмір екрана, події дотику і user agent, але не CPU і GPU телефона, не справжній Safari і не екранну клавіатуру. Вона добре ловить проблеми розкладки й адаптивної поведінки і не замінює перевірку на справжньому залізі для всього, що стосується продуктивності.

## Параметри контексту для окремого тесту

Локаль, часовий пояс, колірна схема, дозволи й геолокація — це параметри контексту. Маркер `browser_context_args` задає їх для одного тесту поверх параметрів модуля:

```python
@pytest.mark.browser_context_args(viewport={"width": 480, "height": 800}, locale="uk-UA", timezone_id="Europe/Kyiv")
def test_context_options_from_a_marker(page: Page):
    page.goto("/")
    assert page.viewport_size == {"width": 480, "height": 800}
    assert page.evaluate("navigator.language") == "uk-UA"
    noon_utc = "new Date('2026-07-01T12:00:00Z').toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })"
    assert page.evaluate(noon_utc) == "15:00"  # Kyiv is UTC+3 in summer
```

Тест перевіряє час на годиннику, а не назву часового поясу. Chromium повертає `Europe/Kyiv` під старішою назвою ICU `Europe/Kiev`, тож твердження про назву падає, хоча поведінка, яку бачать користувачі, правильна. Перевіряйте поведінку.

| Параметр | Типове використання |
| --- | --- |
| `locale`, `timezone_id` | Формати дат і чисел, перекладений інтерфейс, межі доби |
| `color_scheme="dark"` | Темна тема |
| `permissions=["geolocation"]`, `geolocation={...}` | Функції, що залежать від місцезнаходження |
| `viewport`, `device_scale_factor` | Адаптивна розкладка, зображення високої щільності |
| `offline=True` | Поведінка вебзастосунку без мережі |

## Параметризуйте дані, а не браузери

`pytest.mark.parametrize` запускає один тест з кількома вхідними значеннями. Це підходить для граничних значень і наборів символів, особливо через API, де кожен випадок коштує мілісекунди:

```python
@pytest.mark.parametrize("title", ["Buy milk", "Ünïcødé ✓ задача", "x" * 200])
def test_titles_round_trip_through_the_api(api: APIRequestContext, title: str):
    created = api.post("/api/tasks", data={"title": title}).json()
    listed = api.get("/api/tasks").json()
    assert created in listed
```

Вимір браузерів залиште для `--browser`. Ручна параметризація браузерів дублює те, що вже робить плагін, і ламає маркери `skip_browser` і `only_browser`.

## Паралельний запуск з pytest-xdist

`pytest -n 4` запускає чотири процеси-воркери і розподіляє між ними тести. `-n auto` використовує по одному воркеру на ядро CPU. Кожен воркер — окремий процес Python із власними фікстурами сесії, тож у кожного свій браузер, а в лабораторії — і свій сервер TaskBoard:

```python
def test_every_worker_gets_its_own_server(app_server: TaskBoardServer, worker_id: str):
    # worker_id is "master" without pytest-xdist and "gw0", "gw1", ... with -n.
    assert app_server.url.startswith("http://127.0.0.1:")
    assert worker_id == "master" or worker_id.startswith("gw")
```

```diagram
pytest -n 3
 ├── gw0: browser + server + data ── tests A, D, G …
 ├── gw1: browser + server + data ── tests B, E, H …
 └── gw2: browser + server + data ── tests C, F, I …
```

Кожен воркер платить фіксовану ціну запуску браузера й сервера, тож невеликий набір на кшталт лабораторії виграє мало, а набір із сотень тестів пришвидшується майже в стільки разів, скільки є воркерів. Якщо середовище спільне, воркери ділять бекенд. Тоді тестам потрібні власні дані, наприклад унікальний користувач або унікальний префікс назв для кожного тесту, інакше вони бачитимуть зміни одне одного. Паралельний запуск не створює залежностей від порядку; він показує ті, що вже були в наборі.

## Повтори та нестабільні тести

Нестабільний тест проходить і падає на тому самому коді. pytest-rerunfailures перезапускає тести, що впали:

```bash
python -m pytest --reruns 2 --reruns-delay 1
python -m pytest --reruns 2 --only-rerun TimeoutError
```

Повтори тримають пайплайн зеленим, поки ви розбираєтеся. Вони нічого не виправляють, а набір, який повторює все, мовчки ховає справжні нестабільні баги продукту, наприклад гонку в UI, на яку натраплять і користувачі. Робоча політика:

1. Дозволяйте в CI щонайбільше один-два повтори й показуйте, яким тестам вони знадобилися.
2. Вважайте тест, якому знадобився повтор, дефектом із відповідальним, а не успіхом.
3. Відкрийте трейс спроби, що впала. З `--tracing retain-on-failure` він лежить у `test-results`.
4. Виправте причину: відсутнє очікування стану, спільні дані, залежність від порядку або справжню гонку в застосунку.

Для одного відомого нестабільного тесту, який поки не вдається виправити, `@pytest.mark.flaky(reruns=2)` обмежує повтори цим тестом, і виняток залишається видимим у коді.

## Типові помилки

- **Кожен тест у кожному браузері на кожен коміт.** Утричі дорожче, і результати ніхто не читає. Розділяйте за етапами пайплайну.
- **Емуляція як справжні пристрої.** Вона покриває розкладку й введення, але не продуктивність і не справжній Safari.
- **Спільні дані під `-n`.** Тести, що проходять окремо й падають паралельно, ділять стан.
- **Глобальні повтори як виправлення.** Повтори ховають нестабільність і гонки в продукті. Рахуйте повтори й виправляйте причини.
- **Твердження про назви реалізації**, як-от ідентифікатор часового поясу, замість того, що бачать користувачі.

## Підсумок

- `--browser` повторює набір для кожного рушія; маркери обмежують окремі тести.
- Описи пристроїв і параметри контексту емулюють екрани, локалі, часові пояси й дозволи.
- Маркер `browser_context_args` змінює параметри контексту для одного тесту.
- `pytest -n` запускає воркери в окремих процесах, кожен із власними фікстурами сесії.
- Повтори дають час; трейси й виправлення прибирають нестабільність.
