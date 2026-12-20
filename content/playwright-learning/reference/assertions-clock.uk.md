# Твердження, таймаути й керування часом

Вибирайте твердження за станом, який спостерігає користувач. Таймаут кліку обмежує дію. Твердження про її наслідок має власне вікно повторів і може впасти після успішного кліку.

## Одноразове читання і твердження з повторами

Playground: [Читання значень](/playgrounds/playwright?topic=reads&lang=uk) · [Читання і повторні перевірки](/playgrounds/playwright?topic=waiting&lang=uk).

`assert locator.inner_text() == "Paid"` один раз читає доступний елемент і один раз порівнює результат. `expect(locator).to_have_text("Paid")` перечитує актуальний елемент, доки стан не збіжиться або таймаут не сплине. `is_visible()` теж перевіряє негайно. Для майбутнього стану потрібні повтори. Негайна перевірка доречна, коли код має розгалузитися залежно від стану в цей момент.

## Перевірки колекцій і станів

Playground: [Твердження](/playgrounds/playwright?topic=expect&lang=uk) · [Перевірки списків](/playgrounds/playwright?topic=list-assertions&lang=uk).

`to_have_count(n)` повторює перевірку кількості збігів. `to_have_text([...])` перевіряє весь впорядкований список; `to_contain_text([...])` — його впорядковану підмножину. `to_be_visible()`, `to_be_attached()`, `to_be_enabled()` і `to_have_value()` перевіряють різні умови. Повні приклади є в розділі [Web-first твердження](/learn/automation?topic=playwright-assertions&track=playwright&section=assertions-you-will-use-most&lang=uk).

## Який саме таймаут сплив

Збережіть точний стек і журнал дії. `locator.click: Timeout …` належить виклику дії. Matcher повідомляє очікуване та отримане значення. Навігація має свої параметри очікування й життєвий цикл. Playwright Test для Node також обмежує час виконання тесту з його fixtures і hooks, а таймаут тверджень налаштовується окремо. Зовнішній дедлайн тесту може перервати внутрішнє очікування. Python-плагін pytest має власні fixtures. [Таймаути Playwright Test](https://playwright.dev/docs/test-timeouts)

## Як прокрутити час усередині сторінки

```py
page.clock.install()
page.set_content("<output>Pending</output><script>setTimeout(() => document.querySelector('output').textContent = 'Paid', 60000)</script>")
expect(page.locator("output")).to_have_text("Pending")
page.clock.fast_forward(60_000)
expect(page.locator("output")).to_have_text("Paid")
```

Це `test_retrying_assertion_and_clock` у лабораторії. Встановлюйте годинник до реєстрації таймерів застосунку. `set_fixed_time` фіксує значення Date, поки таймери продовжують працювати. `fast_forward` переводить час і викликає прострочений повторюваний таймер щонайбільше раз. Для послідовності всіх спрацювань використовуйте `run_for`. Годинник сторінки керує браузерними API часу. Відповідь мережі й час сервера мають власні джерела.

## Як розібрати очікування

Якщо твердження повторюється й ніяк не проходить, знайдіть відповідь, подію або інший сигнал, що змінює стан застосунку. Для дій із подіями підписуйтеся до запуску дії. Для переходу за таймером перевірте початковий і кінцевий стан із керованим часом.
