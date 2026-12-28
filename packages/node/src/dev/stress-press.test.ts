/** Opening a click directly and getting there with keys should show the same slide. */
import { describe, expect, inject, it } from "vitest";
import { type SceneName, sceneClicks, slideWith } from "./scene-decks.test-support";
import { skipBrowserTests } from "./server.test-support";
import { stressSlide } from "./stress";

const different = { answer: "check", detail: "doesn't look as it does when opened at this click" };
const live = { answer: "live" };

describe.skipIf(skipBrowserTests)("reaching a click by pressing", { timeout: 300_000 }, () => {
  it.concurrent.for<[SceneName, number, object, object]>([
    ["stuck", 2, different, different],
    ["arrives", 2, live, live],
    ["interrupted", 2, live, different],
    ["late", 0, live, live],
    ["drifts", 2, live, live],
  ])(
    "compares both arrivals with the opened slide for the %s scene",
    async ([name, click, first, quick]) => {
      const lines = await stressSlide(
        inject("captureDecks").scenes,
        slideWith(name),
        click,
        sceneClicks,
      );
      expect(
        lines.slice(1, 3).map(({ condition, answer, detail }) => ({ condition, answer, detail })),
      ).toEqual([
        { condition: "after a press", ...first },
        { condition: "after quick presses", ...quick },
      ]);
    },
  );
});
