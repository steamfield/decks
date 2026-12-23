/** Page observations on the same clock film uses. */
import { join } from "node:path";
import type { Browser } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from "vitest";
import { resolveDeck } from "../cli/registry";
import { launchBrowser, openBuiltPage, openPreviewPage, startPreview } from "./browser";
import { motionFindings } from "./motion-findings";
import { traceStep } from "./motion-trace";
import { type Step, startOf } from "./play-step";
import { build } from "./server";
import { fixture, serveImage, skipBrowserTests } from "./server.test-support";
import { installStepClock } from "./step-clock";

it.skipIf(skipBrowserTests)(
  "samples vertical WAAPI travel, readable overlap and canvas while ignoring the credit",
  { timeout: 90000 },
  async () => {
    const { dir } = await fixture(onTestFinished, {
      "slides/01-first.mdx": "---\nclicks: 1\n---\n<Moving />",
      "components/Moving.tsx": `
 import {useSlide} from "@steamfield/decks";
 import {useLayoutEffect,useRef} from "react";
 export function Moving(){
 const {clicks}=useSlide();
 const ref=useRef(null);
 const canvas=useRef(null);
 useLayoutEffect(()=>{
 const ctx=canvas.current.getContext("2d");
 const frame=requestAnimationFrame(()=>ctx.fillRect(0,0,clicks*20,20));
 if(clicks) ref.current.animate([{transform:"translateY(0)"},{transform:"translateY(160px)"}],{duration:400,fill:"both"});
 return ()=>cancelAnimationFrame(frame);
 },[clicks]);
 const style={position:"absolute",left:200,top:200,fontSize:60};
 return <><div ref={ref} style={style}>Moving title</div>
 <div style={{...style,top:300}}>Fixed title</div>
 <div data-deck-layer="credit" style={{...style,left:clicks*100}}>Credit</div>
 <svg width={100} height={100}>
 <defs><clipPath id="reveal"><circle r={clicks?40:0}/></clipPath></defs>
 <g clipPath="url(#reveal)"><rect width={80} height={80}/></g></svg>
 <div style={{...style,clipPath:"inset(50%)"}}>Hidden title</div>
 <div style={{...style,opacity:0.14}}>Faint title</div>
 <div style={{...style,top:500}}>Copy</div>
 <div style={{...style,top:500}}>Copy</div>
 <canvas ref={canvas} width={50} height={50}/></>;
 }`,
    });
    const { deck } = await resolveDeck(dir);
    const out = join(dir, "dist");
    await build(deck, { outDir: out, base: "./", ogImage: false });
    const browser = await launchBrowser();
    try {
      const step = { from: { slide: 1, click: 0 }, to: { slide: 1, click: 1 } };
      const capture = await openBuiltPage(
        browser,
        out,
        "./",
        startOf(step),
        undefined,
        installStepClock,
      );
      try {
        const trace = await traceStep(capture.page, step);
        expect(trace.surfaces).toEqual([expect.stringContaining("canvas")]);
        expect(trace.tracks.map((t) => t.label)).toEqual([
          expect.stringContaining("Moving title"),
          expect.stringContaining("g #"),
        ]);
        expect(trace.tracks[0]?.path.map((p) => p.y)).toEqual(expect.arrayContaining([200, 360]));
        expect(trace.tracks[1]?.path.map((p) => p.clip)).toEqual([
          expect.stringContaining('r="0"'),
          expect.stringContaining('r="40"'),
        ]);
        expect(motionFindings(trace).map((f) => f.kind)).toEqual(["overlap"]);
      } finally {
        await capture.close();
      }
    } finally {
      await browser.close();
    }
  },
);

