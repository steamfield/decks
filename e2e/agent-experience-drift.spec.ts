/** The agent-experience deck's slow camera move, in the live room and on the stills behind it. */
import { expect, type Page } from "@playwright/test";
import { loadDeck } from "@steamfield/decks/node";
import { test as base } from "./fixtures/deck.fixture";
import { deckServer } from "./fixtures/deck-server";
import type { motionClock as startClock } from "./fixtures/motion-clock";

type Clock = Awaited<ReturnType<typeof startClock>>;

declare global {
  interface Window {
    /** The zoom and the offset across of each frame the room drew. */
    drawn?: { zoom: number; x: number }[];
  }
}

const test = base.extend<object, { url: string }>({
  // The room is drawn without a GPU on CI, and a small one leaves less for the next test to wait on.
  viewport: { width: 640, height: 360 },
  url: [
    async ({ browser }, use) => {
      const deck = await loadDeck("examples/agent-experience");
      const htmlAttrs = { ...deck.config.htmlAttrs, "data-deck-drift": "on" };
      const moving = { ...deck, config: { ...deck.config, htmlAttrs } };
      const server = await deckServer(browser, moving, "?motion=instant");
      await use(server.url);
      await server.close();
    },
    { scope: "worker" },
  ],
});

/** Keeps what the room draws each frame, and skips the shading, which takes seconds without a GPU. */
async function recordRoom(page: Page) {
  await page.addInitScript(() => {
    const drawn: { zoom: number; x: number }[] = [];
    window.drawn = drawn;
    const names = new WeakMap<WebGLUniformLocation, string>();
    const gl = WebGL2RenderingContext.prototype;
    const { getUniformLocation, uniform1f, uniform4f } = gl;
    let x = 0;
    gl.drawArrays = () => {};
    gl.getUniformLocation = function (program, name) {
      const location = getUniformLocation.call(this, program, name);
      if (location) names.set(location, name);
      return location;
    };
    gl.uniform4f = function (location, ...values) {
      if (location && names.get(location) === "uView") x = values[1];
      uniform4f.call(this, location, ...values);
    };
    gl.uniform1f = function (location, value) {
      if (location && names.get(location) === "uZoom") drawn.push({ zoom: value, x });
      uniform1f.call(this, location, value);
    };
  });
}
const lastDrawn = (page: Page) => page.evaluate(() => window.drawn?.at(-1));
const stillZoom = (page: Page) =>
  page
    .locator("[data-deck-active] [data-deck-drifting]")
    .evaluate((layer) => new DOMMatrix(getComputedStyle(layer).transform).a);

/** Plays the deck from `hash` on a clock that only steps move, so a drift begins at its beginning. */
async function open(page: Page, clock: Clock, address: string) {
  await clock.pauseAt();
  await page.goto(address);
  await clock.until(() => page.locator("[data-deck-active] h1").isVisible());
}
const roomOpens = (page: Page, clock: Clock) =>
  clock.until(() => page.evaluate(() => Boolean(window.drawn?.length)));

test("the live room goes in on one slide and comes back out on the next", async ({
  page,
  motionClock,
  url,
}) => {
  test.setTimeout(120_000);
  await recordRoom(page);
  await open(page, motionClock, `${url}#/3`);
  await roomOpens(page, motionClock);
  const before = await lastDrawn(page);
  await motionClock.step(15_000);
  const near = await lastDrawn(page);
  expect(near?.zoom).toBeGreaterThan((before?.zoom ?? 2) + 0.01);
  expect(near?.x).not.toBe(before?.x);
  await page.keyboard.press("End");
  // It sets off outward from where it was. Hurrying to the slide's own first pose would go in first.
  await motionClock.step(2_500);
  const arrived = await lastDrawn(page);
  expect(arrived?.zoom).toBeLessThanOrEqual(near?.zoom ?? 0);
  expect(arrived?.zoom).toBeGreaterThan((near?.zoom ?? 2) - 0.02);
  await motionClock.step(5_000);
  const later = await lastDrawn(page);
  expect(later?.zoom).toBeLessThan((arrived?.zoom ?? 0) - 0.002);
  expect(later?.x).not.toBe(arrived?.x);
});

test("a room that opens late takes the picture over where its still has got to", async ({
  page,
  motionClock,
  url,
}) => {
  test.setTimeout(120_000);
  await recordRoom(page);
  const fonts = Promise.withResolvers<void>();
  await page.route(/\.woff2/, async (route) => {
    await fonts.promise;
    await route.continue();
  });
  await open(page, motionClock, `${url}#/1`);
  await motionClock.step(15_000);
  const still = await stillZoom(page);
  expect(still).toBeGreaterThan(0.99);
  fonts.resolve();
  await roomOpens(page, motionClock);
  const first = await page.evaluate(() => window.drawn?.[0]?.zoom);
  expect(first).toBeGreaterThanOrEqual(still - 0.0005);
  expect(first).toBeLessThan(still + 0.02);
});

test("without WebGL the stills move instead", async ({ page, motionClock, url }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await open(page, motionClock, `${url}#/1`);
  const before = await stillZoom(page);
  await motionClock.step(20_000);
  expect(await stillZoom(page)).toBeGreaterThan(before + 0.01);
});
