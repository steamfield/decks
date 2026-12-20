import { expect } from "@playwright/test";
import { templateTest, test } from "./fixtures/motion.fixture";
import { slideNo } from "./fixtures/motion-gallery";

const steps = slideNo("steps");

test("The markdown Steps list reveals one top-level item on each click.", async ({ page }) => {
  await page.goto(`/#/${steps}`);
  await expect(page.getByRole("heading", { name: "Steps", exact: true })).toBeVisible();
  const list = page.getByRole("list");
  await expect(list).toHaveCount(1);
  await expect(list.locator(":scope > li")).toHaveCount(4);
  for (let click = 0; click <= 4; click++) {
    await expect(list.getByRole("listitem")).toHaveCount(click);
    if (click < 4) await page.keyboard.press("ArrowRight");
  }
});

const jsxTest = templateTest([
  `<h1>Single-line children</h1>
<Steps from={1}>
<li>One</li>
<li>Two</li>
<li>Three</li>
<li>Four</li>
</Steps>`,
  "<h1>Next slide</h1>",
]);

jsxTest(
  "Four single-line JSX Steps children reveal without an explicit clicks total",
  async ({ page }) => {
    await page.goto("/#/1");
    await expect(page.getByRole("heading", { name: "Single-line children" })).toBeVisible();
    const items = ["One", "Two", "Three", "Four"];
    for (let click = 0; click <= items.length; click++) {
      await expect(page.getByRole("listitem")).toHaveText(items.slice(0, click));
      if (click < items.length) await page.keyboard.press("ArrowRight");
    }
    await expect(page).toHaveURL(/#\/1\?clicks=4$/);
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("heading", { name: "Next slide", exact: true })).toBeVisible();
  },
);
