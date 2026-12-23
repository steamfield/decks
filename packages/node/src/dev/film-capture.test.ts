import type { Page } from "playwright-core";
import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import { waitForCapture } from "./browser";
import { type CaseName, slideOf } from "./capture-decks.test-support";
import { captureStep } from "./film-capture";
import { installStepClock, type Step, startOf } from "./play-step";
import { captureFixture, skipBrowserTests } from "./server.test-support";

const viewport = { width: 320, height: 180 };

function pixel(frame: Buffer) {
  const { data, width, height } = PNG.sync.read(frame);
  const red = data[(width * (height / 2) + width / 2) * 4];
  if (red === undefined) throw new Error(`No centre pixel in a ${width}x${height} frame`);
  return red;
}

function expectReveal(frames: Buffer[]) {
  const samples = frames.map(pixel);
  expect(samples).toHaveLength(3);
  expect(samples[0]).toBe(0);
  expect(samples[2]).toBe(255);
  expect(samples[1]).toBeGreaterThan(0);
  expect(samples[1]).toBeLessThan(255);
}

describe.skipIf(skipBrowserTests)("film capture", () => {
  const open = captureFixture("film");

  /** Measures a case's step once; `pass` replays it on a fresh page. */
  async function film(name: CaseName) {
    const no = slideOf(name);
    const step: Step = {
      from: { slide: no, click: 0 },
      to: name === "focused-cut" ? { slide: no + 1, click: 0 } : { slide: no, click: 1 },
    };
    /** Films the step on a fresh page after `offset` ms of extra startup time. */
    const pass = async (times?: number[], offset = 0) => {
      const capture = await open(startOf(step), viewport, installStepClock);
      try {
        await capture.page.clock.runFor(offset);
        return await captureStep(capture.page, step, times);
      } finally {
        await capture.close();
      }
    };
    const { span } = await pass();
    /** The second pass, sampling the start, middle and end of the measured span. */
    const threeFrames = async () => (await pass([0, Math.round(span / 2), span])).frames;
    return { span, threeFrames, pass };
  }

  describe("controlled step capture", () => {
    it("films a CSS step reveal on a click with the same three-way difference", async () => {
      const { threeFrames } = await film("css-step");
      expectReveal(await threeFrames());
    });

    it("replays a timeline at the same pixels across different page startup times", async () => {
      const { span, pass } = await film("gsap-beat");
      const times = [0, 123, 247, Math.round(span / 2), span];
      const a = await pass(times, 3);
      const b = await pass(times, 12);
      // The frames rise from black to white, so equal replays show the same motion.
      const samples = a.frames.map(pixel);
      expect(samples).toEqual([0, expect.any(Number), expect.any(Number), expect.any(Number), 255]);
      expect(samples[1]).toBeGreaterThan(0);
      expect(samples[2]).toBeGreaterThan(samples[1] ?? 0);
      expect(samples[3]).toBeGreaterThan(samples[2] ?? 0);
      expect(samples[3]).toBeLessThan(255);
      expect(b.frames).toEqual(a.frames);
    });

    it("a step with no motion gives a span of 0 and identical frames, and succeeds", async () => {
      const { span, threeFrames } = await film("no-motion");
      const frames = await threeFrames();
      expect(frames.map(pixel)).toEqual([255, 255, 255]);
      expect(span).toBe(0);
      expect(frames[1]).toEqual(frames[0]);
      expect(frames[2]).toEqual(frames[0]);
    });

    it("a cut from a slide with a focused input gives a span of 0 and shows the destination", async () => {
      const { span, threeFrames } = await film("focused-cut");
      expect(span).toBe(0);
      expect((await threeFrames()).map(pixel)).toEqual([255, 255, 255]);
    });
  });

  describe("authored Web Animations", () => {
    it("includes a reveal that starts on the second animation frame", async () => {
      const { threeFrames } = await film("second-frame");
      expectReveal(await threeFrames());
    });

    it("keeps animation birth on the same tick when a sample falls before it", async () => {
      const { span, pass } = await film("late-birth");
      const normal = await pass([0, 140, span]);
      const extra = await pass([0, 71, 140, span]);
      // The 140 ms frame is mid-reveal, so the match below compares motion, not two end frames.
      const [, middle] = normal.frames.map(pixel);
      expect(middle).toBeGreaterThan(0);
      expect(middle).toBeLessThan(255);
      expect(extra.frames[2]).toEqual(normal.frames[1]);
      expect(extra.span).toBe(normal.span);
    });

    it("counts motion started by an animation's finished promise against the same ten seconds", async () => {
      await expect(film("finished-tail")).rejects.toThrow(
        `slide ${slideOf("finished-tail")} click 1 did not settle within 10 s of motion; still busy: tail`,
      );
      // Ten seconds of motion paint 600 frames in each pass.
    }, 30_000);

    it("includes the gsap tween released by a finished browser animation in its span", async () => {
      const { span, pass } = await film("released-tween");
      expect(span).toBe(917);
      expect((await pass(undefined, 320)).span).toBe(span);
    });

    it("holds a transition shorter than a real frame until its tick", async () => {
      expect((await film("brief-fade")).span).toBe(10);
    });

    it("gives a fade retargeted on every frame one span, however often the page paints", async () => {
      const { span, pass } = await film("retargeted-fade");
      const painted = await pass([...Array.from({ length: 30 }, (_, i) => i * 17), span]);
      expect(painted.span).toBe(span);
    });

    it("resumes a diagram from its authored pause and films only the remaining duration", async () => {
      const { threeFrames, span } = await film("paused-diagram");
      expect(span).toBe(480);
      // Opacity resumes at 120 / 600 and samples 360 / 600 and 600 / 600: white over black.
      expect((await threeFrames()).map(pixel)).toEqual([51, 153, 255]);
    });

    it("shows the click's immediate paint at zero while its reveal begins", async () => {
      const { threeFrames } = await film("grey-reveal");
      // The grey background at zero, then white ink at half and full opacity over it.
      expect((await threeFrames()).map(pixel)).toEqual([75, 165, 255]);
    });

    it("reports different measurement and capture spans before labelling a sheet", async () => {
      const { pass } = await film("grey-reveal");
      await expect(pass([0, 150, 450])).rejects.toThrow(
        `slide ${slideOf("grey-reveal")} click 1 measured 450 ms in the first pass and 300 ms in the second pass.`,
      );
    });
  });
});

