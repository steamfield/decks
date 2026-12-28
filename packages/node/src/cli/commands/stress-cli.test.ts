import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { sceneDeck } from "../../dev/scene-decks.test-support";
import { fixture, skipBrowserTests } from "../../dev/server.test-support";
import { runDecks } from "../cli-run.test-support";

/**
 * Throws in a phone's window, and never answers again once its context is lost. Its square moves,
 * and it draws with `clear` alone, as the shared scenes do.
 */
const fragile = `import { Loose } from "./Scenes";
function draw(gl, seconds) {
  if (innerWidth === 390) throw new Error("No room for the square");
  if (!seconds) gl.canvas.addEventListener("webglcontextlost", () => { for (;;); });
  gl.disable(gl.SCISSOR_TEST);
  gl.clearColor(1, 1, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(20 + 60 * seconds, 300, 80, 80);
  gl.clearColor(1, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
}
export const Fragile = () => <Loose draw={draw} />;`;

/** Frame rates belong to the machine, so they are taken out of the lines. */
const withoutRates = (stdout: string) => stdout.replace(/[\d.]+ fps/g, "N fps");

const pngWidth = async (path: string) => (await readFile(path)).readUInt32BE(16);

it.skipIf(skipBrowserTests)(
  "prints a line for each picture and the sheet it wrote",
  { timeout: 180_000 },
  async () => {
    const { dir } = await fixture(onTestFinished, sceneDeck(["careful after logging"]));
    const { code, stdout, stderr } = await runDecks(dir, ["stress", ".", "1"]);
    expect({ code, stderr, stdout: withoutRates(stdout) }).toEqual({
      code: 0,
      stderr: "",
      stdout: `slide 1  normal                     live   N fps
slide 1  hidden, then shown         live   N fps
slide 1  slow load, still loading   live   N fps
slide 1  slow load, loaded          live   N fps
slide 1  on the CPU                 live   N fps
slide 1  no WebGL                   still
         console error: The renderer could not start.
slide 1  context lost               still
slide 1  1920x1080, at once         live   N fps
slide 1  1920x1080                  live   N fps
slide 1  1024x768, at once          live   N fps
slide 1  1024x768                   live   N fps
slide 1  390x844, at once           live   N fps
slide 1  390x844                    live   N fps
${join(dir, "stress.png")}
`,
    });
    expect(await pngWidth(join(dir, "stress.png"))).toBe(1920);
  },
);

it.skipIf(skipBrowserTests)(
  "reports a deck that does not start without WebGL, and goes on",
  { timeout: 180_000 },
  async () => {
    const { dir } = await fixture(onTestFinished, {
      ...sceneDeck(["loose on white"]),
      "layers/above.tsx": `if (!document.createElement("canvas").getContext("webgl"))
  throw new Error("This deck needs WebGL");
export default () => null;`,
    });
    const { code, stdout, stderr } = await runDecks(dir, ["stress", ".", "1"]);
    expect({ code, stderr }).toEqual({
      code: 1,
      stderr: `decks stress: Blank: no WebGL; context lost. Sheet: ${join(dir, "stress.png")}.\n`,
    });
    const lines = stdout.split("\n");
    const failed = lines.findIndex((line) => line.includes("no WebGL"));
    expect(lines[failed]).toBe(
      "slide 1  no WebGL                   blank  the deck did not start: This deck needs WebGL",
    );
    expect(lines.slice(failed + 1).filter((line) => line.startsWith("slide 1"))).toHaveLength(7);
  },
);

it.skipIf(skipBrowserTests)(
  "goes on after a page that hangs or throws, writes the sheet, and then fails naming the pictures",
  { timeout: 240_000 },
  async () => {
    const { dir } = await fixture(onTestFinished, {
      ...sceneDeck(["careful"]),
      "components/Fragile.tsx": fragile,
      "slides/02-fragile.mdx":
        "---\nclicks: 1\n---\n<Artwork />\n\n<Fragile />\n\n<Step at={1}>Now</Step>",
    });
    const sheet = join(dir, "sheets/fragile.png");
    const args = ["stress", ".", "2", "1", "--out", "sheets/fragile.png"];
    const { code, stdout, stderr } = await runDecks(dir, args);
    expect({ code, stderr, stdout: withoutRates(stdout) }).toEqual({
      code: 1,
      stderr: `decks stress: Blank: context lost. Errors nothing caught: 390x844, at once. Sheet: ${sheet}.\n`,
      stdout: `slide 2 click 1  normal                     live   N fps
slide 2 click 1  hidden, then shown         live   N fps
slide 2 click 1  slow load, still loading   live   N fps
slide 2 click 1  slow load, loaded          live   N fps
slide 2 click 1  on the CPU                 live   N fps
slide 2 click 1  no WebGL                   check  the canvas draws nothing; look at the sheet
slide 2 click 1  context lost               blank  The page has not answered for 20 s. Something on the slide never finishes, such as a loop in a frame or a physics step.
slide 2 click 1  1920x1080, at once         live   N fps
slide 2 click 1  1920x1080                  live   N fps
slide 2 click 1  1024x768, at once          live   N fps
slide 2 click 1  1024x768                   live   N fps
slide 2 click 1  390x844, at once           live   N fps, not moving
                 uncaught error: No room for the square
slide 2 click 1  390x844                    live   N fps, not moving
check on the sheet: no WebGL
${sheet}
`,
    });
    expect(await pngWidth(sheet)).toBe(1920);
  },
);

it.each([
  [["9"], "Unknown slide 9. Use 1 through 1."],
  [["0"], 'Invalid slide "0". Use a whole number 1 or greater.'],
  [["1", "3"], "Slide 1 has 0 clicks, got 3."],
  [["1", "x"], 'Invalid clicks "x". Use a whole number 0 or greater.'],
  [["1", "0", "2"], 'Unexpected argument "2". Pass a deck, slide and optional click.'],
  [["1", "--sizes", "4"], "Unknown option '--sizes'"],
])("refuses %j", async (args, message) => {
  const { dir } = await fixture(onTestFinished);
  const { code, stdout, stderr } = await runDecks(dir, ["stress", ".", ...args]);
  expect({ code, stdout }).toEqual({ code: 1, stdout: "" });
  expect(stderr).toMatch(/^decks stress: /);
  expect(stderr).toContain(message);
});

it.skipIf(skipBrowserTests)("refuses a sheet path it can't write to", async () => {
  const { dir } = await fixture(onTestFinished, { "sheets/readme.txt": "in the way" });
  const out = "sheets/readme.txt/stress.png";
  const { code, stdout, stderr } = await runDecks(dir, ["stress", ".", "1", "--out", out]);
  expect({ code, stdout }).toEqual({ code: 1, stdout: "" });
  expect(stderr).toContain(`decks stress: Cannot write the sheet "${join(dir, out)}": `);
});
