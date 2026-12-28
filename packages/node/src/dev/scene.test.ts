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
import { findScene, sceneShot, watchScene } from "./scene";
import { type SceneName, slideWith } from "./scene-decks.test-support";
import { waitForScene } from "./scene-state";
import { captureFixture, skipBrowserTests } from "./server.test-support";

const viewport = { width: 640, height: 360 };

describe.skipIf(skipBrowserTests)("a running scene", () => {
  const open = captureFixture("scenes");
  let browser: Awaited<ReturnType<typeof launchBrowser>>;
  let pixels: PixelReader;
  beforeAll(async () => {
    browser = await launchBrowser();
    pixels = await openPixelReader(browser);
  });
  afterAll(() => browser?.close());

  async function show(name: SceneName, finished: TestContext["onTestFinished"] = onTestFinished) {
    const slide = slideWith(name);
    const { page, close } = await open(`#/${slide}`, viewport, watchScene);
    finished(close);
    return { page, slide };
  }

  // Side by side, because a scene that never draws takes the whole ten seconds.
  it.concurrent.for<[SceneName, string, string]>([
    ["loose on white", "live", "is running"],
    ["loose on artwork", "live", "is running"],
    ["careful", "live", "is running"],
    ["2d", "live", "is running"],
    ["loads", "live", "is running"],
    ["imports", "live", "is running"],
    ["fades", "live", "is running"],
    ["black", "blank", "has a canvas that draws a single colour"],
    ["black in a rounded card", "blank", "has a canvas that draws a single colour"],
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
      const { page, slide } = await show(name, context.onTestFinished);
      expect(await liveShot(page, pixels, slide)).toEqual({
        picture: expect.any(Buffer),
        answer,
        reason,
      });
    },
  );

  it("waits for a scene whose model settled() knows nothing about", async () => {
    const { page: warm, close } = await open("#/1", viewport, watchScene);
    onTestFinished(close);
    const held: (() => void)[] = [];
    await warm.route("**/model.txt", async (route) => {
      await new Promise<void>((release) => held.push(release));
      await route.continue();
    });
    await warm.goto(`${warm.url().split("#")[0]}#/${slideWith("loads")}`);
    await expect.poll(() => held.length).toBeGreaterThan(0);
    await warm.evaluate("window.__deck.settled()");
    expect((await waitForScene(warm, pixels, undefined, 1)).drawing).toBe("nothing");
    for (const release of held) release();
    expect((await waitForScene(warm, pixels)).drawing).toBe("picture");
  });

  it("answers for a slide that never settles", { timeout: 30_000 }, async () => {
    const { page } = await show("busy");
    expect((await waitForScene(page, pixels, undefined, 1500)).drawing).toBe("picture");
  });

  it("refuses a slide without a canvas", { timeout: 30_000 }, async () => {
    const { page, slide } = await show("no canvas");
    await expect(liveShot(page, pixels, slide)).rejects.toThrow(
      `Slide ${slide} has no canvas, so there is no scene to wait for. Leave out --live.`,
    );
  });

  it("shows the scene without the page, and the page without the scene, and puts both back", async () => {
    const { page } = await show("fades");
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
