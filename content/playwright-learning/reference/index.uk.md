# Покажчик за API та симптомами

Матеріали можна відкривати за API, механізмом або симптомом. Теми посилаються на повні приклади, документацію бібліотеки й відповідний запис прогону. Приклади Python запускаються через pytest. Для Node Playwright Test є окремий розділ про runner.

## За механізмом

[Навчальний курс](/learn/automation?topic=playwright-getting-started&track=playwright&lang=uk) · [Інтерактивний Playground](/playgrounds/playwright?topic=role&lang=uk)

- [Життєвий цикл об’єктів](/learn/automation?topic=playwright-ref-architecture&track=playwright-reference&lang=uk) — Браузер, контекст, сторінка, драйвер
- [Локатори](/learn/automation?topic=playwright-ref-locators&track=playwright-reference&lang=uk) — Роль, доступне ім’я, test id
- [Actionability](/learn/automation?topic=playwright-actionability&track=playwright&lang=uk) — Готовність до кліку, force, hit target
- [Твердження й час](/learn/automation?topic=playwright-ref-assertions-clock&track=playwright-reference&lang=uk) — Твердження, таймаути й годинник
- [Сторінки й події](/learn/automation?topic=playwright-ref-pages-events&track=playwright-reference&lang=uk) — Навігація, iframe, вкладки й файли
- [Контексти й авторизація](/learn/automation?topic=playwright-ref-contexts-auth&track=playwright-reference&lang=uk) — Cookies, акаунти й storage state
- [Мережа](/learn/automation?topic=playwright-ref-network-mocking&track=playwright-reference&lang=uk) — Перехоплення, моки, HAR, WebSocket
- [HTTP API](/learn/automation?topic=playwright-ref-api-testing&track=playwright-reference&lang=uk) — Прямі HTTP-запити й cookies
- [Python і pytest](/learn/automation?topic=playwright-ref-python-pytest&track=playwright-reference&lang=uk) — Fixtures pytest і налаштування
- [Node Playwright Test](/learn/automation?topic=playwright-ref-node-runner&track=playwright-reference&lang=uk) — Проєкти, fixtures і звіти Node
- [Діагностика](/learn/automation?topic=playwright-ref-debugging-traces&track=playwright-reference&lang=uk) — Trace, Inspector, UI Mode та Codegen
- [Браузери й візуальні перевірки](/learn/automation?topic=playwright-ref-browsers-visual-accessibility&track=playwright-reference&lang=uk) — Рушії, емуляція, візуальні перевірки й a11y
- [CI й стабільність](/learn/automation?topic=playwright-ref-ci-reliability&track=playwright-reference&lang=uk) — Workers, retry, sharding, CI
- [Архітектура фреймворку](/learn/automation?topic=playwright-ref-framework-design&track=playwright-reference&lang=uk) — Page object, стан і межі тесту
- [Спеціалізовані API](/learn/automation?topic=playwright-ref-advanced-runtime&track=playwright-reference&lang=uk) — CDP, remote connection, платформні API

## За симптомом

- `strict mode violation` → [Кілька збігів](/learn/automation?topic=playwright-ref-locators&track=playwright-reference&section=strict-mode-violation&lang=uk).
- `intercepts pointer events` → [Ціль події](/learn/automation?topic=playwright-actionability&track=playwright&section=pointer-events&lang=uk) або [відкрити запис](/playgrounds/playwright?scene=overlay&action=click&lang=uk).
- Твердження бачить старе значення → [Читання й повтори](/learn/automation?topic=playwright-ref-assertions-clock&track=playwright-reference&lang=uk).
- Тест пропускає вкладку чи файл → [Підписка до виконання дії](/learn/automation?topic=playwright-ref-pages-events&track=playwright-reference&section=popup-download-and-file-chooser&lang=uk).
- Тест падає лише паралельно → [Ізоляція worker і даних](/learn/automation?topic=playwright-ref-ci-reliability&track=playwright-reference&lang=uk).

## Повний API та спеціальні теми

Повний список методів і параметрів є в [API Python](https://playwright.dev/python/docs/api/class-playwright) і [API Node](https://playwright.dev/docs/api/class-playwright). Версійні зміни дивіться в [release notes](https://playwright.dev/docs/release-notes). Окремі офіційні матеріали покривають [component testing](https://playwright.dev/docs/test-components), [розширення Chrome](https://playwright.dev/docs/chrome-extensions), [Electron](https://playwright.dev/docs/api/class-electron), [Android](https://playwright.dev/docs/api/class-android), [WebView2](https://playwright.dev/docs/webview2), [agents](https://playwright.dev/docs/test-agents) і [CLI](https://playwright.dev/docs/test-cli).
