/** Runs the fixture scenes through the whole stress report. */
import { describe, expect, it } from "vitest";
import { type SceneName, slideWith } from "./scene-decks.test-support";
import { skipBrowserTests } from "./server.test-support";
import type { StressLine } from "./stress";
import { stressScene } from "./stress.test-support";

const allLive = {
  normal: "live",
  "after a press": "live",
  "after quick presses": "live",
  "hidden, then shown": "live",
  "slow load, still loading": "live",
  "slow load, loaded": "live",
  "on the CPU": "live",
  "no WebGL": "live",
  "context lost": "live",
  "1920x1080, at once": "live: drawing 1280x720",
  "1920x1080": "live: drawing 1280x720",
  "1024x768, at once": "live",
  "1024x768": "live",
  "390x844, at once": "live",
  "390x844": "live",
};

const lost = "blank: the canvas is on the slide with a lost context";
const emptied = "check: the canvas is empty just after the window changes size";
const nothing = "blank: nothing is on the slide";

const answers = (lines: readonly StressLine[]) =>
  lines.map(({ condition, answer, detail }) => [
    condition,
    detail ? `${answer}: ${detail}` : answer,
  ]);

/** The conditions whose line lacks what every line of its answer has to have. */
const incomplete = (lines: readonly StressLine[]) =>
  lines
    .filter(({ answer, picture, fps }) =>
      answer === "skipped" ? picture : !picture || (answer === "live" && !(fps && fps > 0)),
    )
    .map(({ condition }) => condition);

// Side by side, because each run waits out about a minute of conditions. A scene that differs from
// the others under the early conditions only names the last of them, and its run ends there.
describe.skipIf(skipBrowserTests)("a scene under every condition", { timeout: 300_000 }, () => {
  it.concurrent.for<[SceneName, Partial<typeof allLive>, (keyof typeof allLive)?]>([
    [
      "careful",
      { "slow load, still loading": "still", "no WebGL": "still", "context lost": "still" },
    ],
    ["loose on white", { "no WebGL": nothing, "context lost": lost }],
    [
      "loose on artwork",
      { "no WebGL": "check: the canvas draws nothing; look at the sheet", "context lost": lost },
      "context lost",
    ],
    // Its fallback is one line of text. It loads no model, so a slow network doesn't show it.
    ["careful in words", { "no WebGL": "still", "context lost": "still" }, "context lost"],
    ["pauses for good", { "hidden, then shown": "live: not moving" }, "hidden, then shown"],
    [
      "clears on a resize",
      {
        "no WebGL": "check: the canvas draws nothing; look at the sheet",
        "context lost": lost,
        "1920x1080, at once": emptied,
        "1024x768, at once": emptied,
        "390x844, at once": emptied,
      },
    ],
    [
      "2d",
      {
        "no WebGL": "skipped: a 2D canvas doesn't need WebGL",
        "context lost": "skipped: a 2D canvas has no WebGL context to lose",
      },
    ],
    ["imports", { "slow load, still loading": nothing }, "slow load, loaded"],
    ["loads", { "slow load, still loading": nothing }, "slow load, loaded"],
  ])("%s", async ([name, exceptions, until]) => {
    const lines = await stressScene(name, name === "loose on white" ? 1 : 0, until);
    const expected = Object.entries({ ...allLive, ...exceptions });
    const last = expected.findIndex(([condition]) => condition === until);
    expect(answers(lines)).toEqual(until ? expected.slice(0, last + 1) : expected);
    expect(incomplete(lines)).toEqual([]);
  });

  it.concurrent.for<[SceneName, string]>([
    ["covered", "has something covering the whole canvas"],
    [
      "black",
      `The scene on slide ${slideWith("black")} doesn't run on this machine, so there is nothing to compare with. Slide ${slideWith("black")} has a canvas that draws a single colour. Run decks shot with --live to see it.`,
    ],
    [
      "no canvas",
      `Slide ${slideWith("no canvas")} has no canvas, so there is no scene to stress. Use decks shot to look at it.`,
    ],
  ])("refuses the slide %s", async ([name, message]) => {
    await expect(stressScene(name, 0)).rejects.toThrow(message);
  });
});
