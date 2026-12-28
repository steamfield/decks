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
