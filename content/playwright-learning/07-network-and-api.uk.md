# Мокування мережі та тестування API

Браузерний тест зазвичай залежить від бекенду, який ви контролюєте не повністю. Playwright стоїть між сторінкою і мережею, тож тест може підмінити відповідь, навмисно зламати запит, змінити справжні дані на льоту або дочекатися конкретного виклику. Та сама бібліотека надсилає і прямі HTTP-запити, тож вона добре підходить для тестування API і швидкої підготовки даних для UI-тестів.

Розділ пояснює маршрутизацію, мокування відповідей, імітацію збоїв, зміну справжніх відповідей, очікування мережевих викликів, тести API з `APIRequestContext` і поєднання підготовки через API з перевірками в UI.

**Передумови:** [Автентифікація та збережений стан](/learn/automation?topic=playwright-authentication&track=playwright). Основи HTTP (методи, коди статусу, JSON).

## Як працює маршрутизація

`page.route(pattern, handler)` реєструє обробник для кожного запиту, URL якого збігається з шаблоном. Запит зупиняється в Playwright, доки обробник не вирішить, що з ним робити:

```diagram
page ── fetch("/api/tasks?filter=all") ──► route handler
                                              ├─ route.fulfill(...)   answer without the server
                                              ├─ route.abort(...)     fail like a broken network
                                              ├─ route.fetch()        call the server, then edit the answer
                                              └─ route.continue_()    let it through unchanged
```

| Метод | Для чого |
| --- | --- |
| `route.fulfill(json=..., status=...)` | Повернути фіксовану відповідь: порожні списки, помилки, граничні випадки |
| `route.abort("connectionfailed")` | Імітувати збій мережі |
| `route.fetch()`, потім `route.fulfill(response=..., json=...)` | Залишити справжні дані, змінивши їх частину |
| `route.continue_()` | Пропустити запит далі, за потреби зі зміненими заголовками чи тілом |
| `route.fallback()` | Передати запит наступному обробнику, що підходить |

Шаблони — це glob або регулярні вирази, що порівнюються з повним URL. Запит списку в TaskBoard завжди має рядок запиту, тож `**/api/tasks?*` збігається з ним і не чіпає `POST /api/tasks`. Маршрут, доданий до `context`, а не до `page`, діє на всі сторінки цього контексту.

## Мок відповіді

Про порожній стан легко забути, і його незручно відтворювати на справжніх даних. Мок робить це одним рядком:

```python
def test_mocked_empty_list_shows_the_empty_state(page: Page):
    page.route("**/api/tasks?*", lambda route: route.fulfill(json=[]))
    page.goto("/tasks")
    expect(page.get_by_text("No tasks yet")).to_be_visible()
    expect(page.get_by_test_id("tasks-left")).to_have_text("0 tasks left")
```

Реєструйте маршрути до дії, яка запускає запит, — тут до `goto`. Маршрут, доданий після надсилання запиту, не має чого перехоплювати.

## Імітація збоїв

Обробка помилок — найслабше місце фронтенду і найтонше місце наборів тестів, бо справжні сервери рідко падають на замовлення. Обробник може зламати перший виклик і пропустити повторний:

```python
def test_server_error_shows_retry_and_recovers(page: Page):
    failures = {"left": 1}

    def fail_once(route: Route) -> None:
        if failures["left"]:
            failures["left"] -= 1
            route.fulfill(status=500, json={"error": "boom"})
        else:
            route.continue_()

    page.route("**/api/tasks?*", fail_once)
    page.goto("/tasks")
    expect(page.get_by_role("alert")).to_have_text("Could not load tasks. Try again.")
    page.get_by_role("button", name="Retry").click()
    expect(page.get_by_test_id("task-item")).to_have_count(3)
```

Розірване з'єднання — це не те саме, що HTTP 500: `fetch` відхиляється замість того, щоб повернути відповідь. TaskBoard пише про це в консоль, і тест її слухає:

```python
def test_network_failure_is_logged_to_the_console(page: Page):
    errors: list[str] = []
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.route("**/api/tasks?*", lambda route: route.abort("connectionfailed"))
    page.goto("/tasks")
    expect(page.get_by_role("alert")).to_be_visible()
    assert any("Task list request failed" in text for text in errors)
```

## Зміна справжньої відповіді

Іноді потрібен справжній бекенд з однією зміною: дуже довга назва, незвичний статус, додатковий елемент. `route.fetch()` виконує запит і повертає відповідь, яку можна змінити:

```python
def test_patch_a_real_response(page: Page):
    def add_long_title(route: Route) -> None:
        response = route.fetch()
        tasks = response.json()
        tasks.append({"id": 999, "title": "A" * 120, "done": False})
        route.fulfill(response=response, json=tasks)

    page.route("**/api/tasks?*", add_long_title)
    page.goto("/tasks")
    expect(page.get_by_test_id("task-item")).to_have_count(4)
    expect(page.get_by_test_id("tasks-left")).to_have_text("3 tasks left")
```

