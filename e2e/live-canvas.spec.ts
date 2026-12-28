/** What the audience sees as one live WebGL scene moves, resizes or fails. */
import { expect, type Page } from "@playwright/test";
import { PNG } from "pngjs";
import { record, startSettling } from "./fixtures/deck.fixture";
import { test } from "./fixtures/live-canvas/deck.fixture";
import { near } from "./fixtures/near";
import { paintAt } from "./fixtures/paint";

const wide = { width: 1280, height: 720 };
const tablet = { width: 1024, height: 768 };
const phone = { width: 390, height: 844 };
const magenta = 0xff00ff;
const lime = 0x00ff00;
const yellow = 0xffff00;
const centre = [{ x: wide.width / 2, y: wide.height / 2 }];
const canvas = (page: Page) => page.locator("[data-deck-active] canvas");

test.use({ viewport: wide });

function expectSquare(image: PNG) {
  const { width, height, data } = image;
  let left = width;
  let right = 0;
  let top = height;
  let bottom = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data.readUIntBE(4 * (y * width + x), 3) !== magenta) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  }
  const side = Math.min(width, height) / 2;
  const expected = { x: width / 2, y: height / 2, width: side, height: side };
  const actual = {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    width: right - left,
    height: bottom - top,
  };
  expect(near(actual, expected, 2)).toEqual(expected);
  expect(Math.abs(actual.width - actual.height)).toBeLessThanOrEqual(2);
}

test("the square stays centred and square at each screen size and after resizing", async ({
  page,
  deck,
}) => {
  for (const size of [wide, tablet, phone]) {
    await page.setViewportSize(size);
    await deck.goto(1);
    await expect(canvas(page)).toBeVisible();
    expectSquare(PNG.sync.read(await page.screenshot()));
  }
  await page.setViewportSize(wide);
  await expect(canvas(page)).toHaveJSProperty("width", wide.width);
  await deck.settled();
  expectSquare(PNG.sync.read(await page.screenshot()));
});

// Page script cannot read the compositor. Hold each animation frame until Chromium has
// captured the page, including the slide behind a transparent or missing canvas.
async function pictureThroughSettle(page: Page) {
  const state = await startSettling(page);
  const pixels = [];
  try {
    const { x, y } = await page.evaluate(() => ({ x: innerWidth / 2, y: innerHeight / 2 }));
    for (;;) {
      const shot = await page.screenshot({ clip: { x, y, width: 1, height: 1 } });
      pixels.push(PNG.sync.read(shot).data.readUIntBE(0, 3));
      if (await state.evaluate((state) => state.done)) break;
      // Playwright's clock schedules requestAnimationFrame on 16 ms boundaries.
      await page.clock.runFor(16);
    }
  } finally {
    await state.dispose();
  }
  expect(new Set(pixels)).toEqual(new Set([magenta]));
}

test("the picture never goes blank while the drawing buffer resizes", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(1);
  await expect(canvas(page)).toHaveJSProperty("width", wide.width);
  await motionClock.pauseAt();
  await page.setViewportSize(tablet);
  await pictureThroughSettle(page);
  await expect(canvas(page)).toHaveJSProperty("width", tablet.width);
});

test("the still has loaded when it first becomes visible if the scene never draws", async ({
  page,
  motionClock,
  deck,
}) => {
  await page.goto("/?stalled#/3");
  await deck.settled();
  await page.evaluate(() => window.__deck?.preload(1));
  await motionClock.pauseAt();
  const release = Promise.withResolvers<void>();
  await page.route("**/lime.svg", async (route) => {
    await release.promise;
    await route.continue();
  });
  const still = page.getByRole("img", { name: "lime still" });
  try {
    await deck.press("Home");
    await expect(still).toHaveJSProperty("complete", false);
    await motionClock.step(400);
    await expect(still).toHaveCSS("opacity", "0");
  } finally {
    release.resolve();
  }
  const images = await record(
    still,
    (element) => {
      if (!(element instanceof HTMLImageElement)) throw new Error("Expected a still image");
      if (!element.checkVisibility({ checkOpacity: true })) return "hidden";
      return element.complete && element.naturalWidth > 0 ? "ready" : "empty";
    },
    () => expect(still).toHaveCSS("opacity", "1"),
  );
  await still.evaluate((image: HTMLImageElement) => image.decode());
  // A scene which never draws holds settled() even after the still fades in.
  await page.clock.resume();
  const samples = await images.log();
  expect(samples.find((sample) => sample !== "hidden")).toBe("ready");
  expect(await paintAt(page, centre)).toEqual([lime]);
});

test("cuts in both directions keep the same canvas without a frame of either still", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(1);
  await motionClock.pauseAt();
  const original = await canvas(page).evaluateHandle((element) => element);
  for (const [key, slide] of [
    ["ArrowRight", "2"],
    ["ArrowLeft", "1"],
  ] as const) {
    await deck.press(key);
    await expect(page.locator("[data-deck-active]")).toHaveAttribute("data-deck-slide", slide);
    await pictureThroughSettle(page);
    expect(await canvas(page).evaluate((element, first) => element === first, original)).toBe(true);
  }
  await original.dispose();
});

test("losing the context removes the canvas and shows each slide's own still", async ({
  page,
  deck,
}) => {
  await deck.goto(1);
  expect(await paintAt(page, centre)).toEqual([magenta]);
  await canvas(page).evaluate((element: HTMLCanvasElement) => {
    const extension = element.getContext("webgl2")?.getExtension("WEBGL_lose_context");
    if (!extension) throw new Error("WEBGL_lose_context is unavailable");
    extension.loseContext();
  });
  await expect(page.locator("canvas")).toHaveCount(0);
  await deck.settled();
  expect(await paintAt(page, centre)).toEqual([lime]);
  await deck.press("ArrowRight");
  await expect(page.locator("[data-deck-active]")).toHaveAttribute("data-deck-slide", "2");
  await deck.settled();
  expect(await paintAt(page, centre)).toEqual([yellow]);
  await expect(page.locator("canvas")).toHaveCount(0);
});
