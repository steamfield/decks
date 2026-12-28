/** Opening a click directly and getting there with keys should show the same slide. */
import { describe, expect, it } from "vitest";
import type { SceneName } from "./scene-decks.test-support";
import { skipBrowserTests } from "./server.test-support";
import { stressScene } from "./stress.test-support";

const different = { answer: "check", detail: "doesn't look as it does when opened at this click" };
const live = { answer: "live" };

describe.skipIf(skipBrowserTests)("reaching a click by pressing", { timeout: 300_000 }, () => {
  it.concurrent.for<[SceneName, number, object, object]>([
    ["wrong line", 2, different, different],
    ["stuck", 2, different, different],
    ["arrives", 2, live, live],
    ["interrupted", 2, live, different],
    ["late", 0, live, live],
    ["drifts", 2, live, live],
    ["beside a loop", 2, live, live],
  ])(
    "compares both arrivals with the opened slide for the %s scene",
    async ([name, click, first, quick]) => {
      const lines = await stressScene(name, click, "after quick presses");
      expect(
        lines.slice(1, 3).map(({ condition, answer, detail }) => ({ condition, answer, detail })),
      ).toEqual([
        { condition: "after a press", ...first },
        { condition: "after quick presses", ...quick },
      ]);
    },
  );
});
