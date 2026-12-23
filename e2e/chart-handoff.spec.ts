import { expect } from "@playwright/test";
import { beats, slideNo, test } from "./fixtures/data-templates.fixture";
import { expectMonotone, record } from "./fixtures/motion-recorder";

test("the chart stays uncovered during the handoff and its end label arrives during the line wipe", async ({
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
        return null;
      const panel = figure.firstElementChild;
      if (!panel) throw new Error("Missing chart panel");
      const style = getComputedStyle(panel);
      return {
        clip: style.clipPath,
        opacity: panel.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
          ? Number(style.opacity)
          : 0,
      };
    },
    motionClock.settle,
  );
  const label = await record(
    figure.getByText("Harbour", { exact: true }),
    (name) => {
      const wipe = name
        .closest("figure")
        ?.querySelector('[aria-label="Harbour: 10k to 42k"]')?.firstElementChild;
      if (!wipe) throw new Error("Missing Harbour line");
      return {
        wipe: Number(getComputedStyle(wipe).getPropertyValue("--line-wipe")),
        opacity: name.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
          ? Number(getComputedStyle(name.parentElement ?? name).opacity)
          : 0,
      };
    },
    motionClock.settle,
  );

  await deck.press("ArrowRight");
  await expect(slide).toHaveAttribute("data-deck-active");
  const frames = (await panel.log()).filter((frame) => frame !== null);
  await expect(page.locator("html")).not.toHaveAttribute("data-deck-transition");
  const labels = await label.log();
  expect.soft(new Set(frames.map(({ clip }) => clip))).toEqual(new Set(["none"]));
  expect.soft(labels.some(({ wipe, opacity }) => wipe > 0 && wipe < 1 && opacity > 0)).toBe(true);
  const opacities = frames.map(({ opacity }) => opacity);
  expect(Math.min(...opacities)).toBeGreaterThan(0);
  expectMonotone(opacities, opacities[0] ?? 0, 1);
  expectMonotone(
    labels.map(({ opacity }) => opacity),
    0,
    1,
  );
});
