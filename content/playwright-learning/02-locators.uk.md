# Локатори

Локатор — це опис того, як знайти елемент, а не сам елемент. Playwright виконує його заново щоразу, коли ви робите дію або перевірку. Це одне рішення прибирає помилки із застарілими елементами, якими відомі старіші інструменти, і саме тому від того, як ви пишете локатори, залежить стабільність набору тестів.

Розділ пояснює, що таке локатор, який локатор обрати, ролі та доступні імена, фільтрацію й ланцюжки, строгість, test id і роботу зі списками. Він спирається на розділ [Початок роботи](/learn/automation?topic=playwright-getting-started&track=playwright). [Технічна довідка: локатори](/learn/automation?topic=playwright-ref-locators&track=playwright-reference&lang=uk).

**Передумови:** [Початок роботи з Playwright для Python](/learn/automation?topic=playwright-getting-started&track=playwright).

## Локатор — це запит, який виконується на вимогу

Playground: [Динамічний DOM](/playgrounds/playwright?topic=locator-lifecycle&lang=uk).

`page.get_by_role("button", name="Add task")` у момент виклику нічого не шукає. Він повертає `Locator`, який пам'ятає запит. Коли ви викликаєте `.click()`, Playwright виконує запит, чекає, поки знайдеться рівно один готовий до дії елемент, і діє на нього. Якщо за мить сторінка перемалює кнопку, наступний виклик просто знайде нову.

```diagram
locator = page.get_by_role("button", name="Add task")   ← nothing happens yet
locator.click()   → resolve → wait until actionable → click
   (page re-renders the list)
locator.click()   → resolve again → finds the new button → click
```

Тому зберігати локатор у змінній і використовувати його після змін на сторінці цілком безпечно: ви зберігаєте запит, а не вузол DOM.

## Який локатор обрати

Playground: [Мітка](/playgrounds/playwright?topic=label&lang=uk) · [Placeholder](/playgrounds/playwright?topic=placeholder&lang=uk) · [Текст](/playgrounds/playwright?topic=text&lang=uk) · [Alt text](/playgrounds/playwright?topic=alt-text&lang=uk) · [Title](/playgrounds/playwright?topic=title&lang=uk) · [CSS / XPath](/playgrounds/playwright?topic=css-xpath&lang=uk).

Віддавайте перевагу локаторам, які описують те, що бачить користувач. Вони переживають рефакторинг розмітки, а їхнє падіння повідомляє щось справжнє, наприклад, що кнопка втратила доступне ім'я.

| Локатор | Шукає елементи за | Для чого |
| --- | --- | --- |
| `get_by_role(role, name=...)` | ARIA-роллю і доступним іменем | Кнопки, посилання, заголовки, чекбокси, діалоги: перший вибір |
| `get_by_label(text)` | Пов'язаним `<label>` або `aria-label` | Поля форм |
| `get_by_placeholder(text)` | Текстом placeholder | Поля без мітки (і заведіть баг про відсутню мітку) |
| `get_by_text(text)` | Текстом елемента, включно з прихованими збігами | Неінтерактивний вміст |
| `get_by_alt_text`, `get_by_title` | Атрибутами `alt` і `title` | Зображення, іконки з підказками |
| `get_by_test_id(id)` | `data-testid` | Елементи без стабільної ознаки, видимої користувачу |
| `locator("css or xpath")` | Структурою розмітки | Останній засіб; ламається разом із розміткою |

Перший тест розділу використовує три з них:

```python
def test_locate_by_role_label_and_text(page: Page):
    page.goto("/tasks")
    expect(page.get_by_role("heading", name="Tasks")).to_be_visible()
    page.get_by_label("New task").fill("Check locators")
    page.get_by_role("button", name="Add task").click()
    expect(page.get_by_text("Check locators")).to_be_visible()
```

## Ролі та доступні імена

Playground: [Роль та ім’я](/playgrounds/playwright?topic=role&lang=uk) · [Опції ролей](/playgrounds/playwright?topic=role-options&lang=uk) · [Приховані елементи](/playgrounds/playwright?topic=hidden&lang=uk).

`get_by_role` знаходить елементи за неявними й явними ролями ARIA та обчисленими доступними іменами. У `<button>` роль `button`, у `<h1>` — `heading`, у `<input type="checkbox">` — `checkbox`, а `<nav aria-label="Filter">` — це `navigation` з іменем "Filter". Доступне ім'я може походити з текстового вмісту, пов'язаної мітки, `aria-label` або `aria-labelledby`, залежно від елемента.

Порівняння імені типово не залежить від регістру і шукає підрядок. Кожен рядок TaskBoard має кнопку з іменем "Delete *назва*", тож `name="Delete"` знаходить усі три. `exact=True` вимагає збігу всього імені:

```python
def test_name_matching_is_substring_unless_exact(page: Page):
    page.goto("/tasks")
    expect(page.get_by_role("button", name="Delete")).to_have_count(3)
    expect(page.get_by_role("button", name="Delete", exact=True)).to_have_count(0)
    filters = page.get_by_role("navigation", name="Filter")
    expect(filters.get_by_role("button")).to_have_count(3)
    expect(filters.get_by_role("button", name="All")).to_have_attribute("aria-pressed", "true")
```

`get_by_role` також приймає параметри стану: `checked=True`, `pressed=True`, `expanded=True` або `level=2` для заголовків. Видимий елемент може цілком коректно не мати запитаної ролі; перевірте його семантику, ім'я, видимість і фрейм, перш ніж вважати це дефектом доступності.

## Фільтрація та ланцюжки

