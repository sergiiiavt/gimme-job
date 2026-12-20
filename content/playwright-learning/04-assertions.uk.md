# Web-first твердження

UI-тест падає з двох причин: або помиляється застосунок, або тест подивився завчасно. `expect` у Playwright прибирає більшість падінь другого типу. Він перевіряє умову знову і знову, доки вона не виконається або не мине таймаут, тож тест чекає на потрібний стан, а не на вгадану тривалість.

Розділ пояснює, чому звичайний `assert` змагається зі сторінкою, які твердження ви використовуватимете найчастіше, заперечення і таймаути, точне порівняння тексту, м'які твердження і те, що варто перевіряти взагалі.

**Передумови:** [Локатори](/learn/automation?topic=playwright-locators&track=playwright) і [Готовність до дії та автоочікування](/learn/automation?topic=playwright-actionability&track=playwright).

[Технічна довідка: твердження й час](/learn/automation?topic=playwright-ref-assertions-clock&track=playwright-reference&lang=uk).

## Звичайний assert змагається зі сторінкою

Playground: [Читання значень](/playgrounds/playwright?topic=reads&lang=uk) · [Читання і повторні перевірки](/playgrounds/playwright?topic=waiting&lang=uk).

TaskBoard завантажує список з API вже після того, як завантажилася сама сторінка. З `?delay=1000` API відповідає на секунду пізніше. Одноразове читання лічильника отримує те, що в цю мить є на екрані:

```python
def test_reading_a_value_once_races_the_page(page: Page):
    page.goto("/tasks?delay=1000")
    snapshot = page.get_by_test_id("tasks-left").inner_text()
    assert snapshot == ""
    expect(page.get_by_test_id("tasks-left")).to_have_text("2 tasks left")
```

Тест проходить лише тому, що навмисно перевіряє порожнє значення. Написаний звичним способом, `assert counter.inner_text() == "2 tasks left"` падав би на повільній машині й проходив на швидкій — це і є визначення нестабільного тесту. Рядок з `expect` чекає, поки текст з'явиться.

```diagram
plain assert:   read ──► compare ──► fail (data not there yet)
expect:         read ──► compare ──► retry ──► … ──► pass (data arrived)
                                       └── or fail after the timeout, with a call log
```

## Найуживаніші твердження

Playground: [Твердження](/playgrounds/playwright?topic=expect&lang=uk) · [Приховані елементи](/playgrounds/playwright?topic=hidden&lang=uk) · [Стани елементів](/playgrounds/playwright?topic=visibility&lang=uk).

| Твердження | Чекає, поки |
| --- | --- |
| `to_be_visible()`, `to_be_hidden()` | Елемент показано, або він прихований чи відсутній |
| `to_have_text(text)` | Увесь текст збігається з рядком, регулярним виразом або, для списку, з кожним елементом по порядку |
| `to_contain_text(text)` | Текст містить значення; для списку кожне значення є у відповідному елементі, по порядку |
| `to_have_count(n)` | Локатор знаходить рівно `n` елементів |
| `to_have_value(value)` | Поточне значення поля збігається |
| `to_be_checked()`, `to_be_enabled()`, `to_be_disabled()` | Елемент керування в цьому стані |
| `to_have_attribute(name, value)`, `to_have_class(value)` | Атрибут або клас збігається |
| `to_have_accessible_name(name)`, `to_have_role(role)` | Властивості доступності збігаються |
| `expect(page).to_have_url(url)`, `to_have_title(title)` | Сторінка перейшла за адресою або має заголовок |

Повільний список показує, як кілька з них чекають по черзі:

```python
def test_web_first_assertion_waits_for_slow_data(page: Page):
    page.goto("/tasks?delay=1500")
    expect(page.get_by_test_id("task-item")).to_have_count(3)
    expect(page.get_by_test_id("tasks-left")).to_have_text("2 tasks left")
    expect(page.get_by_test_id("loading")).to_be_hidden()
```

Твердження про стан часто зрозуміліші за текст:

```python
def test_checkbox_and_attribute_state(page: Page):
    page.goto("/tasks")
    done = page.get_by_test_id("task-item").filter(has_text="Update test data")
    expect(done.get_by_role("checkbox")).to_be_checked()
    expect(done).to_have_class("done")
    expect(page.get_by_role("button", name="All")).to_have_attribute("aria-pressed", "true")
```

## Заперечення, regex і таймаути

Кожне твердження має форму `not_`: `not_to_be_visible()`, `not_to_have_text()`, `not_to_have_attribute()`. Заперечне твердження теж чекає — поки умова не перестане виконуватися. `expect(alert).not_to_be_visible()` проходить, щойно повідомлення зникає, і падає, лише якщо воно все ще на місці, коли мине таймаут.

