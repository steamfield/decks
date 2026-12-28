/** What the audience sees of the night drive, on the cover and on the closing slide. */
import { expect, type Page, test } from "@playwright/test";
import { settled } from "./fixtures/deck-driver";
import { deckServer } from "./fixtures/deck-server";
import { motionClock } from "./fixtures/motion-clock";
import { paintAt } from "./fixtures/paint";

let server: Awaited<ReturnType<typeof deckServer>>;

test.beforeAll(async ({ browser }) => {
  server = await deckServer(browser, "examples/building-for-agents", "?motion=instant");
});
test.afterAll(() => server.close());

const COVER = "1";
const CLOSE = "28";
const sceneCode = /scene\/night-drive/;

const slide = (page: Page) => page.locator("[data-deck-active]");
const picture = (page: Page) => slide(page).getByRole("img", { name: /^Night drive/ });
const still = (page: Page) => picture(page).locator("> g");
const scene = (page: Page) => slide(page).locator("canvas");

async function pressTo(page: Page, key: string, no: string) {
  await page.keyboard.press(key);
  await expect(slide(page)).toHaveAttribute("data-deck-slide", no);
}

/** Keeps the scene's code from arriving until the returned function is called. */
async function holdSceneCode(page: Page) {
  const release = Promise.withResolvers<void>();
  await page.route(sceneCode, async (route) => {
    await release.promise;
    await route.continue();
  });
  return release.resolve;
}

test.describe("which picture shows", () => {
  // Without a GPU a frame of the night drive takes seconds. None of these tests looks at its shading.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      WebGL2RenderingContext.prototype.drawArrays = () => {};
      WebGL2RenderingContext.prototype.drawElements = () => {};
    }),
  );

  async function loseContext(page: Page) {
    await expect(scene(page)).toBeVisible();
    await scene(page).evaluate((canvas: HTMLCanvasElement) => {
      canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
    });
  }

  test("a cover opened in a hidden window goes live once the window is shown", async ({ page }) => {
    await page.clock.install();
    // A hidden window says so, and gets no animation frames.
    await page.addInitScript(() => {
      const visibility = { hidden: true };
      const waiting: FrameRequestCallback[] = [];
      const requestFrame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) =>
        visibility.hidden ? -waiting.push(callback) : requestFrame(callback);
      Object.defineProperty(document, "hidden", { get: () => visibility.hidden });
      window.addEventListener("show-window", () => {
        visibility.hidden = false;
        for (const callback of waiting) requestFrame(callback);
        document.dispatchEvent(new Event("visibilitychange"));
      });
    });
    await page.goto(server.url);
    await expect(scene(page)).toBeAttached();
    await page.clock.runFor(5000);
    await expect(still(page)).toHaveCSS("opacity", "0");
    await page.evaluate(() => window.dispatchEvent(new Event("show-window")));
    await expect(scene(page)).toBeVisible();
  });

  test("a night drive that loses its graphics context leaves the still in its place", async ({
    page,
  }) => {
    await page.goto(server.url);
    await loseContext(page);
    await expect(still(page)).toHaveCSS("opacity", "1");
    await expect(scene(page)).toHaveCount(0);
  });

  test("a failure on the cover puts the closing slide on its still", async ({ page }) => {
    await page.goto(server.url);
    await loseContext(page);
    await expect(still(page)).toHaveCSS("opacity", "1");
    await pressTo(page, "End", CLOSE);
    await settled(page);
    await expect(still(page)).toHaveCSS("opacity", "1");
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("the deck is not settled until a cover that loads late has its scene", async ({ page }) => {
    const releaseSceneCode = await holdSceneCode(page);
    await page.goto(server.url);
    await expect(scene(page)).toBeAttached();
    // Read in the same turn as `settled()` resolves: a moment later the scene is up either way.
    const visibility = scene(page).evaluate(async (canvas) => {
      await window.__deck?.settled();
      return getComputedStyle(canvas).visibility;
    });
    await expect(still(page)).toHaveCSS("opacity", "1");
    releaseSceneCode();
    expect(await visibility).toBe("visible");
    await expect(still(page)).toHaveCSS("opacity", "0");
  });

  test("a scene that finishes loading after the cover is left opens on the closing slide", async ({
    page,
  }) => {
    const releaseSceneCode = await holdSceneCode(page);
    await page.goto(server.url);
    await expect(scene(page)).toBeAttached();
    await pressTo(page, "ArrowDown", "2");
    // From here the cover, and the canvas on it, are no longer in the page.
    await pressTo(page, "ArrowDown", "3");
    releaseSceneCode();
    await page.evaluate((url) => import(url), `${new URL("scene/night-drive.ts", server.url)}`);
    await pressTo(page, "End", CLOSE);
    await expect(scene(page)).toBeVisible();
  });
});

