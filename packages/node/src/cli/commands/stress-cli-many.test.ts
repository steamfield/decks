/** What decks stress reports when it covers several slides or every click of one. */
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { sceneDeck } from "../../dev/scene-decks.test-support";
import { fixture, skipBrowserTests } from "../../dev/server.test-support";
import { runDecks } from "../cli-run.test-support";
import { withoutRates } from "./stress-cli.test-support";

it.skipIf(skipBrowserTests)(
  "stresses a whole deck, past slides without a canvas and a scene that doesn't run",
  { timeout: 240_000 },
  async () => {
    const { dir } = await fixture(onTestFinished, sceneDeck(["no canvas", "black", "careful"]));
    const { code, stdout, stderr } = await runDecks(dir, ["stress", ".", "--all"]);
    const failure =
      "The scene on slide 2 doesn't run on this machine, so there is nothing to compare with. Slide 2 has a canvas that draws a single colour. Run decks shot with --live to see it.";
    expect({ code, stderr }).toEqual({ code: 1, stderr: `decks stress: slide 2: ${failure}\n` });
    const lines = withoutRates(stdout).trimEnd().split("\n");
    expect(lines.slice(0, 2)).toEqual([
      "slide 1  has no canvas",
      "slide 3  normal                     live     N fps",
    ]);
    expect(lines.at(-2)).toBe(join(dir, "stress/03-0.png"));
    expect(await readdir(join(dir, "stress"))).toEqual(["03-0.png"]);
  },
);

it.skipIf(skipBrowserTests)("refuses a slide with no canvas at any click", async () => {
  const { dir } = await fixture(onTestFinished, {
    ...sceneDeck(["no canvas"]),
    "slides/01-first.mdx": "---\nclicks: 1\n---\n# One click",
  });
  const { code, stdout, stderr } = await runDecks(dir, ["stress", ".", "1"]);
  expect({ code, stdout, stderr }).toEqual({
    code: 1,
    stdout: "slide 1  has no canvas\nslide 1 click 1  has no canvas\n",
    stderr:
      "decks stress: None of the 2 clicks has a canvas, so there is no scene to stress. Use decks shot to look at them.\n",
  });
});

it.skipIf(skipBrowserTests)(
  "fails for each canvas that left its slide and skips a measuring canvas",
  { timeout: 90_000 },
  async () => {
    const { dir } = await fixture(
      onTestFinished,
      sceneDeck(["vanishes", "measures", "fails opening"]),
    );
    const { code, stdout, stderr } = await runDecks(dir, ["stress", ".", "--all"]);
    expect({ code, stdout }).toEqual({
      code: 1,
      stdout:
        'slide 2  has no canvas\nLook at every picture. "live" only means that the canvas drew something.\n',
    });
    expect(stderr.split("\n")).toEqual(
      [1, 3]
        .map((n) =>
          expect.stringContaining(
            `Slide ${n} shows a still because the canvas left the slide. Run decks shot with --live to see it. The page reported: Wheel stopped. Error: No pin`,
          ),
        )
        .concat(""),
    );
  },
);
