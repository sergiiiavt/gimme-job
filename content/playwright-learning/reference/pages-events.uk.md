# Навігація, фрейми, вкладки та файли

Page — вкладка або окреме вікно. Frame — документ усередині сторінки. Перш ніж розбирати селектор, визначте, у якому документі шукати. Успішний виклик навігації ще не показує, чи завантажилися потрібні користувачу дані.

## Навігація й готовність

`goto()` відкриває URL, `wait_for_url()` чекає переходу, а locator assertion перевіряє результат рендерингу. `load` і `domcontentloaded` позначають етапи браузерного циклу. Застосунок може продовжити запити після них. Тривалі з’єднання також заважають визначати готовність за тишею в мережі. Перевіряйте елемент чи значення, що означає успіх для користувача.

## Фрейми й shadow DOM

Локатор головної сторінки не шукає всередині окремого документа iframe. Увійдіть у нього через `page.frame_locator('iframe[title="Receipt"]')`. FrameLocator вимагає однозначного збігу фрейма. Звичайні локатори Playwright проходять крізь відкритий shadow root. XPath крізь нього не проходить, а закритий shadow root недоступний звичайним локаторам.

## Вкладка, скачування й вибір файла

Реєструйте очікування до дії, яка створює подію. Інакше браузер може повідомити про неї ще до наступного рядка.

```py
receipt = page.frame_locator('iframe[title="Receipt"]')
with page.expect_download() as pending:
    receipt.get_by_role("link", name="Download").click()
download = pending.value
target = tmp_path / download.suggested_filename
download.save_as(target)
assert target.read_text(encoding="utf-8") == "paid"
```

Це `test_frame_locator_and_download`. Зберігайте файли до закриття контексту. `page.expect_popup()` ловить вікно від конкретного opener. `context.expect_page()` бачить нову сторінку в будь-якому місці того ж контексту. Для upload використовуйте `set_input_files()` для доступного input або `expect_file_chooser()`, коли дія відкриває вибір файла.

## Діалоги й події

Без слухача Playwright автоматично відхиляє JavaScript-діалоги. Зареєстрований слухач має підтвердити або закрити діалог, інакше дія може зависнути. Для діагностики підписуйтеся на `console`, `pageerror` чи `requestfailed`. HTTP 404 або 500 усе одно є відповідями. `requestfailed` повідомляє про збій транспорту. [Мережа й підміна відповідей](/learn/automation?topic=playwright-ref-network-mocking&track=playwright-reference&lang=uk)
