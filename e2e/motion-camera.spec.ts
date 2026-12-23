import { expect, type Locator } from "@playwright/test";
import { startSettling } from "./fixtures/deck-driver";
import { test } from "./fixtures/motion.fixture";
import { position, slideNo } from "./fixtures/motion-gallery";
import { near } from "./fixtures/near";

const camera = slideNo("camera");
const morph = slideNo("shape-morph");
const mapName = "River route from the spring to the harbour";
const shapeName = "A circle becomes a square and then a star";
const star = "M200 30L244 147L370 151L270 230L306 352L200 280L94 352L130 230L30 151L156 147Z";

// The camera's viewport and moving layer are unnamed wrappers around the map; naming them would
// add empty groups for screen readers, so the probes reach them from the map.
function framing(svg: Locator) {
  return svg.evaluate((svg) => {
    const inner = svg.parentElement;
    const viewport = inner?.parentElement;
    if (!inner || !viewport) throw new Error("Missing map viewport");
    const matrix = new DOMMatrixReadOnly(getComputedStyle(inner).transform);
    return {
      x: (viewport.clientWidth / 2 - matrix.e) / matrix.a,
      y: (viewport.clientHeight / 2 - matrix.f) / matrix.d,
      zoom: matrix.a,
    };
  });
}

type Framing = Awaited<ReturnType<typeof framing>>;

/** The point is in the map's own pixels; a zoom is a ratio, so it is held closer. */
function expectFraming(actual: Framing, expected: Framing) {
  expect(Math.abs(actual.x - expected.x)).toBeLessThan(2);
  expect(Math.abs(actual.y - expected.y)).toBeLessThan(2);
  expect(actual.zoom).toBeCloseTo(expected.zoom, 1);
}

test("one click forward in the live slide tweens the camera transform and ends at the target", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(camera, 1);
  const map = page.getByRole("img", { name: mapName });
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.step(300);
  const middle = await framing(map);
  expect(middle.zoom).toBeGreaterThan(1);
  expect(middle.zoom).toBeLessThan(2);
  await motionClock.settle();
  expectFraming(await framing(map), { x: 250, y: 200, zoom: 2 });
});

test("one click back tweens back", async ({ page, deck, motionClock }) => {
  await deck.goto(camera, 2);
  const map = page.getByRole("img", { name: mapName });
  await motionClock.pauseAt();
  await deck.press("ArrowLeft");
  await motionClock.step(300);
  const middle = await framing(map);
  expect(middle.zoom).toBeGreaterThan(1);
  expect(middle.zoom).toBeLessThan(1.5);
  await motionClock.settle();
  expectFraming(await framing(map), { x: 600, y: 300, zoom: 1 });
});

test("a second click mid-tween carries the camera on from the visible position", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(camera, 1);
  const map = page.getByRole("img", { name: mapName });
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.step(256);
  const earlier = await framing(map);
  await motionClock.step(32);
  const visible = await framing(map);
  const pace = visible.zoom - earlier.zoom;
  expect(pace).toBeGreaterThan(0);
  await deck.press("ArrowRight");
  await position(page, camera, 3);
  expectFraming(await framing(map), visible);
  await motionClock.step(32);
  const next = (await framing(map)).zoom - visible.zoom;
  expect(next).toBeGreaterThan(pace / 2);
  expect(next).toBeLessThan(pace * 2);
  await motionClock.settle();
  expectFraming(await framing(map), { x: 950, y: 350, zoom: 1.5 });
});