test.describe("the sunrise", () => {
  // Small enough to draw without a GPU. The clock is held, so a slow frame costs no scene time.
  test.use({ viewport: { width: 320, height: 180 } });

  /** Opens the cover with the clock held, and returns what moves it and what waits for the scene. */
  async function openCover(page: Page) {
    const clock = await motionClock(page);
    await clock.pauseAt();
    const requested = page.waitForRequest(sceneCode);
    await page.goto(server.url);
    // The deck needs a few frames to put the cover up. The wait for the still starts after them.
    const drawFrame = async () => {
      await clock.step(16);
      return scene(page).count();
    };
    await expect.poll(drawFrame, { intervals: [10], timeout: 20_000 }).toBe(1);
    const url = (await requested).url();
    return { step: clock.step, sceneLoaded: () => page.evaluate((code) => import(code), url) };
  }

  /** Whether the sun is where it rests, a little above the middle of the window. */
  async function isSunUp(page: Page) {
    await expect(scene(page)).toBeVisible();
    await expect(scene(page).locator("..")).toHaveCSS("opacity", "1");
    await expect(page.locator("html")).not.toHaveAttribute("data-deck-transition");
    const [colour = 0] = await paintAt(page, [{ x: 160, y: 86 }]);
    return colour >> 16 > 150;
  }

  test("the sun rises once on the cover and once on the closing slide", async ({ page }) => {
    const { step, sceneLoaded } = await openCover(page);
    await sceneLoaded();
    await step(100);
    const visits = [{ slide: COVER, sunUp: await isSunUp(page) }];
    // Back on the cover first, so the sun is up in the scene the closing slide is given.
    await pressTo(page, "ArrowDown", "2");
    for (const [key, no] of [
      ["Home", COVER],
      ["End", CLOSE],
      ["Home", COVER],
      ["End", CLOSE],
    ] as const) {
      await pressTo(page, key, no);
      await step(100);
      visits.push({ slide: no, sunUp: await isSunUp(page) });
    }
    expect(visits).toEqual([
      { slide: COVER, sunUp: false },
      { slide: COVER, sunUp: true },
      { slide: CLOSE, sunUp: false },
      { slide: COVER, sunUp: true },
      { slide: CLOSE, sunUp: true },
    ]);
  });

  test("a scene that takes over from the still has the sun up", async ({ page }) => {
    const releaseSceneCode = await holdSceneCode(page);
    const { step, sceneLoaded } = await openCover(page);
    await step(2900);
    await expect(still(page)).toHaveCSS("opacity", "0");
    await step(200);
    await expect(still(page)).toHaveCSS("opacity", "1");
    releaseSceneCode();
    await sceneLoaded();
    await step(700);
    expect(await isSunUp(page)).toBe(true);
  });

  test("the sun is up on the cover when it was left before its scene could open", async ({
    page,
  }) => {
    const releaseSceneCode = await holdSceneCode(page);
    const { step, sceneLoaded } = await openCover(page);
    await expect(still(page)).toHaveCSS("opacity", "0");
    await pressTo(page, "ArrowDown", "2");
    releaseSceneCode();
    await sceneLoaded();
    await pressTo(page, "Home", COVER);
    await step(100);
    expect(await isSunUp(page)).toBe(true);
  });

  test("the still is complete within 0.6 s when the scene fails during its entrance", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const { getContext } = HTMLCanvasElement.prototype;
      Reflect.set(
        HTMLCanvasElement.prototype,
        "getContext",
        function (this: HTMLCanvasElement, kind: string, options?: unknown) {
          return kind === "webgl2" ? null : Reflect.apply(getContext, this, [kind, options]);
        },
      );
    });
    const releaseSceneCode = await holdSceneCode(page);
    const { step, sceneLoaded } = await openCover(page);
    const sun = still(page).locator("> g").first();
    const ridgeLine = still(page).locator("> path[stroke-dasharray]");
    releaseSceneCode();
    await sceneLoaded();
    await expect(still(page)).toHaveCSS("opacity", "1");
    await expect(sun).not.toHaveCSS("opacity", "1");
    await expect(ridgeLine).not.toHaveAttribute("stroke-dashoffset", "0");
    // `duration.slow`, and two frames for the clock's 16 ms steps. The entrance alone takes 2.5 s.
    await step(600 + 32);
    await expect(sun).toHaveCSS("opacity", "1");
    await expect(ridgeLine).toHaveAttribute("stroke-dashoffset", "0");
  });
});
