import { expect } from "@playwright/test";
import {
  beats,
  expectFinalBeat,
  pressTo,
  slideNo,
  templateScenarios,
  test,
} from "./fixtures/data-templates.fixture";
import { settled } from "./fixtures/deck-driver";
import { paintAt } from "./fixtures/paint";

// Mekko closes the demo deck, so it has no next slide to return from.
for (const name of ["heat-grid", "progress-goal", "market-size", "mekko"] as const) {
  for (const [title, run] of templateScenarios(name)) {
    test(`${name} ${title}`, async ({ page }) => run(page));
  }
}

test("Print shows the final beat of every data template", async ({ page }) => {
  await page.goto("/#/print");
  await settled(page);
  for (const name of Object.keys(beats) as (keyof typeof beats)[]) {
    const pages = page.locator(`[data-deck-slide="${slideNo(name)}"]`);
    await expect(pages).toHaveCount(beats[name].length);
    await expectFinalBeat(pages.last(), name);
  }
});

test("Heat-grid paints a ring on the focus cell on its final click", async ({ page, deck }) => {
  const no = slideNo("heat-grid");
  await deck.goto(no);
  const slide = page.locator("[data-deck-active]");
  const cell = slide.getByRole("cell").filter({ has: page.getByRole("img", { name: "248" }) });
  await expect(cell).toBeVisible();
  const box = await cell.boundingBox();
  if (!box) throw new Error("Missing heat-grid focus cell bounds");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  // A table cell's fractional edges can round to either side of a screenshot pixel.
  const edges = [-1, 0, 1].flatMap((offset) => [
    { x, y: Math.floor(box.y) + offset },
    { x, y: Math.floor(box.y + box.height) + offset },
    { x: Math.floor(box.x) + offset, y },
    { x: Math.floor(box.x + box.width) + offset, y },
  ]);
  const before = await paintAt(page, edges);
  await pressTo(page, "ArrowRight", no, 1);
  await expectFinalBeat(slide, "heat-grid");
  expect(await paintAt(page, edges)).not.toEqual(before);
});
