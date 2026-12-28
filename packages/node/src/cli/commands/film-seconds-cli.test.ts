/** Checks argument handling and the single-sheet output of timed films. */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PNG } from "pngjs";
import { expect, it, onTestFinished } from "vitest";
import { sceneDeck } from "../../dev/scene-decks.test-support";
import { fixture, skipBrowserTests } from "../../dev/server.test-support";
import { runDecks } from "../cli-run.test-support";

async function reject(args: string[], message: string) {
  const { dir } = await fixture(onTestFinished, sceneDeck(["busy"]));
  expect(await runDecks(dir, ["film", dir, ...args])).toEqual({
    code: 1,
    stdout: "",
    stderr: `decks film: ${message}\n`,
  });
}

it.each(["0", "31", "-1", "2.5", "abc"])("rejects --seconds %s", (value) =>
  reject(
    ["1", "--seconds", value],
    `Invalid --seconds "${value}". Use a whole number from 1 to 30.`,
  ),
);

it.each(["all", "back", "video"])("rejects --seconds with --%s", (flag) =>
  reject(
    ["1", "--seconds", "5", `--${flag}`],
    `Cannot combine --seconds and --${flag}. Remove one.`,
  ),
);

it("requires a slide for a timed film", () =>
  reject(["--seconds", "1"], "Pass a slide number with --seconds."));
it("rejects an unknown slide", () =>
  reject(["2", "--seconds", "30"], "Unknown slide 2. Use 1 through 1."));
it("rejects an unknown click", () =>
  reject(["1", "2", "--seconds", "2"], "Slide 1 has 1 clicks, got 2."));

it.skipIf(skipBrowserTests)(
  "films slide 1 directly as one six-frame sheet by default",
  { timeout: 90_000 },
  async () => {
    const { dir } = await fixture(onTestFinished, sceneDeck(["busy"]));
    const out = join(dir, "film.png");
    expect(
      await runDecks(dir, [
        "film",
        dir,
        "1",
        "--seconds",
        "1",
        "--width",
        "480",
        "--height",
        "270",
      ]),
    ).toEqual({
      code: 0,
      stdout: `${out}\n`,
      stderr: "",
    });
    expect(PNG.sync.read(await readFile(out))).toMatchObject({ width: 480, height: 2 * (90 + 24) });
  },
);

// In the full scenes deck this slide is next to one that throws, which fails the whole page.
it.skipIf(skipBrowserTests)(
  "explains how to film a slide without a canvas",
  { timeout: 90_000 },
  async () => {
    const { dir } = await fixture(onTestFinished, sceneDeck(["no canvas"]));
    expect(await runDecks(dir, ["film", dir, "1", "0", "--seconds", "1"])).toEqual({
      code: 1,
      stdout: "",
      stderr: "decks film: Slide 1 has no canvas. Use film without --seconds to film its motion.\n",
    });
  },
);

it.skipIf(skipBrowserTests)(
  "writes the sheet before failing at the first missing frame",
  { timeout: 90_000 },
  async () => {
    const { dir } = await fixture(onTestFinished, sceneDeck(["vanishes"]));
    const out = join(dir, "film.png");
    expect(await runDecks(dir, ["film", ".", "1", "--seconds", "2", "--frames", "5"])).toEqual({
      code: 1,
      stdout: "",
      stderr: `decks film: Slide 1: the canvas left the slide by 500 ms. Sheet: ${out}. The page reported: Wheel stopped. Error: No pin\n`,
    });
    expect(PNG.sync.read(await readFile(out)).width).toBe(1280);
  },
);

it.skipIf(skipBrowserTests)(
  "writes the sheet before failing on a slide that breaks while it is filmed",
  { timeout: 90_000 },
  async () => {
    const { dir } = await fixture(onTestFinished, sceneDeck(["breaks"]));
    const out = join(dir, "film.png");
    expect(await runDecks(dir, ["film", ".", "1", "--seconds", "2", "--frames", "5"])).toEqual({
      code: 1,
      stdout: "",
      stderr: `decks film: Slide 01-first (slides/01-first.mdx) failed to render: The model is gone. That was by 500 ms. Sheet: ${out}.\n`,
    });
    expect(PNG.sync.read(await readFile(out)).width).toBe(1280);
  },
);

it.skipIf(skipBrowserTests)(
  "notes only empty frames, leaving a flat frame alone",
  { timeout: 90_000 },
  async () => {
    const { dir } = await fixture(onTestFinished, sceneDeck(["clears"]));
    expect(await runDecks(dir, ["film", ".", "1", "--seconds", "2", "--frames", "5"])).toEqual({
      code: 0,
      stdout: `note: slide 1: the canvas draws nothing at 500 ms.\n${join(dir, "film.png")}\n`,
      stderr: "",
    });
  },
);
