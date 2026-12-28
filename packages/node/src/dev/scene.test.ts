import type { Page } from "playwright-core";
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
  onTestFinished,
  type TestContext,
} from "vitest";
import { launchBrowser } from "./browser";
import { liveShot } from "./live-shot";
import { openPixelReader, type PixelReader } from "./pixels";
import { findScene, loseContexts, sceneShot, watchScene } from "./scene";
import { type SceneName, slideWith } from "./scene-decks.test-support";
import { waitForScene } from "./scene-state";
import { captureFixture, skipBrowserTests } from "./server.test-support";

const viewport = { width: 640, height: 360 };

describe.skipIf(skipBrowserTests)("a running scene", { timeout: 60_000 }, () => {
  const open = captureFixture("scenes");
  let browser: Awaited<ReturnType<typeof launchBrowser>>;
  let pixels: PixelReader;
  beforeAll(async () => {
    browser = await launchBrowser();
    pixels = await openPixelReader(browser);
  });
  afterAll(() => browser?.close());

  async function show(
    name: SceneName,
    finished: TestContext["onTestFinished"] = onTestFinished,
    watch: (page: Page) => Promise<void> = watchScene,
  ) {
    const { page, close } = await open(`#/${slideWith(name)}`, viewport, watch);
    finished(close);
    return page;
  }

  // Side by side, because a scene that never draws takes the whole ten seconds.
  it.concurrent.for<[SceneName, string, string]>([
    ["loose on white", "live", "is running"],
    ["loose on artwork", "live", "is running"],
    ["careful", "live", "is running"],
    ["partial", "live", "is running"],
    ["covered", "blank", "has something covering the whole canvas"],
    ["fails opening", "still", "shows a still because the canvas left the slide"],
    ["chart and gone", "still", "shows a still because the canvas left the slide"],
    ["chart and never opened", "still", "shows a still because the canvas left the slide"],
    ["over a moving backdrop", "live", "is running"],
    ["covered by a moving one", "blank", "has something covering the whole canvas"],
    ["under a scrim", "live", "is running"],
    ["2d", "live", "is running"],
    ["loads", "live", "is running"],
    ["imports", "live", "is running"],
    ["fades", "live", "is running"],
    ["black", "blank", "has a canvas that draws a single colour"],
    ["black in a rounded card", "blank", "has a canvas that draws a single colour"],
    ["black with a border", "blank", "has a canvas that draws a single colour"],
    ["in a pill", "live", "is running"],
    ["complains", "live", "is running"],
    ["chart and black", "blank", "has a canvas that draws a single colour"],
    ["lost", "blank", "shows a canvas whose WebGL context is lost"],
    [
      "throws",
      "blank",
      `threw an error: Slide ${slideWith("throws")}-throws (slides/${slideWith("throws")}-throws.mdx) failed to render: No model to draw`,
    ],
    [
      "gives up",
      "still",
      "has a canvas that draws nothing, so the picture shows only what is around it",
    ],
  ])(
    "a slide with the scene %s is %s",
    { timeout: 60_000 },
    async ([name, answer, reason], context) => {
      const page = await show(name, context.onTestFinished);
      expect(await liveShot(page, pixels)).toEqual({
        picture: expect.any(Buffer),
        answer,
        reason,
      });
    },
  );

  it.concurrent.for(["no canvas", "measures"] as const)(
    "has no answer for %s",
    {
      timeout: 60_000,
    },
    async (name, context) => {
      const page = await show(name, context.onTestFinished);
      expect(await liveShot(page, pixels)).toEqual({
        picture: expect.any(Buffer),
        answer: undefined,
        reason: "has no canvas. Leave out --live to shoot it as it is",
      });
    },
  );

  it.concurrent("shows the still of a scene that took its canvas away", {
    timeout: 60_000,
  }, async (context) => {
    const page = await show("takes its canvas away", context.onTestFinished, (page) =>
      watchScene(page, false),
    );
    expect(await liveShot(page, pixels)).toEqual({
      picture: expect.any(Buffer),
      answer: "still",
      reason: "shows a still because the canvas left the slide",
    });
  });

  it("notices that a 3D scene went away beside a chart", async () => {
    const page = await show("chart and lost");
    expect(await waitForScene(page, pixels)).toMatchObject({ kind: "webgl", left: false });
    await loseContexts(page);
    expect(await waitForScene(page, pixels)).toMatchObject({ kind: "2d", left: true });
  });

  /** The slide with its model requested and not yet answered. */
  async function withModelHeld(name: SceneName) {
    const held: (() => void)[] = [];
    const page = await show(name, onTestFinished, async (page) => {
      await watchScene(page);
      await page.route("**/model.txt", async (route) => {
        await new Promise<void>((release) => held.push(release));
        await route.continue();
      });
    });
    await expect.poll(() => held.length).toBeGreaterThan(0);
    return { page, release: () => held.forEach((release) => void release()) };
  }

  it("waits for a scene whose model settled() knows nothing about", async () => {
    const { page, release } = await withModelHeld("loads");
    await page.evaluate("window.__deck.settled()");
    expect((await waitForScene(page, pixels, undefined, 1)).drawing).toBe("nothing");
    release();
    expect((await waitForScene(page, pixels)).drawing).toBe("picture");
  });

  it("answers for a slide that never settles", { timeout: 30_000 }, async () => {
    const page = await show("busy");
    expect((await waitForScene(page, pixels, undefined, 1500)).drawing).toBe("picture");
  });

  // Alone, because pages can share the process it blocks.
  it("says so when the slide stops answering", { timeout: 90_000 }, async () => {
    const page = await show("loose on white");
    await page.evaluate("void setTimeout(() => { for (;;); })");
    await expect(liveShot(page, pixels)).rejects.toThrow(
      "The page has not answered for 20 s. Something on the slide never finishes, such as a loop in a frame or a physics step.",
    );
  });

  it("waits for a 3D canvas that joins a 2D one", { timeout: 30_000 }, async () => {
    const { page, release } = await withModelHeld("chart and late");
    expect(await waitForScene(page, pixels, undefined, 1)).toMatchObject({
      kind: "webgl",
      drawing: "nothing",
    });
    const waiting = waitForScene(page, pixels);
    release();
    expect(await waiting).toMatchObject({ kind: "webgl", drawing: "picture" });
  });

  it("takes away the contexts a page has made, and says how many there were", async () => {
    const page = await show("loose on white");
    await waitForScene(page, pixels);
    expect(await loseContexts(page)).toBe(1);
    expect((await findScene(page)).lost).toBe(true);
    expect(await loseContexts(page)).toBe(0);
  });

  it("shows the scene without the page, and the page without the scene, and puts both back", async () => {
    const page = await show("fades");
    const { boxes } = await waitForScene(page, pixels);
    // The square moves, so it is stopped to compare what is around it.
    await page.evaluate("window.requestAnimationFrame = () => 0");
    const before = await page.screenshot();
    const alone = await sceneShot(page, "scene");
    const rest = await sceneShot(page, "rest");
    expect(await pixels.changed(before, alone)).toBeLessThan(0.01);
    expect(await pixels.changed(before, rest)).toBeGreaterThan(0.3);
    expect(await pixels.drawing(rest, boxes)).toBe("picture");
    expect(await pixels.changed(before, await page.screenshot())).toBe(0);
    expect(await page.evaluate("document.getAnimations().length")).toBe(0);
    expect((await findScene(page)).kind).toBe("webgl");
  });
});