Типовий таймаут — 5 секунд. Передайте `timeout=` одному твердженню, коли знаєте, що операція повільна, або один раз викличте `expect.set_options(timeout=...)`, щоб змінити типове значення. Якщо підняти його всюди, повільні сторінки сховаються, а падіння повідомлятимуться довше.

```python
def test_text_regex_negation_and_custom_timeout(page: Page):
    page.goto("/tasks?delay=2000")
    items = page.get_by_test_id("task-item")
    expect(items.first).to_have_text(re.compile(r"^Write"), timeout=8000)
    expect(items).to_contain_text(["Write test plan", "Update test data"])
    expect(page.get_by_role("alert")).not_to_be_visible()
    expect(page).to_have_url(re.compile(r"/tasks\?delay=2000$"))
```

## Що порівнює `to_have_text`

Playground: [Перевірки списків](/playgrounds/playwright?topic=list-assertions&lang=uk).

`to_have_text` порівнює весь текст елемента разом із нащадками. Рядок TaskBoard містить назву і кнопку "Delete", тож текст рядка — "Update test dataDelete":

```python
def test_filter_shows_only_finished_tasks(tasks_page: TasksPage):
    tasks_page.show("Done")
    expect(tasks_page.items).to_have_count(1)
    expect(tasks_page.items).to_have_text(["Update test dataDelete"])
    expect(tasks_page.items).to_contain_text(["Update test data"])
```

Перше твердження правильне, але крихке, бо залежить від того, що ще є в рядку. Або перевіряйте вужчий елемент (мітку всередині рядка), або використовуйте `to_contain_text`. Коли текстове твердження падає, помилка показує очікуване й фактичне значення та aria-знімок елемента, і зазвичай розбіжність одразу видно.

## М'які твердження

Звичайний `expect`, що не пройшов, зупиняє тест. `expect.soft` записує падіння і дає тесту продовжити роботу. Це корисно, коли на одній сторінці треба перевірити кілька незалежних речей:

```python
def test_soft_assertions_report_every_failure_at_the_end(page: Page):
    page.goto("/tasks")
    expect.soft(page.get_by_role("heading", name="Tasks")).to_be_visible()
    expect.soft(page.get_by_test_id("task-item")).to_have_count(3)
    expect.soft(page.get_by_test_id("tasks-left")).to_have_text("2 tasks left")
```

У Python для цього потрібен pytest-playwright: плагін збирає м'які падіння під час тесту, а наприкінці позначає тест як упалий з одним `ExceptionGroup`, у якому перелічено всі промахи. Використовуйте м'які твердження лише для незалежних перевірок. Якщо подальші кроки залежать від попередньої перевірки, м'яке падіння дає лише каскад заплутаних помилок.

## Що перевіряти

Твердження має перевіряти те, на що покладається користувач або наступна система: збережений рядок, повідомлення про помилку, нову адресу, кількість елементів. Два правила тримають твердження чесними:

- **Перевіряйте результат, а не дію.** Те, що `click()` повернувся, означає, що клік надіслано. `expect(row).to_be_visible()` означає, що задача існує.
- **Одне твердження на поведінку.** Десять тверджень про деталі стилю змусять тест падати з причин, які нікого не цікавлять. Оберіть кілька фактів, що доводять поведінку.

| Замість | Перевіряйте |
| --- | --- |
| `assert locator.is_visible()` | `expect(locator).to_be_visible()` |
| `assert locator.inner_text() == "Saved"` | `expect(locator).to_have_text("Saved")` |
| `time.sleep(2)`, а потім `assert` | Лише `expect`, який чекає сам |
| `assert page.url == ".../tasks"` | `expect(page).to_have_url(...)` |
| Підрахунок `all()` через `len()` | `expect(locator).to_have_count(n)` |

## Типові помилки

- **`is_visible()` або `inner_text()` в `assert`.** Вони читають один раз. Вони потрібні для розгалуження логіки, а не для перевірки стану.
- **Глобальне роздування таймауту.** Типові 30 секунд перетворюють кожне справжнє падіння на 30 секунд очікування.
- **Текстове твердження для контейнера.** Текст рядка містить і його кнопки. Цільтеся в елемент, у якому лежить текст.
- **М'які твердження на залежних кроках.** Використовуйте їх для незалежних перевірок на одному екрані.
- **Жодного твердження після дії.** Тест, який лише клікає, доводить тільки те, що клік не кинув виняток.

## Підсумок

- `expect` повторює перевірку, доки умова не виконається; звичайний `assert` перевіряє один раз і змагається зі сторінкою.
- Віддавайте перевагу твердженням про стан (`to_be_checked`, `to_have_count`, `to_have_url`) над розбором тексту.
- Заперечні твердження чекають, поки умова перестане виконуватися.
- `to_have_text` порівнює весь текст елемента та його нащадків.
- `expect.soft` збирає падіння й повідомляє про них разом наприкінці тесту.
