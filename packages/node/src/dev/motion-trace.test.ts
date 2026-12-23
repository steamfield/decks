/** Page observations on the same clock film uses. */
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { resolveDeck } from "../cli/registry";
import { launchBrowser, openBuiltPage } from "./browser";
import { motionFindings } from "./motion-findings";
import { traceStep } from "./motion-trace";
import { installStepClock, startOf } from "./play-step";
import { build } from "./server";
import { fixture, skipBrowserTests } from "./server.test-support";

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