test("reloading at the camera's last click shows only the harbour stop, with no tween", async ({
  page,
  deck,
}) => {
  await deck.goto(camera, 3);
  await page.addInitScript((name) => {
    const poses: number[][] = [];
    Reflect.set(window, "cameraPoses", poses);
    const frame = () => {
      const layer = document.querySelector(
        `[data-deck-active] svg[aria-label='${name}']`,
      )?.parentElement;
      const viewport = layer?.parentElement;
      if (layer && viewport) {
        const m = new DOMMatrixReadOnly(getComputedStyle(layer).transform);
        const pose = [
          (viewport.clientWidth / 2 - m.e) / m.a,
          (viewport.clientHeight / 2 - m.f) / m.d,
          m.a,
        ];
        if (poses.at(-1)?.join() !== pose.join()) poses.push(pose);
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, mapName);
  await page.reload();
  await position(page, camera, 3);
  await deck.settled();
  const seen: [number, number, number][] = await page.evaluate(() =>
    Reflect.get(window, "cameraPoses"),
  );
  expect(seen).not.toHaveLength(0);
  for (const [x, y, zoom] of seen) expectFraming({ x, y, zoom }, { x: 950, y: 350, zoom: 1.5 });
});

// The markers are decorative parts of the map image, with no accessible identity of their own.
function springOffset(map: Locator) {
  return map.evaluate((svg) => {
    const spring = svg.querySelector("circle")?.getBoundingClientRect();
    const box = svg.parentElement?.parentElement?.getBoundingClientRect();
    if (!box || !spring) throw new Error("Missing spring marker");
    return [
      spring.x + spring.width / 2 - (box.x + box.width / 2),
      spring.y + spring.height / 2 - (box.y + box.height / 2),
    ];
  });
}

test("tabbing to an offscreen marker keeps the current stop centred", async ({ page, deck }) => {
  await deck.goto(camera, 2);
  const map = page.getByRole("img", { name: mapName });
  // The harbour marker is a decorative part of the map image; the test makes it focusable.
  const harbour = map.locator("circle").last();
  await harbour.evaluate((marker) => marker.setAttribute("tabindex", "0"));
  await expect.poll(async () => near(await springOffset(map), [0, 0], 2)).toEqual([0, 0]);
  await page.keyboard.press("Tab");
  await expect(harbour).toBeFocused();
  await expect.poll(async () => near(await springOffset(map), [0, 0], 2)).toEqual([0, 0]);
});

test("a resize keeps the stop's point at the viewport centre", async ({ page, deck }) => {
  await deck.goto(camera, 2);
  const map = page.getByRole("img", { name: mapName });
  // The camera viewport is an unnamed wrapper (see framing).
  const viewport = map.locator("../..");
  await expect(viewport).toHaveCSS("overflow", "clip");
  await viewport.evaluate((viewport) => {
    const parent = viewport.parentElement;
    if (!parent) throw new Error("Missing gallery container");
    parent.style.width = "900px";
    parent.style.height = "420px";
  });
  await expect(viewport).toHaveCSS("width", "900px");
  await expect(viewport).toHaveCSS("height", "420px");
  await expect(async () => expectFraming(await framing(map), { x: 250, y: 200, zoom: 2 })).toPass({
    timeout: 5000,
  });
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect.poll(async () => near(await springOffset(map), [0, 0], 2)).toEqual([0, 0]);
});

for (const [name, no, click] of [
  ["camera", camera, 1],
  ["morph", morph, 0],
] as const) {
  test(`settled waits for a running camera or morph tween (${name})`, async ({
    page,
    deck,
    motionClock,
  }) => {
    await deck.goto(no, click);
    await motionClock.pauseAt();
    await deck.press("ArrowRight");
    await position(page, no, click + 1);
    const completion = await startSettling(page);
    try {
      await motionClock.step(160);
      expect(await completion.evaluate((state) => state.done)).toBe(false);
      // The longest move the camera makes.
      await motionClock.step(1200);
      await expect.poll(() => completion.evaluate((state) => state.done)).toBe(true);
    } finally {
      await completion.dispose();
    }
  });
}

test("instant arrival at the last click renders the camera and outline", async ({ page }) => {
  await page.goto(`/?motion=instant#/${camera}?clicks=3`);
  await position(page, camera, 3);
  await expect
    .poll(() => framing(page.getByRole("img", { name: mapName })))
    .toEqual({ x: 950, y: 350, zoom: 1.5 });
  await page.goto(`/?motion=instant#/${morph}?clicks=2`);
  // The outline is the shape image's one decorative part.
  await expect(page.getByRole("img", { name: shapeName }).locator("path")).toHaveAttribute(
    "d",
    star,
  );
});