/** Resolves once the capture has stopped the page's clock, which only a wait for images does. */
async function clockStopped(page: Page) {
  let last: number | undefined;
  for (let same = 0; same < 50; ) {
    const [now, busy] = await page.evaluate<[number, boolean]>(
      `[performance.now(), document.documentElement.hasAttribute("data-deck-transition") ||
        window.__deck.busy().length > 0 || !window.__deck.loadingImages().length]`,
    );
    same = !busy && now === last ? same + 1 : 0;
    last = now;
  }
}

/** Answers the fixture's image at once, or only when the capture is waiting for nothing else. */
async function serveImage(page: Page, hold: boolean) {
  await page.route("**/slow.svg", async (route) => {
    if (hold) await clockStopped(page);
    await route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg"/>',
    });
  });
}

describe.skipIf(skipBrowserTests)("slide entrances", () => {
  const open = captureFixture("film");

  it("waits for a slow image on the slide before the filmed step", async () => {
    const slide = slideOf("cut") + 1;
    async function pass(hold: boolean) {
      const { page, close } = await open(`#/${slide - 1}`, viewport, installStepClock);
      try {
        await serveImage(page, hold);
        await page.evaluate(`location.hash = "#/${slide}"`);
        return (
          await captureStep(page, {
            from: { slide, click: 0 },
            to: { slide: slide + 1, click: 0 },
          })
        ).span;
      } finally {
        await close();
      }
    }
    expect(await pass(true)).toBe(await pass(false));
  });

  for (const transition of ["push", "fade", "cut"] as const) {
    it(`films the same span across startup offsets and slow images with ${transition}`, async () => {
      const from = slideOf(transition);
      const step = { from: { slide: from, click: 0 }, to: { slide: from + 1, click: 0 } };
      async function pass(offset: number, span?: number) {
        const capture = await open(startOf(step), viewport, installStepClock);
        const { page } = capture;
        try {
          await serveImage(page, offset > 0);
          await page.clock.runFor(offset);
          return (await captureStep(page, step, span === undefined ? undefined : [0, span])).span;
        } finally {
          await capture.close();
        }
      }
      const span = await pass(0);
      expect(span).toBeGreaterThan(transition === "cut" ? 500 : 700);
      expect(await pass(7, span)).toBe(span);
      expect(await pass(320, span)).toBe(span);
    });
  }
});

describe.skipIf(skipBrowserTests)("a capture that gives up", () => {
  const open = captureFixture("film");

  it("names the image it was waiting for", async () => {
    const { page, close } = await open("#/1", viewport);
    try {
      await page.route("**/slow.svg", () => {});
      const request = page.waitForRequest("**/slow.svg");
      await page.evaluate(`location.hash = "#/${slideOf("cut") + 1}"`);
      await request;
      await expect(waitForCapture(page, 1000)).rejects.toThrow(/Still busy: .*loading .*slow\.svg/);
    } finally {
      await close();
    }
  });
});
