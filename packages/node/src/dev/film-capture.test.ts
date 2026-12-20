import { join } from "node:path";
import type { Browser } from "playwright-core";
import { PNG } from "pngjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { launchBrowser, openPreviewPage, startPreview } from "./browser";
import { loadDeck } from "./config";
import { captureStep, installFilmClock } from "./film-capture";
import { build } from "./server";
import { fixture, skipBrowserTests } from "./server.test-support";

// One real production build holds every case on its own slide, served by one preview to one
// Chromium. Each measurement and replay opens a fresh page, so its own browser context.
const timeout = 60_000;
const viewport = { width: 320, height: 180 };

// The play view mounts the slides either side of the current one, so every case sits between
// blank slides and never shares the page with another case's components.
const blank = '<div className="field" />';
const oneClick = (body: string) => `---\nclicks: 1\n---\n${body}`;

/** A component that runs authored Web Animations on its slide's first click. */
function scene(name: string, onClick: string, setup = "", background = "black") {
  return `import { useRef, useLayoutEffect } from "react";
import { gsap } from "@react-decks/motion";
import { useSlide, registerSettleProbe } from "@react-decks/runtime";
export function ${name}() {
  const { clicks } = useSlide();
  const ref = useRef(null);
  const saved = useRef(null);
  useLayoutEffect(() => { const ink = ref.current; ${setup} }, []);
  useLayoutEffect(() => {
    if (!clicks) return;
    const ink = ref.current;
    const reveal = (duration, id) => ink.animate([{opacity: 0}, {opacity: 1}], {duration, id, fill: "forwards"});
    ${onClick}
  }, [clicks]);
  return <div className="field" style={{background: clicks ? "${background}" : "black"}}><div ref={ref} className="ink" style={{opacity: 0}} /></div>;
}`;
}

/** A one-click case whose slide shows a `scene` component named after it. */
const sceneCase = (name: string, ...rest: [string, string?, string?]) => ({
  slides: [oneClick(`<${name} />`)],
  component: scene(name, ...rest),
});

/** Each case's slides in order, and the component file they use, named after the case. */
const cases = {
  "css-step": {
    slides: [oneClick('<div className="field"><Step at={1}><div className="ink" /></Step></div>')],
  },
  "gsap-beat": {
    slides: [oneClick('<div className="field"><Beat /></div>')],
    component: `import { useRef } from "react";
import { useTimeline } from "@react-decks/motion";
export function Beat() {
  const ink = useRef(null);
  useTimeline((tl, beat) => { beat(0); tl.fromTo(ink.current, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "none" }); beat(1); });
  return <div className="ink" ref={ink} />;
}`,
  },
  "no-motion": {
    slides: [oneClick("<Panel />")],
    component: `import {useSlide} from "@react-decks/runtime";
export function Panel() {return <div className={useSlide().clicks ? "ink" : "field"} />}`,
  },
  "focused-cut": {
    slides: [
      '---\ntransition: cut\n---\n<div className="field"><input autoFocus aria-label="Answer" /></div>',
      '<div className="ink" />',
    ],
  },
  "second-frame": sceneCase(
    "SecondFrame",
    "requestAnimationFrame(() => requestAnimationFrame(() => reveal(300)));",
  ),
  "late-birth": sceneCase(
    "LateBirth",
    `const remove = registerSettleProbe(() => true);
    setTimeout(() => { reveal(300); remove(); }, 70);`,
  ),
  "finished-tail": sceneCase(
    "FinishedTail",
    "reveal(6000).finished.then(() => reveal(6000, 'tail'));",
  ),
  "released-tween": sceneCase(
    "ReleasedTween",
    "reveal(300).finished.then(() => gsap.to(ink, {x: 100, duration: 0.6}));",
  ),
  "paused-diagram": sceneCase(
    "PausedDiagram",
    "saved.current.play();",
    `
      saved.current = ink.animate([{opacity: 0}, {opacity: 1}], {duration: 600, fill: "forwards"});
      saved.current.pause();
      saved.current.currentTime = 120;`,
  ),
  "grey-reveal": sceneCase("GreyReveal", "reveal(300);", "", "rgb(75, 75, 75)"),
} satisfies Record<string, { slides: string[]; component?: string }>;

