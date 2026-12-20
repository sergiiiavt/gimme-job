# Локатори, strictness і динамічний DOM

Локатор шукає елемент у поточному DOM щоразу, коли його використовує дія або locator assertion. Якщо компонент замінив кнопку між викликами, локатор зможе знайти новий вузол, доки діє той самий контракт пошуку.

## Який контракт вибрати

Playground: [Роль та ім’я](/playgrounds/playwright?topic=role&lang=uk) · [Опції ролей](/playgrounds/playwright?topic=role-options&lang=uk) · [Test ID](/playgrounds/playwright?topic=test-id&lang=uk).

Playground: [Мітка](/playgrounds/playwright?topic=label&lang=uk) · [Placeholder](/playgrounds/playwright?topic=placeholder&lang=uk) · [Текст](/playgrounds/playwright?topic=text&lang=uk) · [Alt text](/playgrounds/playwright?topic=alt-text&lang=uk) · [Title](/playgrounds/playwright?topic=title&lang=uk) · [CSS / XPath](/playgrounds/playwright?topic=css-xpath&lang=uk).

`get_by_role("button", name="Pay")` шукає за доступною роллю та ім’ям. Ім’я може походити з підпису або ARIA. Якщо видимий текст і доступне ім’я різняться, подивіться accessibility tree. `get_by_label` підходить для поля форми. `get_by_test_id` — явний контракт команди, коли текст залежить від мови або стабільної семантики немає. CSS допомагає звернутися до технічної ознаки. Довгий ланцюжок селекторів за глибиною контейнерів додає витрат на підтримку.

## Strict mode violation

Playground: [Strict mode](/playgrounds/playwright?topic=strictness&lang=uk) · [first / last / nth](/playgrounds/playwright?topic=nth&lang=uk).

`count()` може повернути два збіги. `click()` на цьому локаторі впаде, бо має дві цілі. Спочатку звузьте пошук до потрібного запису.

```py
order = page.get_by_role("listitem").filter(has_text="Order 42")
open_order = order.get_by_role("button", name="Open")
open_order.click()
expect(order.get_by_role("button", name="Opened")).to_be_visible()
```

`test_scoped_locator_survives_a_rerender` у Python-лабораторії спочатку фіксує помилку з двома збігами, далі замінює вузол і клікає по новій кнопці в правильному записі. `nth()` доречний, коли вимога справді стосується позиції. Після сортування чи вставки той самий індекс може вказувати на інший запис.

## Межі пошуку та колекції

Playground: [Динамічний DOM](/playgrounds/playwright?topic=locator-lifecycle&lang=uk) · [Ланцюжки](/playgrounds/playwright?topic=chaining&lang=uk) · [Фільтри](/playgrounds/playwright?topic=filter&lang=uk) · [Рядки таблиці](/playgrounds/playwright?topic=rows&lang=uk) · [and / or](/playgrounds/playwright?topic=combinations&lang=uk).

`outer.filter(has=inner)` обчислює внутрішній локатор відносно кожного зовнішнього кандидата. Обидва мають належати до одного фрейма. Для iframe використовуйте [FrameLocator](/learn/automation?topic=playwright-ref-pages-events&track=playwright-reference&section=frames-and-shadow-dom&lang=uk). `locator.all()` повертає набір локаторів, доступних на момент виклику, без очікування завершення завантаження списку. Перед обходом перевірте стан, який означає готовність, або застосуйте твердження з повторами для списку.

## Дії та стани

Playground: [Клік та дії](/playgrounds/playwright?topic=actions&lang=uk) · [Поля форм](/playgrounds/playwright?topic=form-controls&lang=uk) · [Приховані елементи](/playgrounds/playwright?topic=hidden&lang=uk) · [Стани елементів](/playgrounds/playwright?topic=visibility&lang=uk) · [Запис actionability](/playgrounds/playwright?topic=actionability&lang=uk).

`fill()` замінює текст; `press_sequentially()` вводить символи. `check()` та `uncheck()` встановлюють стан прапорця, а `select_option()` вибирає нативні опції. Локатор може знаходити присутній у DOM, прихований або вимкнений елемент; збіг, видимість, enabled/editable і отримання подій вказівника — різні умови. Локатори за роллю за замовчуванням виключають приховані елементи, а CSS може їх знаходити. Перевірки для кожної дії описано в [матриці actionability](/learn/automation?topic=playwright-actionability&track=playwright&section=action-matrix&lang=uk).

## Як розібрати збіги

У журналі чи Inspector перевірте селектор і знайдені вузли. За нульових збігів перевіряйте сторінку, фрейм, роль та доступне ім’я. За кількох збігів шукайте ознаку, що ідентифікує потрібний запис. Коли ціль одна, причину падіння під час дії допоможуть знайти [перевірки actionability](/learn/automation?topic=playwright-actionability&track=playwright&lang=uk).
