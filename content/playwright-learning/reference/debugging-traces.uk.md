# Діагностика, Trace Viewer і Codegen

Починайте з першого несподіваного стану. Фінальний скриншот може показати помилку без пояснення переходу. Траса дає журнали дій, знімки, мережу та консоль у потрібному місці послідовності.

## Як прочитати невдалу дію

У [записі з оверлеєм](/playgrounds/playwright?scene=overlay&action=click&lang=uk) видно і знайдену кнопку, і оверлей, який перехоплює подію. Порівняйте знімки та звірте hit target у журналі дії. При падінні matcher зіставте очікуване й отримане значення, потім перевірте попередню дію в Console і Network.

## Як записати трасу

```py
context.tracing.start(screenshots=True, snapshots=True)
page = context.new_page()
page.goto(app_url)
page.get_by_role("button", name="Load orders").click()
expect(page.locator("output")).to_have_text("paid")
context.tracing.stop(path=path)
```

`test_trace_can_be_inspected` перевіряє архів лабораторії. Його можна відкрити через `playwright show-trace path/to/trace.zip` або у [Trace Viewer](https://trace.playwright.dev/). Трасування Node-runner записує метадані тесту й твердження поряд із браузерними діями. Запис контексту збирає інший набір доказів. Перед поширенням реального сеансу перевірте трасу на приватні дані.

## Inspector, UI Mode і Codegen

Inspector виконує живий прогін кроками та підсвічує збіги. Локально можна використати `PWDEBUG=1` або тимчасовий `page.pause()`. UI Mode дає інтерфейс запуску й watch у Node-runner. Codegen записує дії й пропонує локатори. Перед додаванням у suite звірте локатори з бізнес-семантикою, додайте твердження і явно задайте стан акаунта.
