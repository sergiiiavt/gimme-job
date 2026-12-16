# Playwright Test у Node і TypeScript

`@playwright/test` — runner для Node. BrowserContext і Page мають ту саму семантику, що й у Python. Projects, worker fixtures, API звітів і test-level snapshots є можливостями Node-runner.

## Проєкти й конфігурація

Проєкт називає варіант виконання, як-от Chromium desktop, WebKit mobile або авторизована регресія. `use` налаштовує вбудовані fixtures, включно з base URL, браузером, storage state і трасуванням. Project dependencies показують підготовку, наприклад логін потрібним акаунтом. Матрицю браузерів обирайте за ризиками й реальною сумісністю.

## Життєвий цикл fixtures та звітів

У `test.extend` підготовка йде до `await use(value)`, прибирання — після. Змінний стан браузера тримайте в test scope. Дорогі fixtures worker мають уміти стартувати знову після падіння попереднього процесу. `test.step` показує бізнес-кроки в трасі. HTML-звіт потрібен для розбору, JUnit — для CI, blob — для об’єднання звітів shards. `test.info()` дає дані спроби й окремі вихідні шляхи тесту.

## Fixture, який можна запустити

```ts
const test = base.extend<{ orderStatus: Locator }>({
  orderStatus: async ({ page }, provide) => {
    await page.setContent('<button onclick="document.querySelector(\'output\').textContent=\'paid\'">Load orders</button><output>pending</output>');
    await provide(page.locator("output"));
  },
});
```

У відповідному тесті є `test.step` і `expect(orderStatus).toHaveText("paid")`. Запуск із `examples/playwright-lab` через `npm test` після встановлення залежностей і Chromium.

## Відповідники Python і Node

| Задача | Python | Node Playwright Test |
| --- | --- | --- |
| Runner | pytest + pytest-playwright | @playwright/test |
| Розширення fixtures | pytest fixtures | test.extend |
| Твердження з повторами | expect(locator).to_have_text | await expect(locator).toHaveText |
| Матриця браузерів | повторити --browser | projects |
| Розподіл | pytest-xdist і задачі CI | workers і --shard |

Дивіться [офіційне налаштування Node](https://playwright.dev/docs/test-configuration) та [CI й повтори](/learn/automation?topic=playwright-ref-ci-reliability&track=playwright-reference&lang=uk). Запис actionability у GimmeJob зроблено в Node Playwright core. Приклади Python запускаються через pytest.
