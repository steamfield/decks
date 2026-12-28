/** Checks page time against the positions a real scene draws, including while its model loads. */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "playwright-core";
import { PNG } from "pngjs";
import { afterAll, beforeAll, describe, expect, inject, it, onTestFinished } from "vitest";
import { launchBrowser } from "./browser";
import { captureScene, filmSeconds } from "./film-seconds";
import { openPixelReader, type PixelReader } from "./pixels";
import { startOf } from "./play-step";
import { type SceneName, SQUARE, slideWith } from "./scene-decks.test-support";
import { captureFixture, fixture, skipBrowserTests } from "./server.test-support";
import { catchUp } from "./step-clock";

const viewport = { width: 640, height: 360 };

function expectSquare(png: PNG, seconds: number, left = 0, width = png.width) {
  const scale = width / 1280;
  const row = Math.floor((SQUARE.top + SQUARE.size / 2) * scale);
  let x = 0;
  for (; x < width; x++) {
    const i = 4 * (row * png.width + left + x);
    if (Number(png.data[i]) > 200 && Number(png.data[i + 1]) < 64) break;
  }
  const expected = (SQUARE.start + SQUARE.speed * seconds) * scale;
  expect(Math.abs(x - expected)).toBeLessThanOrEqual(1 + SQUARE.speed * 0.016 * scale);
}

// The click reveals black text at the top left. The credit at the bottom is always there.
function hasText({ data, width }: PNG) {
  return data.subarray(0, width * 10 * 4).some((channel, i) => i % 4 === 0 && channel < 240);
}

