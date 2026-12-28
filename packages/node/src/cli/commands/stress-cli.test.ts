/** The report and sheet that decks stress gives the caller, including when a page fails. */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { sceneDeck } from "../../dev/scene-decks.test-support";
import { fixture, skipBrowserTests } from "../../dev/server.test-support";
import { runDecks } from "../cli-run.test-support";

/**
 * Throws in a phone's window, never answers again once its context is lost, and draws fewer pixels
 * when its window was hidden at first. Its square moves, and it draws with `clear` alone, as the
 * shared scenes do.
 */
const fragile = `import { Loose } from "./Scenes";
const startedHidden = document.hidden;
function draw(gl, seconds) {
  if (innerWidth === 390) throw new Error("No room for the square");
  if (!seconds) {
    gl.canvas.addEventListener("webglcontextlost", () => { for (;;); });
    if (startedHidden) {
      gl.canvas.width = 640;
      gl.canvas.height = 360;
    }
  }
  if (innerWidth === 1920 && gl.canvas.width !== 480) {
    gl.canvas.width = 480;
    gl.canvas.height = 270;
  }
  gl.disable(gl.SCISSOR_TEST);
  gl.clearColor(1, 1, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.SCISSOR_TEST);
  const scale = gl.canvas.width / 1280;
  gl.scissor((20 + ((60 * seconds) % 1180)) * scale, 300 * scale, 80 * scale, 80 * scale);
  gl.clearColor(1, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
}
export const Fragile = () => <Loose draw={draw} />;`;

/** Frame rates belong to the machine, so they are taken out of the lines. */
const withoutRates = (stdout: string) => stdout.replace(/[\d.]+ fps/g, "N fps");

const sheetSize = async (path: string) => {
  const png = await readFile(path);
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
};

it.skipIf(skipBrowserTests)(
  "prints a line for each picture and the sheet it wrote",
  { timeout: 180_000 },
  async () => {
    const { dir } = await fixture(onTestFinished, sceneDeck(["careful after logging"]));
    const { code, stdout, stderr } = await runDecks(dir, ["stress", ".", "1"]);
    expect({ code, stderr, stdout: withoutRates(stdout) }).toEqual({
      code: 0,
      stderr: "",
      stdout: `slide 1  normal                     live     N fps
slide 1  after a press              skipped  nothing comes before the first slide
slide 1  after quick presses        skipped  nothing comes before the first slide
slide 1  hidden, then shown         live     N fps
slide 1  slow load, still loading   live     N fps
slide 1  slow load, loaded          live     N fps
slide 1  on the CPU                 live     N fps
slide 1  no WebGL                   still
         console error: The renderer could not start.
slide 1  context lost               still
slide 1  1920x1080, at once         live     N fps, drawing 1280x720
slide 1  1920x1080                  live     N fps, drawing 1280x720
slide 1  1024x768, at once          live     N fps
slide 1  1024x768                   live     N fps
slide 1  390x844, at once           live     N fps
slide 1  390x844                    live     N fps
${join(dir, "stress.png")}
Look at every picture. "live" only means that the canvas drew something.
`,
    });
    expect(await sheetSize(join(dir, "stress.png"))).toEqual([1920, 1920]);
  },
);

it.skipIf(skipBrowserTests)(
  "reports a deck that does not start without WebGL, and goes on",
  { timeout: 180_000 },
  async () => {
    const { dir } = await fixture(onTestFinished, {
      ...sceneDeck(["no canvas", "loose on white"]),
      "slides/01-first.mdx": "---\nclicks: 2\n---\n# Two clicks before the square",
      "layers/above.tsx": `if (!document.createElement("canvas").getContext("webgl"))
  throw new Error("This deck needs WebGL");
export default () => null;`,
    });
    const { code, stdout, stderr } = await runDecks(dir, ["stress", ".", "2", "0"]);
    expect({ code, stderr }).toEqual({
      code: 1,
      stderr: `decks stress: Blank: no WebGL; context lost. Sheet: ${join(dir, "stress.png")}.\n`,
    });
    const lines = withoutRates(stdout).split("\n");
    expect(lines.slice(1, 3)).toEqual([
      "slide 2  after a press              live     N fps",
      "slide 2  after quick presses        live     N fps",
    ]);
    const failed = lines.findIndex((line) => line.includes("no WebGL"));
    expect(lines[failed]).toBe(
      "slide 2  no WebGL                   blank    the deck did not start: This deck needs WebGL",
    );
    expect(lines.slice(failed + 1).filter((line) => line.startsWith("slide 2"))).toHaveLength(7);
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
      stdout: `slide 2 click 1  normal                     live     N fps
slide 2 click 1  after a press              live     N fps
slide 2 click 1  after quick presses        live     N fps
slide 2 click 1  hidden, then shown         live     N fps, drawing 640x360
slide 2 click 1  slow load, still loading   live     N fps
slide 2 click 1  slow load, loaded          live     N fps
slide 2 click 1  on the CPU                 live     N fps
slide 2 click 1  no WebGL                   check    the canvas draws nothing; look at the sheet
slide 2 click 1  context lost               blank    The page has not answered for 20 s. Something on the slide never finishes, such as a loop in a frame or a physics step.
slide 2 click 1  1920x1080, at once         live     N fps, drawing 480x270
slide 2 click 1  1920x1080                  live     N fps, drawing 480x270
slide 2 click 1  1024x768, at once          live     N fps, drawing 480x270
slide 2 click 1  1024x768                   live     N fps, drawing 480x270
slide 2 click 1  390x844, at once           live     N fps, drawing 480x270, not moving
                 uncaught error: No room for the square
slide 2 click 1  390x844                    live     N fps, drawing 480x270, not moving
check on the sheet: no WebGL
${sheet}
Look at every picture. "live" only means that the canvas drew something.
`,
    });
    expect(await sheetSize(sheet)).toEqual([1920, 1920]);
  },
);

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

it.each([
  [["9"], "Unknown slide 9. Use 1 through 1."],
  [["0"], 'Invalid slide "0". Use a whole number 1 or greater.'],
  [["1", "3"], "Slide 1 has 0 clicks, got 3."],
  [["1", "x"], 'Invalid click "x". Use a whole number 0 or greater.'],
  [["1", "0", "2"], 'Unexpected argument "2". Pass a deck, slide and optional click.'],
  [[], "Pass a slide number or --all."],
  [["1", "--all"], "Cannot combine --all with slide 1. Remove the slide or --all."],
  [
    ["--all", "--out", "sheet.png"],
    'Invalid --out "sheet.png". This writes a sheet for each click, so name a directory.',
  ],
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
