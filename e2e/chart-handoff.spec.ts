import { expect } from "@playwright/test";
import { beats, slideNo, test } from "./fixtures/data-templates.fixture";
import { expectMonotone, record } from "./fixtures/motion-recorder";

test("the chart stays visible after the slide fade and its end label appears before settle", async ({
  page,
  deck,
  motionClock,
}) => {
  // The first line trend opens the deck. The comparison has a preceding slide.
  const no = slideNo("line-trend-compare");
  await deck.goto(no - 1, beats.mekko.length - 1);
  await motionClock.pauseAt();
  const slide = page.locator(`[data-deck-slide="${no}"]`);
  const figure = slide.getByRole("figure", { includeHidden: true });
  const panel = await record(
    figure,
    (figure) => {
      if (
        !figure.closest("[data-deck-active]") ||
        document.documentElement.hasAttribute("data-deck-transition")
      )
        return -1;
      const panel = figure.firstElementChild;
      if (!panel?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return 0;
      return Number(getComputedStyle(panel).opacity);
    },
    motionClock.settle,
  );
  const label = await record(
    figure.getByText("Harbour", { exact: true }),
    (name) =>
      name.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
        ? Number(getComputedStyle(name.parentElement ?? name).opacity)
        : 0,
    motionClock.settle,
  );

  await deck.press("ArrowRight");
  await expect(slide).toHaveAttribute("data-deck-active");
  await expect(page.locator("html")).not.toHaveAttribute("data-deck-transition");
  const frames = (await panel.log()).filter((opacity) => opacity !== -1);
  expect(frames.every((opacity) => opacity > 0)).toBe(true);
  expectMonotone(frames, frames[0] ?? 0, 1);
  expectMonotone(await label.log(), 0, 1);
});