Playground: [Ланцюжки](/playgrounds/playwright?topic=chaining&lang=uk) · [Фільтри](/playgrounds/playwright?topic=filter&lang=uk) · [Рядки таблиці](/playgrounds/playwright?topic=rows&lang=uk) · [and / or](/playgrounds/playwright?topic=combinations&lang=uk).

На реальних сторінках структура повторюється: рядки, картки, елементи списку. Почніть із повторюваного елемента, а потім звужуйте.

- `filter(has_text=...)` залишає елементи, текст яких містить рядок або відповідає регулярному виразу.
- `filter(has=locator)` залишає елементи, що містять збіг іншого локатора.
- `has_not` і `has_not_text` — заперечні варіанти.
- Метод локатора, викликаний на локаторі, шукає всередині нього: `row.get_by_role("checkbox")`.

```python
def test_narrow_a_list_with_filter_and_chaining(page: Page):
    page.goto("/tasks")
    rows = page.get_by_test_id("task-item")
    expect(rows).to_have_count(3)
    review = rows.filter(has_text="Review pull request")
    review.get_by_role("checkbox").check()
    expect(review.get_by_role("checkbox")).to_be_checked()
    expect(rows.filter(has=page.get_by_role("checkbox", checked=True))).to_have_count(2)
```

Останній рядок читається як «рядки, що містять позначений чекбокс», і це саме те питання, яке ставить тест. До цього варто прагнути: локатор має формулювати намір.

`and_` і `or_` поєднують два локатори, що описують той самий елемент, наприклад кнопку, яка також повинна мати певний title.

## Строгість

Playground: [Strict mode](/playgrounds/playwright?topic=strictness&lang=uk).

Дії потрібна одна ціль. Якщо під час кліку, заповнення чи позначення локатор знаходить кілька елементів, Playwright не вгадує перший. Він кидає помилку strict mode violation і перелічує збіги:

```python
def test_ambiguous_locator_is_a_strict_mode_violation(page: Page):
    page.goto("/tasks")
    delete_buttons = page.get_by_role("button", name="Delete")
    expect(delete_buttons).to_have_count(3)
    with pytest.raises(Error, match="strict mode violation"):
        delete_buttons.click(timeout=1000)
    page.on("dialog", lambda dialog: dialog.accept())
    page.get_by_role("button", name="Delete Update test data").click()
    expect(delete_buttons).to_have_count(2)
```

Строгість захищає від тесту, який проходить, бо клікнув не той рядок. Вона діє для кожної операції, якій потрібен один елемент: для дій і для читання одного значення, як-от `inner_text()` чи `get_attribute()`. Твердження, створені для списків, як-от `to_have_count` або `to_have_text` зі списком рядків, навмисно приймають багато збігів.

`first`, `last` і `nth(i)` теж роблять локатор однозначним, але кодують позицію. Позиція змінюється разом із сортуванням, даними чи версткою, тож краще обрати фільтр, який називає потрібний елемент.

## Test id

Playground: [Test ID](/playgrounds/playwright?topic=test-id&lang=uk).

Коли в елемента немає ознаки, видимої користувачу, як у контейнера чи лічильника зі змінним текстом, test id — чесний вибір. Playwright типово читає `data-testid`:

| Елемент у TaskBoard | Локатор |
| --- | --- |
| Кожен рядок задачі | `get_by_test_id("task-item")` |
| Лічильник "2 tasks left" | `get_by_test_id("tasks-left")` |
| Повідомлення "Loading tasks…" | `get_by_test_id("loading")` |

Якщо ваш застосунок використовує інший атрибут, викличте `playwright.selectors.set_test_id_attribute("data-qa")` один раз, до створення контекстів. Test id — це домовленість між розробниками й тестувальниками: узгодьте їх, не використовуйте для стилів і не давайте одному id різні значення.

## Списки та фрейми

Playground: [first / last / nth](/playgrounds/playwright?topic=nth&lang=uk) · [Перевірки списків](/playgrounds/playwright?topic=list-assertions&lang=uk).

Щоб перевірити список цілком, робіть твердження щодо локатора, а не цикл. `expect(rows).to_have_count(3)` і `expect(rows).to_contain_text([...])` чекають, поки список устоїться. `rows.all()` повертає Python-список локаторів для елементів, які існують саме в цю мить, без очікування. Це зручно для обходу вже завантаженого списку і є джерелом нестабільності, якщо виконується до появи даних.

Вміст усередині `<iframe>` — це інший документ. До нього можна дістатися через `page.locator("iframe").content_frame` (або `page.frame_locator(...)`), а далі використовувати ті самі методи локаторів.

## Типові помилки

- **Копіювання CSS-селекторів із DevTools.** `div:nth-child(3) > span.btn` зламається з наступною зміною розмітки. Використовуйте ролі й мітки.
- **Обхід strict mode violation через `.first`.** Помилка каже, що локатор неоднозначний; зробіть його конкретним.
- **Несподіванки з підрядком.** `name="Delete"` збігається з "Delete Write test plan". Коли це важливо, використовуйте `exact=True` або повніше ім'я.
- **Обхід `all()` надто рано.** Він не чекає. Спершу перевірте кількість або робіть твердження щодо локатора.
- **Test id на всьому.** Вони потрібні елементам без ознаки, видимої користувачу. Кнопка вже має роль та ім'я.

## Підсумок

- Локатор — це лінивий запит, який заново виконується для кожної дії і кожного твердження.
- Спершу обирайте `get_by_role`, далі мітки й текст, потім test id; CSS і XPath — останній засіб.
- Ім'я порівнюється як підрядок без урахування регістру, якщо не передати `exact=True`.
- Звужуйте повторювані структури через `filter(has_text=...)`, `filter(has=...)` і ланцюжки.
- Дії строгі: кілька збігів дають помилку замість кліку по першому.
