/** A column-growth chart that compares two named periods and swaps in its takeaway on one press. */
import { expect, type Locator, type Page } from "@playwright/test";
import { pressTo, slideNo, test } from "./fixtures/data-templates.fixture";
import { deckDriver } from "./fixtures/deck-driver";

const no = slideNo("column-growth-compare");
const title = "The night ferry grew from nothing in four years.";
const takeaway = "The night ferry carried 18,000 more trips in 2025 than in 2021.";
const change = "+18k";

declare global {
  interface Window {
    calloutOpacities?: string[];
  }
}

const active = (page: Page) => page.locator("[data-deck-active]");

/** Whether a viewer can see the text, counting opacity, which Playwright's visibility ignores. */
async function expectShown(locator: Locator, shown: boolean) {
  await expect
    .poll(() =>
      locator.evaluateAll(
        (elements) =>
          elements.filter((element) =>
            element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
          ).length,
      ),
    )
    .toBe(shown ? 1 : 0);
}

async function expectArrival(slide: Locator) {
  await expectShown(slide.getByText(title, { exact: true }), true);
  await expectShown(slide.getByText(takeaway, { exact: true }), false);
  await expectShown(slide.getByText(change, { exact: true }), false);
  await expect(slide.getByRole("img", { name: "2025: 18k" })).not.toHaveAttribute(
    "aria-current",
    "true",
  );
}

async function expectComparison(slide: Locator) {
  await expectShown(slide.getByText(change, { exact: true }), true);
  await expectShown(slide.getByText("2021 to 2025", { exact: true }), true);
  await expectShown(slide.getByText(takeaway, { exact: true }), true);
  await expectShown(slide.getByText(title, { exact: true }), false);
  await expect(slide.getByRole("figure", { name: takeaway })).toBeVisible();
  await expect(slide.getByRole("img", { name: "2025: 18k" })).toHaveAttribute(
    "aria-current",
    "true",
  );
}

/** Records the callout's opacity on every frame from page load, to prove nothing replays. */
async function recordCallout(page: Page) {
  await page.addInitScript((change) => {
    const seen: string[] = [];
    window.calloutOpacities = seen;
    function sample() {
      const spans = document.querySelectorAll("[data-deck-active] figure p > span");
      const callout = Array.from(spans).find((span) => span.textContent === change);
      if (callout?.parentElement) seen.push(getComputedStyle(callout.parentElement).opacity);
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }, change);
}

test("arrives with every period and the title, and no comparison yet", async ({ page }) => {
  await deckDriver(page).goto(no);
  const slide = active(page);
  for (const label of ["2021", "2022", "2023", "2024", "2025"])
    await expect(slide.getByText(label, { exact: true })).toBeVisible();
  await expectArrival(slide);
});

test("one press shows the change between the named periods and the takeaway", async ({ page }) => {
  await deckDriver(page).goto(no);
  await pressTo(page, "ArrowRight", no, 1);
  await expectComparison(active(page));
});

test("Back from the comparison restores the arrival", async ({ page }) => {
  await deckDriver(page).goto(no, 1);
  await pressTo(page, "ArrowLeft", no, 0);
  await expectArrival(active(page));
});

test("a URL straight to click 1 shows the comparison without replaying it", async ({ page }) => {
  await recordCallout(page);
  await deckDriver(page).goto(no, 1);
  await expectComparison(active(page));
  expect(new Set(await page.evaluate(() => window.calloutOpacities))).toEqual(new Set(["1"]));
});

test("a reload on click 1 shows the comparison without replaying it", async ({ page }) => {
  await deckDriver(page).goto(no, 1);
  await recordCallout(page);
  await page.reload();
  await deckDriver(page).settled();
  await expectComparison(active(page));
  expect(new Set(await page.evaluate(() => window.calloutOpacities))).toEqual(new Set(["1"]));
});

test("Next pressed during the entrance lands on the comparison", async ({ page }) => {
  await page.goto(`/#/${no}`);
  await expect(active(page)).toHaveAttribute("data-deck-slide", String(no));
  await pressTo(page, "ArrowRight", no, 1);
  await expectComparison(active(page));
});
