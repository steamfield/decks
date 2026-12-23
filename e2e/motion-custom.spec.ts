/** Public motion engines must reach the same pose on a return trip and a direct load. */
import { expect, type Locator } from "@playwright/test";
import { test } from "./fixtures/motion.fixture";
import { position, slideNo } from "./fixtures/motion-gallery";
import { near } from "./fixtures/near";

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
          element.querySelectorAll("g, [data-step-enter], path, circle"),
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
    expect(near(await pose(), start, 0.1)).toEqual(start);
    for (const click of [1, 2]) {
      await deck.press("ArrowRight");
      await position(page, no, click);
      await deck.settled();
    }
    const end = await pose();
    expect(end).not.toEqual(middle);
    await page.goto(`/?motion=instant#/${no}?clicks=2`);
    await position(page, no, 2);
    await deck.settled();
    expect(near(await pose(), end, 0.1)).toEqual(end);
    await page.goto("/?print=final#/print");
    await expect(figure).toBeVisible();
    await deck.settled();
    expect(near(await pose(), end, 0.1)).toEqual(end);
  });
}

/** Freeze the new effects at their first frame before the browser can advance them. */
async function freezeNextClick(figure: Locator) {
  await figure.evaluate((element) => {
    const slide = element.closest("[data-deck-slide]");
    if (!slide) throw new Error("Missing gallery slide");
    const observer = new MutationObserver(() => {
      observer.disconnect();
      for (const animation of element.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = 0;
      }
    });
    observer.observe(slide, { attributeFilter: ["data-deck-click"] });
  });
}

for (const key of ["ArrowRight", "ArrowLeft"]) {
  test(`the flock keeps its visible positions on a second press of ${key}`, async ({
    page,
    deck,
  }) => {
    const no = slideNo("web-animation");
    const flock = page.getByRole("img", { name: "A flock in flight" });
    const positions = (ms: number) =>
      flock.evaluate((svg, time) => {
        for (const animation of svg.getAnimations({ subtree: true })) animation.currentTime = time;
        return Array.from(svg.querySelectorAll("g > g"), (bird) => {
          const matrix = new DOMMatrix(getComputedStyle(bird).transform);
          return [matrix.e, matrix.f];
        });
      }, ms);
    await deck.goto(no);
    await freezeNextClick(flock);
    await deck.press("ArrowRight");
    await position(page, no, 1);
    const before = await positions(280);
    await freezeNextClick(flock);
    await deck.press(key);
    await position(page, no, key === "ArrowRight" ? 2 : 0);
    expect(near(await positions(0), before)).toEqual(before);
  });
}

test("the leader gathers before the wings follow", async ({ page, deck }) => {
  const no = slideNo("web-animation");
  const flock = page.getByRole("img", { name: "A flock in flight" });
  await deck.goto(no);
  await freezeNextClick(flock);
  await deck.press("ArrowRight");
  await position(page, no, 1);
  const [leader, wing] = await flock.evaluate((svg) => {
    for (const a of svg.getAnimations({ subtree: true })) a.currentTime = 90;
    const birds = svg.querySelectorAll("g > g");
    const x = (bird: Element) => new DOMMatrix(getComputedStyle(bird).transform).e;
    return [x(birds.item(6)), x(birds.item(0))];
  });
  expect(leader).toBeLessThan(430);
  expect(near(wing, 166)).toBe(166);
});

test("the bloom opens petal by petal around the heart and folds in 300 ms", async ({
  page,
  deck,
}) => {
  const no = slideNo("bloom");
  const flowers = page.getByRole("img", { name: "Three unfolding flowers" });
  await deck.goto(no);
  await freezeNextClick(flowers);
  await deck.press("ArrowRight");
  await position(page, no, 1);
  const opening = await flowers.evaluate((svg) => {
    const effects = svg.getAnimations({ subtree: true });
    for (const a of effects) a.currentTime = 400;
    const flower = svg.querySelectorAll("svg").item(1);
    const size = (node: Element) => node.getBoundingClientRect().width;
    const petals = flower.querySelectorAll("path");
    const result = {
      first: size(petals.item(0)),
      last: size(petals.item(17)),
      heart: size(flower.querySelectorAll("circle").item(1)),
      end: Math.max(...effects.map((a) => Number(a.effect?.getComputedTiming().endTime))),
    };
    for (const a of effects) a.finish();
    return result;
  });
  expect(opening.first).toBeGreaterThan(0);
  expect(opening.last).toBe(0);
  expect(opening.heart).toBeGreaterThan(0);
  expect(opening.end).toBeGreaterThan(850);
  expect(opening.end).toBeLessThanOrEqual(950);
  await freezeNextClick(flowers);
  await deck.press("ArrowLeft");
  await position(page, no, 0);
  const back = await flowers.evaluate((svg) =>
    Math.max(
      ...svg
        .getAnimations({ subtree: true })
        .map((a) => Number(a.effect?.getComputedTiming().endTime)),
    ),
  );
  expect(back).toBeGreaterThan(0);
  expect(back).toBeLessThanOrEqual(300);
});
