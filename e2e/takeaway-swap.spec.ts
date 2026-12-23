import { expect } from "@playwright/test";
import { slideNo, test } from "./fixtures/data-templates.fixture";
import { record } from "./fixtures/motion-recorder";

for (const [template, title] of [
  ["line-trend", "Harbour peaked in spring as River kept growing."],
  ["column-growth", "The night ferry grew from nothing in four years."],
] as const) {
  test(`${template} pushes one heading out with the other, forward and Back`, async ({
    page,
    deck,
    motionClock,
  }) => {
    await deck.goto(slideNo(`${template}-compare`));
    await motionClock.pauseAt();
    const heading = page.locator("[data-deck-active]").getByText(title, { exact: true });
    for (const [key, start, end] of [
      ["ArrowRight", "title", "takeaway"],
      ["ArrowLeft", "takeaway", "title"],
    ] as const) {
      const recording = await record(
        heading,
        (heading) => {
          // The title sits in the box it entered in, beside the takeaway.
          const takeaway = heading.parentElement?.nextElementSibling;
          const cell = takeaway?.parentElement?.getBoundingClientRect();
          if (!takeaway || !cell) throw new Error("Missing takeaway");
          // The share of the cell each line covers: a hidden line covers none of it.
          const [title, incoming] = [heading, takeaway].map((line) => {
            const { top, bottom } = line.getBoundingClientRect();
            const inside = Math.min(bottom, cell.bottom) - Math.max(top, cell.top);
            return Number(getComputedStyle(line).opacity) * Math.max(0, inside / cell.height);
          });
          return { title: title ?? 0, takeaway: incoming ?? 0 };
        },
        motionClock.settle,
      );
      await deck.press(key);
      const frames = await recording.log();
      expect(frames[0]?.[start], key).toBeCloseTo(1, 1);
      expect(frames.at(-1)?.[end], key).toBeCloseTo(1, 1);
      expect(
        frames.some((frame) => frame.title > 0.1 && frame.takeaway > 0.1),
        `${key} shows both lines mid-push`,
      ).toBe(true);
      // Together they fill the cell and never overlap. The gap between them is 5% of it.
      const covered = frames.map((frame) => frame.title + frame.takeaway);
      expect(Math.min(...covered), key).toBeGreaterThan(0.9);
      expect(Math.max(...covered), key).toBeLessThan(1.05);
    }
  });
}