type CaseName = keyof typeof cases;

/** The deck's files: an opening blank, then each case's slides followed by a blank. */
function filmDeck() {
  const files: Record<string, string> = {
    "slides/01-first.mdx": blank,
    "styles/index.css":
      ".field { position: absolute; inset: 0; background: black } .ink { position: absolute; inset: 0; background: white }",
  };
  let no = 1;
  for (const [name, entry] of Object.entries(cases)) {
    for (const [index, source] of [...entry.slides, blank].entries()) {
      const label = index === entry.slides.length ? "blank" : `${name}-${index + 1}`;
      files[`slides/${String(++no).padStart(2, "0")}-${label}.mdx`] = source;
    }
    if ("component" in entry) files[`components/${name}.tsx`] = entry.component;
  }
  return files;
}

/** The slide number a case starts on, counted the way `filmDeck` lays them out. */
function slideOf(name: CaseName) {
  let no = 2;
  for (const [key, { slides }] of Object.entries(cases)) {
    if (key === name) return no;
    no += slides.length + 1;
  }
  throw new Error(`No film case named ${name}`);
}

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

describe.skipIf(skipBrowserTests)("film capture", { timeout }, () => {
  let browser: Browser;
  let preview: Awaited<ReturnType<typeof startPreview>>;
  const cleanups: (() => Promise<void>)[] = [];

  beforeAll(async () => {
    const { dir } = await fixture((cleanup) => void cleanups.push(cleanup), filmDeck());
    const out = join(dir, "built");
    await build(await loadDeck(dir), { outDir: out, ogImage: false });
    browser = await launchBrowser();
    cleanups.push(() => browser.close());
    preview = await startPreview(out, "./");
    cleanups.push(preview.close);
  }, timeout);

  afterAll(async () => {
    // Close the preview and browser before the fixture directory goes, and keep going past a
    // failed step so nothing is left running.
    const failures: unknown[] = [];
    for (const cleanup of cleanups.reverse()) await cleanup().catch((e) => failures.push(e));
    if (failures.length) throw new AggregateError(failures, "Film capture cleanup failed");
  });

  /** Measures a case's step once; `pass` replays it on a fresh page. */
  async function film(name: CaseName) {
    const no = slideOf(name);
    const { from, slide, click } =
      name === "focused-cut"
        ? { from: `#/${no}?clicks=0`, slide: no + 1, click: 0 }
        : { from: `#/${no}`, slide: no, click: 1 };
    /** Films the step on a fresh page after `offset` ms of extra startup time. */
    const pass = async (times?: number[], offset = 0) => {
      const capture = await openPreviewPage(browser, preview, from, viewport, installFilmClock);
      try {
        await capture.page.clock.runFor(offset);
        return await captureStep(capture.page, slide, click, times);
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

    it("films a gsap useTimeline beat with the same three-way difference", async () => {
      const { threeFrames } = await film("gsap-beat");
      expectReveal(await threeFrames());
    });

    it("replays a timeline at the same pixels across different page startup times", async () => {
      const { span, pass } = await film("gsap-beat");
      const times = [0, 123, 247, span];
      const a = await pass(times, 3);
      const b = await pass(times, 12);
      // The frames rise from black to white, so equal replays show the same motion.
      const samples = a.frames.map(pixel);
      expect(samples).toEqual([0, expect.any(Number), expect.any(Number), 255]);
      // Equal to itself sorted without repeats: every frame is brighter than the one before.
      expect(samples).toEqual([...new Set(samples)].sort((x, y) => x - y));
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
    });

    it("includes the gsap tween released by a finished browser animation in its span", async () => {
      const { span, pass } = await film("released-tween");
      expect(span).toBe(917);
      expect((await pass(undefined, 320)).span).toBe(span);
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
