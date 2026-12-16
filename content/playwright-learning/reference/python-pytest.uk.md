# Python і fixtures pytest

Пакет `playwright` надає sync і async API. Плагін `pytest-playwright` додає тестові fixtures і CLI-параметри. Версії зафіксовані в [лабораторії Python](https://github.com/sergiiiavt/gimme-job/tree/main/examples/playwright-lab).

## Як відтворити приклади

З кореня репозиторію:

```sh
uv sync --project examples/playwright-lab --frozen
uv run --project examples/playwright-lab playwright install chromium --only-shell
uv run --project examples/playwright-lab pytest examples/playwright-lab/test_reference.py -q
```

Браузери встановлюються окремо. Для завантаження використовуйте ту саму версію Playwright, що й для запуску.

## Scope і прибирання

Стандартний browser має scope session, а context і page мають scope function. Спільні підготовчі дії можна винести у fixture поверх `page`. Контексти плагіна налаштовують через `browser_context_args`. Явно створений контекст має власний життєвий цикл і може не успадкувати всі CLI-параметри плагіна. Для нього явно визначають закриття й артефакти.

```py
@pytest.fixture
def orders(page, app_url):
    page.goto(app_url)
    return page


def test_pytest_fixture_and_state(orders):
    orders.get_by_role("button", name="Load orders").click()
    expect(orders.locator("output")).to_have_text("paid")
```

## Sync, async і звіти

У лабораторії синхронні fixtures. Async runner потребує async API і відповідних fixtures. Sync API не виконується всередині активного event loop. Для паралельного pytest зазвичай використовують pytest-xdist, для звітів — JUnit або плагіни pytest. Для трас увімкніть `--tracing retain-on-failure` і збережіть вихідну теку після падіння. Проєкти й fixtures Node описані в [Playwright Test](/learn/automation?topic=playwright-ref-node-runner&track=playwright-reference&lang=uk).
