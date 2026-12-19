import { expect } from "@playwright/test";
import { expectMonotone, record } from "./fixtures/deck.fixture";
import { test } from "./fixtures/motion.fixture";
import { position, slideNo } from "./fixtures/motion-gallery";

test("the value holds its final width throughout the count", async ({
  page,
  deck,
  motionClock,
}) => {
  const slide = slideNo("mt-stat-burst");
  await deck.goto(slide);
  const value = page
    .locator("[data-deck-active]")
    .getByRole("figure", { includeHidden: true })
    .getByRole("heading", { includeHidden: true });
  await motionClock.pauseAt();
  const widths = await record(value, (el) => el.getBoundingClientRect().width, motionClock.settle);
  const counts = await record(
    value,
    (el) => Number(el.textContent?.replaceAll(",", "")),
    motionClock.settle,
  );
  await deck.press("ArrowRight");
  await position(page, slide, 1);
  expectMonotone(await counts.log(), 0, 1248);
  await expect(value).toHaveText("1,248");
  const measured = await widths.log();
  expect(measured.at(-1)).toBeGreaterThan(0);
  expect(new Set(measured)).toEqual(new Set([measured.at(-1)]));
});
