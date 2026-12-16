import { expect, test as base } from "@playwright/test";
import type { Locator } from "@playwright/test";

const test = base.extend<{ orderStatus: Locator }>({
  orderStatus: async ({ page }, provide) => {
    await page.setContent(
      '<button onclick="document.querySelector(\'output\').textContent=\'paid\'">Load orders</button><output>pending</output>',
    );
    await provide(page.locator("output"));
  },
});

test("an order changes state", async ({ page, orderStatus }) => {
  await test.step("Load orders", async () => {
    await page.getByRole("button", { name: "Load orders" }).click();
    await expect(orderStatus).toHaveText("paid");
  });
});
