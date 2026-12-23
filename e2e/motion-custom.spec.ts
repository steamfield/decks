/** Public motion engines must reach the same pose on a return trip and a direct load. */
import { expect } from "@playwright/test";
import { test } from "./fixtures/motion.fixture";
import { position, slideNo } from "./fixtures/motion-gallery";

for (const [slide, label] of [
  ["bloom", "Three unfolding flowers"],
  ["web-animation", "A flock in flight"],
  ["canvas", "Interfering waves"],
] as const) {
  test(`${slide} advances, rewinds and opens directly at the requested pose`, async ({
    page,
    deck,
  }) => {
    const no = slideNo(slide);
    const figure = page.getByRole("img", { name: label });
    const pose = () =>
      figure.evaluate((element) => {
        if (element instanceof HTMLCanvasElement) {
          const ctx = element.getContext("2d");
          if (!ctx) throw new Error("Canvas rendering unavailable");
          const column = ctx.getImageData(800, 0, 1, 640).data;
          return column.findIndex((value, i) => i % 4 === 3 && value > 0);
        }
        return Array.from(
          element.querySelectorAll("g, [data-step-enter]"),
          (node) => getComputedStyle(node).transform,
        );
      });
    await deck.goto(no);
    const start = await pose();
    await deck.press("ArrowRight");
    await position(page, no, 1);
    await deck.settled();
    const middle = await pose();
    expect(middle).not.toEqual(start);
    await deck.press("ArrowLeft");
    await position(page, no);
    await deck.settled();
    expect(await pose()).toEqual(start);
    await page.goto(`/?motion=instant#/${no}?clicks=2`);
    await position(page, no, 2);
    await deck.settled();
    expect(await pose()).not.toEqual(middle);
  });
}
