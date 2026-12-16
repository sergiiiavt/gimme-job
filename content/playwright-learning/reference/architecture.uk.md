# Браузер, контекст, сторінка й драйвер

Один процес браузера може містити багато ізольованих BrowserContext. Контекст володіє сторінками Page, а сторінка містить дерево Frame. Процес браузера зазвичай ділять між тестами. Контекст визначає межу тестового стану, а сторінка й фрейм — область пошуку та дій.

## Життєвий цикл об’єктів

Дві сторінки одного контексту мають спільні cookies. Другий контекст має власні cookies і сховища origin. Закриття контексту закриває його сторінки й завершує запис артефактів, як-от відео чи HAR. Для явно створених контекстів потрібен `finally` або teardown fixture.

```py
context = browser.new_context()
try:
    page = context.new_page()
    page.goto(app_url)
    expect(page.get_by_role("button", name="Load orders")).to_be_visible()
finally:
    context.close()
```

Приклад виконується як `test_browser_context_lifecycle` у Python-лабораторії. Команди встановлення є в розділі [Python і pytest](/learn/automation?topic=playwright-ref-python-pytest&track=playwright-reference&lang=uk).

## Що відбувається після виклику

Python-клієнт запускає комплектний процес драйвера й спілкується з ним через pipe. Драйвер тримає з’єднання з браузером. Бібліотека Node може створити драйвер у своєму процесі. Locator описує пошук, який обчислюється в момент дії. Вбудований у сторінку скрипт перевіряє геометрію й ціль події, а браузерний адаптер надсилає ввід. [Python-транспорт у 1.66.0](https://github.com/microsoft/playwright-python/blob/v1.66.0/playwright/_impl/transport.py) · [Точка входу драйвера](https://github.com/microsoft/playwright/blob/v1.66.0/packages/playwright-core/src/cli/driver.ts)

## Як вибрати підключення

`launch()` доречний, коли ваш процес володіє браузером. `connect()` підключає клієнт до Playwright-сервера з відповідною major/minor-версією. `connect_over_cdp()` під’єднується до Chromium через CDP і підтримує менше можливостей. Його початковий контекст відповідає стану вже запущеного браузера. Для свіжих ізольованих тестів запускайте сумісний браузер і створюйте окремі контексти. [API BrowserType](https://playwright.dev/python/docs/api/class-browsertype)

## Витік стану між вкладками

Якщо дві вкладки несподівано бачать той самий логін, перевірте, який контекст їх створив. `context.new_page()` використовує поточний контекст. Fixture зі сторінкою на всю сесію може переносити навігацію, обробники й стан між тестами. Межа контексту тут допомагає більше, ніж повтор запуску. [Контексти й авторизація](/learn/automation?topic=playwright-ref-contexts-auth&track=playwright-reference&lang=uk)
