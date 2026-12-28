import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { sceneDeck } from "../../dev/scene-decks.test-support";
import { fixture, skipBrowserTests } from "../../dev/server.test-support";
import { runDecks } from "../cli-run.test-support";

const size = ["--width", "640", "--height", "360"];

it.skipIf(skipBrowserTests)(
  "--live prints the answer with the picture, and fails with both when the scene is not running",
  { timeout: 90_000 },
  async () => {
    const { dir } = await fixture(onTestFinished, sceneDeck(["careful", "gives up"]));
    const live = await runDecks(dir, ["shot", ".", "1", "--live", ...size]);
    expect(live).toEqual({ code: 0, stdout: `live ${join(dir, "slide-1-c0.png")}\n`, stderr: "" });
    const still = await runDecks(dir, ["shot", ".", "2", "--live", "--out", "two.png", ...size]);
    expect(still).toEqual({
      code: 1,
      stdout: "",
      stderr: `decks shot: still: slide 2 has a canvas that draws nothing, so the picture shows only what is around it. Picture: ${join(dir, "two.png")}.\n`,
    });
    const png = await readFile(join(dir, "two.png"));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([640, 360]);
  },
);

it.skipIf(skipBrowserTests)(
  "--live names what went wrong on the page, whether or not a canvas is running",
  { timeout: 90_000 },
  async () => {
    // A deck mounts the slides either side too, so the two are kept apart.
    const { dir } = await fixture(
      onTestFinished,
      sceneDeck(["complains", "careful", "imports nothing"]),
    );
    expect(await runDecks(dir, ["shot", ".", "1", "--live", ...size])).toEqual({
      code: 1,
      stdout: "",
      stderr: `decks shot: live: slide 1 is running. Picture: ${join(dir, "slide-1-c0.png")}. The page reported: A texture is missing.\n`,
    });
    const missing = await runDecks(dir, ["shot", ".", "3", "--live", ...size]);
    expect(missing).toMatchObject({ code: 1, stdout: "" });
    expect(missing.stderr).toContain("decks shot: Slide 3 has no canvas.");
    expect(missing.stderr).toContain("Failed to fetch dynamically imported module");
  },
);

it.skipIf(skipBrowserTests)(
  "reports each warning once only when the scene fails",
  { timeout: 90_000 },
  async () => {
    const { dir } = await fixture(onTestFinished, sceneDeck(["clears", "fails opening"]));
    expect(await runDecks(dir, ["shot", ".", "1", "--live", ...size])).toEqual({
      code: 0,
      stdout: `live ${join(dir, "slide-1-c0.png")}\n`,
      stderr: "",
    });
    expect(await runDecks(dir, ["shot", ".", "2", "--live", ...size])).toEqual({
      code: 1,
      stdout: "",
      stderr: `decks shot: still: slide 2 shows a still because the canvas left the slide. Picture: ${join(dir, "slide-2-c0.png")}. The page reported: Wheel stopped. Error: No pin\n`,
    });
  },
);
