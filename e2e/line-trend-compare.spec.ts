/**
 * The line-trend comparison slide in a real browser: arrival, the one press that shows the gap
 * and swaps the heading, Back, and the ways a viewer reaches click 1 without pressing.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { pressTo, slideNo, test } from "./fixtures/data-templates.fixture";
import { deckDriver, settled } from "./fixtures/deck-driver";

const title = "Harbour peaked in spring as River kept growing.";
const takeaway = "Harbour led River by 7,000 boardings in June.";
const gap = "7k gap";
const comparisonName = "Jun, Harbour 42k and River 35k: 7k gap";
const no = slideNo("line-trend-compare");
const active = (page: Page) => page.locator("[data-deck-active]");

/** Whether exactly one element with this text is painted (opacity and visibility count). */
async function expectShown(scope: Locator, text: string, shown: boolean) {
  const target = scope.getByText(text, { exact: true });
  await expect
    .poll(
      () =>
        target.evaluateAll(
          (elements) =>
            elements.filter((el) =>
              el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
            ).length,
        ),
      { message: `"${text}" is ${shown ? "shown" : "hidden"}` },
    )
    .toBe(shown ? 1 : 0);
}

async function expectArrival(slide: Locator) {
  await expect(slide.getByRole("figure", { name: title })).toBeVisible();
  for (const text of ["Harbour", "River", title]) await expectShown(slide, text, true);
  await expectShown(slide, gap, false);
  await expectShown(slide, takeaway, false);
}

async function expectEmphasis(slide: Locator) {
  await expect(slide.getByRole("figure", { name: takeaway })).toBeVisible();
  await expect(slide.getByRole("img", { name: comparisonName })).toBeVisible();
  for (const text of [gap, "42k", "35k", takeaway]) await expectShown(slide, text, true);
  await expectShown(slide, title, false);
}

declare global {
  interface Window {
    comparisonOpacities?: string[];
  }
}

/** Records every opacity the comparison takes from page load, to show it never animates in. */
async function recordComparison(page: Page) {
  await page.addInitScript((name) => {
    const seen: string[] = [];
    window.comparisonOpacities = seen;
    const read = () => {
      const group = document.querySelector(`[data-deck-active] [aria-label="${name}"]`);
      if (group) seen.push(getComputedStyle(group).opacity);
    };
    new MutationObserver(read).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
    });
  }, comparisonName);
}

async function expectNoReplay(page: Page) {
  const opacities = await page.evaluate(() => window.comparisonOpacities ?? []);
  expect(opacities.length, "the comparison was observed").toBeGreaterThan(0);
  expect(opacities.filter((opacity) => opacity !== "0" && opacity !== "1")).toEqual([]);
  expect(opacities.at(-1)).toBe("1");
}

test("arrival shows both lines and the title, one press shows the gap and the takeaway, Back restores the arrival", async ({
  page,
}) => {
  await deckDriver(page).goto(no);
  await expectArrival(active(page));
  await pressTo(page, "ArrowRight", no, 1);
  await expectEmphasis(active(page));
  await pressTo(page, "ArrowLeft", no, 0);
  await expectArrival(active(page));
});

test("jumping straight to click 1 by URL shows the end state without replaying it", async ({
  page,
}) => {
  await recordComparison(page);
  await deckDriver(page).goto(no, 1);
  await expectEmphasis(active(page));
  await expectNoReplay(page);
});

test("reloading on click 1 shows the end state without replaying it", async ({ page }) => {
  await deckDriver(page).goto(no, 1);
  await expectEmphasis(active(page));
  await recordComparison(page);
  await page.reload();
  await expect(page).toHaveURL((url) => url.hash === `#/${no}?clicks=1`);
  await settled(page);
  await expectEmphasis(active(page));
  await expectNoReplay(page);
});

const harbourRow = (slide: Locator) => slide.getByRole("img", { name: "Harbour: 10k to 42k" });

/** How far Harbour's line has been drawn, from 0 to 1. */
function harbourWipe(slide: Locator) {
  return harbourRow(slide).evaluate((row) =>
    Number(
      getComputedStyle(row.firstElementChild ?? row)
        .getPropertyValue("--line-wipe")
        .trim(),
    ),
  );
}

/** The comparison's opacity, from 0 before the emphasis to 1 once it has faded in. */
function comparisonOpacity(slide: Locator) {
  return slide
    .getByRole("img", { name: comparisonName, includeHidden: true })
    .evaluate((group) => Number(getComputedStyle(group).opacity));
}

test("Next pressed during the entrance lands on the emphasis pose", async ({
  page,
  motionClock,
}) => {
  // Arrive from the slide before, so the entrance starts at a press the paused clock controls.
  await deckDriver(page).goto(no);
  await page.keyboard.press("ArrowLeft");
  await expect(active(page)).toHaveAttribute("data-deck-slide", String(no - 1));
  await settled(page);
  await motionClock.pauseAt();
  await page.keyboard.press("ArrowRight");
  const slide = active(page);
  await expect(slide).toHaveAttribute("data-deck-slide", String(no));
  const harbour = harbourRow(slide);
  // The entrance plays once the slide transition has finished.
  await expect(page.locator("html")).not.toHaveAttribute("data-deck-transition");
  // The frame enters for 0.3 s, then the lines wipe for 0.6 s: 0.35 s is early in the wipe.
  await motionClock.step(350);
  const wipe = await harbourWipe(slide);
  expect(wipe).toBeGreaterThan(0);
  expect(wipe).toBeLessThan(1);
  expect(await comparisonOpacity(slide)).toBe(0);
  await page.keyboard.press("ArrowRight");
  await expect(harbour).toHaveAttribute("aria-current", "true");
  // The press completes the entrance; the emphasis then plays from the arrival pose.
  expect(await comparisonOpacity(slide)).toBe(0);
  await motionClock.step(150);
  const fading = await comparisonOpacity(slide);
  expect(fading).toBeGreaterThan(0);
  expect(fading).toBeLessThan(1);
  await motionClock.settle();
  await expect(page).toHaveURL((url) => url.hash === `#/${no}?clicks=1`);
  expect(await harbourWipe(slide)).toBe(1);
  expect(await comparisonOpacity(slide)).toBe(1);
  await expectEmphasis(slide);
});

test("Back pressed during the emphasis returns to the arrival pose", async ({
  page,
  motionClock,
}) => {
  await deckDriver(page).goto(no);
  const slide = active(page);
  const harbour = harbourRow(slide);
  await motionClock.pauseAt();
  await page.keyboard.press("ArrowRight");
  await expect(harbour).toHaveAttribute("aria-current", "true");
  // The comparison fades in over 0.3 s, so 0.15 s is partway through.
  await motionClock.step(150);
  const before = await comparisonOpacity(slide);
  expect(before).toBeGreaterThan(0);
  expect(before).toBeLessThan(1);
  await page.keyboard.press("ArrowLeft");
  await expect(harbour).not.toHaveAttribute("aria-current", "true");
  expect(await comparisonOpacity(slide)).toBe(before);
  await motionClock.settle();
  await expect(page).toHaveURL((url) => url.hash === `#/${no}`);
  expect(await comparisonOpacity(slide)).toBe(0);
  await expectArrival(slide);
});

test("the print view shows the gap and the takeaway on the slide's last page", async ({ page }) => {
  await page.goto("/#/print");
  await settled(page);
  const last = page.locator(`[data-deck-slide="${no}"]`).last();
  await expect(last.getByRole("figure", { name: takeaway })).toBeVisible();
  await expectShown(last, gap, true);
  await expectShown(last, takeaway, true);
});
