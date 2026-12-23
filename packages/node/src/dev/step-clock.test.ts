/** A page that stops, cancels or reverses its own animations keeps control of them. */
import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import { type CaseName, slideOf } from "./capture-decks.test-support";
import { captureStep } from "./film-capture";
import { startOf } from "./play-step";
import { captureFixture, skipBrowserTests } from "./server.test-support";
import { installStepClock } from "./step-clock";

const viewport = { width: 320, height: 180 };

describe.skipIf(skipBrowserTests)("animations the page changes after starting them", () => {
  const open = captureFixture("film");

  /** The span of a case's click, and how white its centre is, 0 to 1, at each of `times`. */
  async function film(name: CaseName, times: number[], back = false) {
    const slide = slideOf(name);
    const clicks = [{ slide, click: 0 } as const, { slide, click: 1 } as const] as const;
    const step = back ? { from: clicks[1], to: clicks[0] } : { from: clicks[0], to: clicks[1] };
    const { page, close } = await open(startOf(step), viewport, installStepClock);
    try {
      const { span, frames } = await captureStep(page, step, times);
      const whites = frames.map((frame) => {
        const { data, width, height } = PNG.sync.read(frame);
        const red = data[(width * (height / 2) + width / 2) * 4] ?? Number.NaN;
        return Number((red / 255).toFixed(1));
      });
      return { span, whites };
    } finally {
      await close();
    }
  }

  it("leaves a loop stopped once a click has cancelled it", async () => {
    expect(await film("stopped-loop", [0])).toEqual({ span: 0, whites: [0] });
  });

  it("ends the motion where the page cancelled it", async () => {
    const { span, whites } = await film("cancelled-fade", [0, 100, 200]);
    expect(span).toBe(200);
    expect(whites).toEqual([0, 0.2, 0]);
  });

  it("carries on from where an animation stands when the page changes its speed", async () => {
    const { span, whites } = await film("slowed-fade", [0, 200, 400, 600]);
    expect(span).toBe(600);
    expect(whites).toEqual([0, 0.5, 0.7, 1]);
  });

  it("runs a reversed animation from its end back to its start", async () => {
    const { span, whites } = await film("reversed-fade", [0, 100, 200, 300], true);
    expect(span).toBe(300);
    expect(whites).toEqual([1, 0.7, 0.3, 0]);
  });
});