Збереження статусу й заголовків справжньої відповіді та зміна лише тіла тримає тест близько до продакшну. Для цілих записаних сесій `page.route_from_har()` відтворює HAR-файл.

## Очікування конкретного виклику

Коли результат кліку — це запит, чекайте саме на цей запит. `expect_response` — менеджер контексту: почніть чекати, виконайте дію всередині блоку, а потім прочитайте відповідь:

```python
def test_wait_for_the_request_the_click_sends(page: Page):
    tasks = TasksPage(page)
    tasks.open()
    tasks.new_task.fill("Watch the network")
    with page.expect_response(lambda response: response.url.endswith("/api/tasks") and response.request.method == "POST") as created:
        tasks.add_button.click()
    assert created.value.status == 201
    assert created.value.json()["title"] == "Watch the network"
```

Суть у тому, щоб почати чекати до кліку: якщо спершу клікнути, а потім почати чекати, швидка відповідь може прийти між цими кроками, і очікування висітиме до таймауту. `expect_request`, `expect_event` і `expect_popup` працюють за тим самим шаблоном.

## Тести API з `APIRequestContext`

`playwright.request.new_context()` створює HTTP-клієнт з базовим URL, типовими заголовками і сховищем cookies. Браузер йому не потрібен, тож тести API виконуються за мілісекунди. Фікстура `api` у лабораторії входить один раз і повторно використовує cookie сесії:

```python
def test_api_validates_the_title(api: APIRequestContext):
    response = api.post("/api/tasks", data={"title": "   "})
    assert response.status == 422
    assert response.json() == {"error": "title_required"}


def test_api_requires_a_session(playwright, base_url: str):
    anonymous = playwright.request.new_context(base_url=base_url)
    response = anonymous.get("/api/tasks")
    assert response.status == 401
    anonymous.dispose()
```

Словник у `data` надсилається як JSON. `form=` надсилає форму, `multipart=` — завантаження файлу, `params=` — рядок запиту. Відповідь зі статусом 4xx чи 5xx не кидає виняток; перевіряйте `response.status` або `response.ok` самостійно, як із будь-яким HTTP-клієнтом. Закривайте контексти, які створюєте, через `dispose()`.

| Перевірка | Приклад |
| --- | --- |
| Статус | `assert response.status == 201` |
| Тіло | `assert response.json()["title"] == "..."` |
| Заголовки | `assert response.headers["content-type"] == "application/json"` |
| Відмова | `assert anonymous.get("/api/tasks").status == 401` |

## Підготовка через API, перевірка в UI

Готувати дані через UI повільно, і тест тоді падає з причин, не пов'язаних із його темою. Створіть дані через API, а потім перевірте екран:

```python
def test_seed_through_the_api_check_in_the_ui(api: APIRequestContext, page: Page):
    created = api.post("/api/tasks", data={"title": "Seeded by the API"})
    assert created.status == 201
    tasks = TasksPage(page)
    tasks.open()
    expect(tasks.item("Seeded by the API")).to_be_visible()
    expect(tasks.tasks_left).to_have_text("3 tasks left")
```

Клієнт API і браузер — окремі клієнти, що увійшли під тим самим користувачем, тож сервер бачить один акаунт і дві сесії. Альтернатива — `page.request`, який ділиться cookies з контекстом браузера.

## Типові помилки

- **Маршрутизація після навігації.** Запит уже пішов. Реєструйте маршрути спочатку.
- **Мокування функції, яку тестуєте.** Мокуйте залежність, наприклад платіжного провайдера, що падає, а не поведінку, яку нібито перевіряєте.
- **Шаблони, що збігаються із зайвим.** `**/api/tasks*` перехопив би і `POST /api/tasks` та зламав би форму додавання. Робіть шаблони конкретними.
- **Спершу клік, потім очікування відповіді.** Почніть `expect_response` першим і клікайте всередині блоку.
- **Сприйняття 500 як винятку.** Відповіді API зі статусом помилки повертаються, а не кидаються; перевіряйте статус.

## Підсумок

- `page.route` перехоплює запити, що збігаються з шаблоном; обробник виконує, перериває, отримує й змінює або пропускає їх.
- Моки роблять порожні стани, помилки й граничні випадки дешевими для тестування.
- `route.fetch()` залишає справжній бекенд і змінює одну деталь.
- `expect_response` чекає на запит, який надсилає дія; запускайте його до дії.
- `APIRequestContext` тестує HTTP-endpoint'и напряму і готує дані для UI-тестів за мілісекунди.
