import { expect } from "@playwright/test";
import { slideNo, test } from "./fixtures/data-templates.fixture";
import { expectMonotone, record } from "./fixtures/motion-recorder";

for (const [template, title] of [
  ["line-trend", "Harbour peaked in spring as River kept growing."],
  ["column-growth", "The night ferry grew from nothing in four years."],
] as const) {
  test(`${template} clears each heading before showing the next, forward and Back`, async ({
    page,
    deck,
    motionClock,
  }) => {
    await deck.goto(slideNo(`${template}-compare`));
    await motionClock.pauseAt();
    const heading = page.locator("[data-deck-active]").getByText(title, { exact: true });
    for (const [key, start, end] of [
      ["ArrowRight", 1, 0],
      ["ArrowLeft", 0, 1],
    ] as const) {
      const recording = await record(
        heading,
        (heading) => {
          const takeaway = heading.nextElementSibling;
          if (!takeaway) throw new Error("Missing takeaway");
          return {
            title: Number(getComputedStyle(heading).opacity),
            takeaway: Number(getComputedStyle(takeaway).opacity),
          };
        },
        motionClock.settle,
      );
      await deck.press(key);
      const frames = await recording.log();
      expect(
        frames.filter(({ title, takeaway }) => title >= 0.05 && takeaway >= 0.05),
        key,
      ).toEqual([]);
      expectMonotone(
        frames.map((frame) => frame.title),
        start,
        end,
      );
      expectMonotone(
        frames.map((frame) => frame.takeaway),
        end,
        start,
      );
    }
  });
}
