/** Runs the fixture scenes through the whole stress report. */
import { describe, expect, inject, it } from "vitest";
import { type SceneName, sceneClicks, slideWith } from "./scene-decks.test-support";
import { skipBrowserTests } from "./server.test-support";
import { type StressLine, stressSlide } from "./stress";

const stressScene = (name: SceneName) =>
  stressSlide(
    inject("captureDecks").scenes,
    slideWith(name),
    name === "loose on white" ? 1 : 0,
    sceneClicks,
  );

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
  "1920x1080, at once": "live",
  "1920x1080": "live",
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

// Side by side, because each run waits out about a minute of conditions.
describe.skipIf(skipBrowserTests)("a scene under every condition", { timeout: 300_000 }, () => {
  it.concurrent.for<[SceneName, Partial<typeof allLive>]>([
    [
      "careful",
      { "slow load, still loading": "still", "no WebGL": "still", "context lost": "still" },
    ],
    ["loose on white", { "no WebGL": nothing, "context lost": lost }],
    [
      "loose on artwork",
      { "no WebGL": "check: the canvas draws nothing; look at the sheet", "context lost": lost },
    ],
    // Its fallback is one line of text. It loads no model, so a slow network doesn't show it.
    ["careful in words", { "no WebGL": "still", "context lost": "still" }],
    [
      "pauses for good",
      { "hidden, then shown": "live: not moving", "no WebGL": nothing, "context lost": lost },
    ],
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
    ["imports", { "slow load, still loading": nothing, "no WebGL": nothing, "context lost": lost }],
    ["loads", { "slow load, still loading": nothing, "no WebGL": nothing, "context lost": lost }],
  ])("%s", async ([name, exceptions]) => {
    const lines = await stressScene(name);
    expect(answers(lines)).toEqual(Object.entries({ ...allLive, ...exceptions }));
    expect(incomplete(lines)).toEqual([]);
  });

  it.concurrent("puts a logged error under the condition that caused it", async () => {
    const lines = await stressScene("careful after logging");
    expect(answers(lines)).toEqual(
      Object.entries({ ...allLive, "no WebGL": "still", "context lost": "still" }),
    );
    expect(lines.filter(({ logged, uncaught }) => logged.length || uncaught.length)).toEqual([
      expect.objectContaining({
        condition: "no WebGL",
        logged: ["The renderer could not start."],
        uncaught: [],
      }),
    ]);
  });

  it.concurrent.for<[SceneName, string]>([
    [
      "black",
      `The scene on slide ${slideWith("black")} doesn't run on this machine, so there is nothing to compare with. Slide ${slideWith("black")} has a canvas that draws a single colour. Run decks shot with --live to see it.`,
    ],
    [
      "no canvas",
      `Slide ${slideWith("no canvas")} has no canvas, so there is no scene to stress. Use decks shot to look at it.`,
    ],
  ])("refuses the slide %s", async ([name, message]) => {
    await expect(stressScene(name)).rejects.toThrow(message);
  });
});
