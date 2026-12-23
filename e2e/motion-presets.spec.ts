import { expect } from "@playwright/test";

import { templateTest, test } from "./fixtures/motion.fixture";
import { position, settled, slideNo } from "./fixtures/motion-gallery";

const [first, wipe] = [slideNo("fade"), slideNo("wipe")];

test("Each preset starts hidden and settles into its natural pose.", async ({ page }) => {
  for (let no = first; no <= wipe; no++) {
    await page.goto(`/#/${no}`);
    await position(page, no);
    const step = page.locator("[data-deck-active] [data-step-state]");
    if (no === wipe) await expect(step).toHaveCSS("clip-path", "inset(0px 100% 0px 0px)");
    else await expect(step).toHaveCSS("opacity", "0");
    await page.keyboard.press("ArrowRight");
    await position(page, no, 1);
    await settled(page, no, 1);
    await expect(step).toHaveCSS("opacity", "1");
    await expect(step).toHaveCSS("transform", "none");
    await expect(step).toHaveCSS("filter", "none");
    await expect(step).toHaveCSS("clip-path", no === wipe ? "inset(0px)" : "none");
    await expect(step).toHaveCSS("visibility", "visible");
  }
});

test("Rise finishes its fade well before its movement and exits faster at until", async ({
  page,
}) => {
  const no = slideNo("rise");
  await page.goto(`/#/${no}?clicks=1`);
  await position(page, no, 1);
  const step = page.locator("[data-deck-active] [data-step-state]");
  const [fade = 0, move = 0] = await step.evaluate((el) =>
    getComputedStyle(el).transitionDuration.split(",").map(parseFloat),
  );
  expect(fade).toBeGreaterThan(0);
  expect(move).toBeGreaterThan(2 * fade);
  expect(move).toBeLessThanOrEqual(0.7);
  await page.keyboard.press("ArrowRight");
  await position(page, no, 2);
  await settled(page, no, 2);
  await expect(step).toHaveCSS("visibility", "hidden");
  expect(
    await step.evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration)),
  ).toBeLessThan(move);
});

test("Classic restores the original step timings and curves", async ({ page }) => {
  const no = slideNo("rise");
  await page.goto(`/#/${no}`);
  await position(page, no);
  await page.evaluate(() => {
    document.documentElement.dataset.deckMotionStyle = "classic";
  });
  const step = page.locator("[data-deck-active] [data-step-state]");
  await expect(step).toHaveCSS("transition-delay", "0s, 0s, 0s, 0s, 0.3s");
  await expect(step).toHaveCSS("transition-timing-function", "cubic-bezier(0.7, 0, 0.84, 0)");
  await page.keyboard.press("ArrowRight");
  await position(page, no, 1);
  await expect(step).toHaveCSS("transition-duration", "0.3s");
  await expect(step).toHaveCSS("transition-timing-function", "cubic-bezier(0.16, 1, 0.3, 1)");
});

const custom = templateTest(['<Step at={1} enter="hinge">Hinge</Step>'], {
  "styles/index.css":
    '[data-step-state="before"][data-step-enter="hinge"] { transform: rotate(90deg) }',
});
custom("A deck can define a step pose entirely in CSS", async ({ page }) => {
  await page.goto("/#/1");
  const step = page.getByText("Hinge", { exact: true });
  await expect(step).toHaveCSS("transform", "matrix(0, 1, -1, 0, 0, 0)");
  await page.keyboard.press("ArrowRight");
  await expect(step).toHaveCSS("transform", "none");
});