describe.skipIf(skipBrowserTests)("filming a live scene", { timeout: 60_000 }, () => {
  const open = captureFixture("scenes");
  let browser: Awaited<ReturnType<typeof launchBrowser>>;
  let pixels: PixelReader;
  beforeAll(async () => {
    browser = await launchBrowser();
    pixels = await openPixelReader(browser);
  });
  afterAll(() => browser?.close());

  function film(
    name: SceneName,
    times: number[],
    click = 0,
    setup?: (page: Page) => Promise<void>,
  ) {
    const slide = slideWith(name);
    const step = { from: { slide, click: 0 }, to: { slide, click } };
    return captureScene(
      (prepare) =>
        open(startOf(step), viewport, async (page) => {
          await prepare(page);
          await setup?.(page);
        }),
      pixels,
      "scenes",
      step,
      times,
      { pass: "loading", time: 0, busy: "none" },
    );
  }

  it("places the square at each caption time on the sheet for slide 1", async () => {
    const { dir } = await fixture(onTestFinished);
    const out = join(dir, "square.png");
    const built = inject("captureDecks").scenes;
    await filmSeconds(
      { built, dir, viewport: { width: 960, height: 540 }, count: 3, seconds: 5 },
      1,
      0,
      out,
    );
    const sheet = PNG.sync.read(await readFile(out));
    expect(sheet.width).toBe(960);
    for (const [i, seconds] of [0, 2.5, 5].entries()) expectSquare(sheet, seconds, i * 320, 320);
  });

  it("repeats a film of the square frame for frame", async () => {
    const times = [0, 333, 667, 1000];
    const first = await film("loose on white", times);
    expect(first.frames).toHaveLength(times.length);
    expect(await film("loose on white", times)).toEqual(first);
  });

  it("says in its caption which frame is empty", async () => {
    const { captions, empty } = await film("clears", [0, 500, 1000]);
    expect(captions).toEqual(["0 ms", "500 ms: canvas draws nothing", "1000 ms"]);
    expect(empty).toEqual(["500 ms"]);
  });

  it.each(["2d then 3d", "3d then 2d", "3d then 2d apart"] as const)(
    "films a click that changes %s",
    async (name) => {
      const { frames, captions, left } = await film(name, [100, 1100], 1);
      expect({ captions, left }).toEqual({ captions: ["100 ms", "1100 ms"], left: undefined });
      const [first, last] = frames.map((frame) => PNG.sync.read(frame));
      expect(first?.data.equals(last?.data ?? Buffer.of())).toBe(false);
    },
  );

  it("names the click it starts from when that has no canvas", { timeout: 120_000 }, async () => {
    const slide = slideWith("nothing then 3d");
    await expect(film("nothing then 3d", [0], 1)).rejects.toThrow(
      `Slide ${slide} has no canvas at click 0, where this film starts.`,
    );
  });

  it("films 15 seconds even if the scene never settles", async () => {
    const { frames } = await film("busy", [0, 7500, 15000]);
    expect(frames).toHaveLength(3);
    for (const [i, frame] of frames.entries()) {
      const png = PNG.sync.read(frame);
      expectSquare(png, i * 7.5);
      expect(hasText(png)).toBe(false);
    }
  });

  it("runs the busy scene for two seconds before the click and shows its text after it", async () => {
    // The fade puts the words above the absolutely positioned canvas only while it runs.
    const times = [0, 100, 200];
    const { frames } = await film("busy", times, 1);
    expect(frames).toHaveLength(times.length);
    for (const [i, frame] of frames.entries()) {
      const png = PNG.sync.read(frame);
      expectSquare(png, 2 + i / 10);
      expect(hasText(png)).toBe(i > 0);
    }
  });

  it.each(["loads", "careful"] as const)(
    "holds page time while %s waits for model.txt",
    async (name) => {
      const held: number[] = [];
      const { frames } = await film(name, [0, 1000], 0, async (page) => {
        await page.route("**/model.txt", async (route) => {
          const start = await page.evaluate<number>("performance.now()");
          // Give the browser several render and observer cycles with the request still outstanding.
          for (let i = 0; i < 12; i++) await catchUp(page);
          held.push((await page.evaluate<number>("performance.now()")) - start);
          await route.continue();
        });
      });
      expect(held).toEqual([0]);
      expect(frames).toHaveLength(2);
      for (const [i, frame] of frames.entries()) expectSquare(PNG.sync.read(frame), i);
    },
  );

  it("films a click that loads files the same on a slow network", async () => {
    const times = [0, 250, 1000];
    const quick = await film("loads on a click", times, 1);
    const slow = await film("loads on a click", times, 1, async (page) => {
      await page.route("**/model.txt", async (route) => {
        for (let i = 0; i < 12; i++) await catchUp(page);
        await route.fallback();
      });
    });
    expect(slow).toEqual(quick);
    // How far the teal bar at the bottom reaches: half the slide for each file.
    const bar = quick.frames.map((frame) => {
      const { data, width, height } = PNG.sync.read(frame);
      const row = [...data.subarray(width * (height - 10) * 4, width * (height - 9) * 4)];
      return row.filter((red, i) => i % 4 === 0 && red < 64).length / width;
    });
    expect(bar).toEqual([0.5, 0.5, 1]);
  });

  it("names a file that is still loading after 30 seconds", { timeout: 120_000 }, async () => {
    await expect(
      film("loads", [0], 0, async (page) => {
        await page.route("**/model.txt", () => {});
      }),
    ).rejects.toThrow(/^Still loading http:\/\/\S+\/model\.txt after 30 s\.$/);
  });

  it("names the live shot command when the canvas stays black", { timeout: 120_000 }, async () => {
    const slide = slideWith("black");
    await expect(film("black", [0])).rejects.toThrow(
      `Slide ${slide} drew nothing on its canvas in 10 s of loading. Look at it with decks shot scenes ${slide} --live.`,
    );
  });

  it("reports the slide's render failure", async () => {
    await expect(film("throws", [0])).rejects.toThrow(/Cannot film scenes: .*No model to draw/s);
  });

  it("reports a console error even if the scene draws", async () => {
    await expect(film("complains", [0])).rejects.toThrow(
      "Cannot film scenes: A texture is missing.",
    );
  });
});