describe.skipIf(skipBrowserTests)("a deck's own timing", () => {
  let browser: Browser;
  let preview: Awaited<ReturnType<typeof startPreview>>;
  const cleanups: (() => Promise<void>)[] = [];
  beforeAll(async () => {
    const { dir } = await fixture((cleanup) => cleanups.push(cleanup), {
      "setup.ts": `
        import {defineTransition} from "@steamfield/decks";
        defineTransition("overprint", ({from,to,restore})=>{
          const old=from.pieces[0].el, next=to.pieces[0].el;
          restore(old,["opacity"]);
          restore(next,["opacity"]);
          return {durationMs:400,seek(ms){
            old.style.opacity=1-ms/400;
            next.style.opacity=ms/400;
          },dispose(){}};
        });
        defineTransition("swap", ({from,to,restore})=>{
          const old=from.pieces[0].el, next=to.pieces[0].el;
          restore(old,["clip-path"]);
          restore(next,["clip-path"]);
          return {durationMs:400,seek(ms){
            if(from.root.dataset.deckSlide==="5"){
              old.style.clipPath=ms<192?"inset(0 0 50%)":"inset(0 0 100%)";
              next.style.clipPath=ms<192?"inset(80px 0 0)":"inset(40px 0 0)";
            }
          },dispose(){}};
        });
        defineTransition("filtered", ({from,to,restore})=>{
          const old=from.pieces[0].el, next=to.pieces[0].el;
          restore(old,["filter"]);
          restore(next,["filter"]);
          return {durationMs:400,seek(ms){
            old.style.filter=ms<192?"opacity(0.5)":"opacity(0.00001)";
            next.style.filter=ms<192?"opacity(0)":"opacity(0.5)";
          },dispose(){}};
        });`,
      ...Object.fromEntries(
        [5, 6, 7, 8].map((n) => [
          `slides/0${n}-mask.mdx`,
          `---\ntransition: swap\n---\n<div style={{height:80,transform:'scale(0.5)',transformOrigin:'top left',fontSize:60,lineHeight:'80px'}}><span>${n % 2 ? "Exit" : "Entry"}</span></div>`,
        ]),
      ),
      "slides/03-left.mdx": "---\ntransition: overprint\n---\n# Leaving",
      "slides/04-right.mdx": "# Arriving",
      "slides/09-out.mdx": "---\ntransition: filtered\n---\n# Outgoing",
      "slides/10-in.mdx": "# Incoming",
      "slides/01-first.mdx": "<Opening />",
      "slides/02-beat.mdx": "---\nclicks: 1\n---\n<Beat />",
      "components/Opening.tsx": `
        import { useSlide } from "@steamfield/decks";
        import { useLayoutEffect, useRef } from "react";
        export function Opening() {
          const { isActive } = useSlide();
          const title = useRef(null);
          useLayoutEffect(() => {
            title.current.animate([{ transform: "translateY(90px)" }, { transform: "none" }], 10);
          }, []);
          return <><h1 ref={title}>Opening</h1>{isActive && <img alt="" src="/slow.svg" />}</>;
        }`,
      "components/Beat.tsx": `
        import { useTimeline } from "@steamfield/decks/motion";
        import { useRef } from "react";
        export function Beat() {
          const bar = useRef(null);
          useTimeline((tl, beat) => {
            beat(0);
            tl.fromTo(bar.current, { x: 0 }, { x: 400, duration: 0.6 });
            beat(1);
          });
          return <h1 ref={bar}>Beat</h1>;
        }`,
    });
    const { deck } = await resolveDeck(dir);
    const out = join(dir, "dist");
    await build(deck, { outDir: out, base: "./", ogImage: false });
    preview = await startPreview(out, "./");
    cleanups.push(preview.close);
    browser = await launchBrowser();
    cleanups.push(() => browser.close());
  }, 60_000);
  afterAll(async () => {
    for (const cleanup of cleanups.reverse()) await cleanup();
  });

  async function trace(step: Step, holdImage = false) {
    const capture = await openPreviewPage(
      browser,
      preview,
      startOf(step),
      undefined,
      async (page) => {
        await serveImage(page, holdImage);
        await installStepClock(page);
      },
    );
    try {
      return await traceStep(capture.page, step);
    } finally {
      await capture.close();
    }
  }

  it.each([
    ["at once", false],
    ["late", true],
  ])("sees an opening shorter than a frame when its image loads %s", async (_, hold) => {
    const opening = { slide: 1, click: 0 };
    const { span, tracks } = await trace({ from: opening, to: opening }, hold);
    expect(span).toBe(10);
    expect(tracks).toContainEqual(
      expect.objectContaining({ label: expect.stringContaining("Opening"), start: 17, stop: 17 }),
    );
  });

  it("samples both slides throughout a live change on the film clock", async () => {
    const step = { from: { slide: 3, click: 0 }, to: { slide: 4, click: 0 } };
    const result = await trace(step);
    expect(result.transition).toBe("live");
    expect(result.span).toBe(400);
    expect(result.tracks.find((t) => t.label.includes("Leaving"))?.stop).toBe(400);
    expect(motionFindings(result)).toContainEqual(expect.objectContaining({ kind: "overlap" }));
  }, 15000);

  it.each([5, 7])(
    "counts only the visible part of scaled lines swapping from slide %i",
    async (slide) => {
      const result = await trace({ from: { slide, click: 0 }, to: { slide: slide + 1, click: 0 } });
      expect(result.overlaps.length).toBe(slide === 5 ? 0 : 1);
      const word = result.tracks.find((track) => track.label.includes("Entry"));
      expect(word?.start).toBe(slide === 5 ? 200 : 0);
    },
  );

  it("counts text hidden by an opacity filter as gone", async () => {
    const result = await trace({ from: { slide: 9, click: 0 }, to: { slide: 10, click: 0 } });
    expect(result.transition).toBe("live");
    expect(result.overlaps).toEqual([]);
    expect(result.tracks.find((t) => t.label.includes("Incoming"))?.start).toBe(200);
  });

  it("accepts a timeline beat played back at the framework's own limit", async () => {
    const back = await trace({ from: { slide: 2, click: 1 }, to: { slide: 2, click: 0 } });
    expect(back.tracks).toHaveLength(1);
    expect(motionFindings(back)).toEqual([]);
  });
});
