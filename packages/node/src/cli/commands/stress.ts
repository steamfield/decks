/** Runs a slide's scene under other machines' conditions, and reports it as lines and a sheet for each click. */
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { defineCommand } from "citty";
import type { Browser } from "playwright-core";
import { launchBrowser, MissingChromiumError } from "../../dev/browser";
import { contactSheet } from "../../dev/contact-sheet";
import { DeckError } from "../../dev/errors";
import { build } from "../../dev/server";
import { NoCanvasError, type StressLine, stressSlide } from "../../dev/stress";
import { type StressStep, stressPlan } from "../../dev/stress-plan";
import { scanSlides } from "../../mdx/slides";
import { commandPositionals, wholeNumber } from "../command-args";
import { resolveDeck } from "../registry";

const SHEET_SIZE = { width: 1920, height: 1080 };
// The longest of each, since a line is printed before the next one is known.
const CONDITION_WIDTH = "slow load, still loading".length;
const ANSWER_WIDTH = "skipped".length;

/**
 * Prints a line per picture as it is taken, and writes a sheet for each click.
 * @throws {DeckError} For invalid arguments, a scene that doesn't run, and pictures that failed.
 */
export const stress = defineCommand({
  meta: {
    name: "decks stress",
    description: "Run a slide's scene as it would be on other machines",
  },
  args: {
    all: { type: "boolean", description: "Stress every click of the deck" },
    deck: { type: "positional", required: true, description: "Deck alias or directory" },
    slide: { type: "positional", required: false, description: "Slide to stress, every click" },
    click: { type: "positional", required: false, description: "Stress just this click" },
    out: { type: "string", description: "Sheet path, or directory for several clicks" },
  },
  setup({ rawArgs }) {
    const positionals = commandPositionals(rawArgs, {
      all: { type: "boolean" },
      out: { type: "string" },
    });
    if (positionals.length > 3)
      throw new DeckError(
        `Unexpected argument "${positionals[3]}". Pass a deck, slide and optional click.`,
      );
  },
  async run({ args }) {
    const { deck } = await resolveDeck(args.deck);
    const clicks = (await scanSlides(deck)).map((slide) => slide.meta.clicks);
    const slide = args.slide === undefined ? undefined : wholeNumber(args.slide, "slide", 1);
    const click = args.click === undefined ? undefined : wholeNumber(args.click, "click", 0);
    const plan = stressPlan(clicks, slide, click, args.all ?? false, args.out);
    const browser = await launchBrowser();
    let built: string | undefined;
    try {
      const folder = plan.batch ? plan.out : dirname(plan.out);
      await writing(plan.out, () => mkdir(folder, { recursive: true }));
      built = await mkdtemp(join(tmpdir(), "decks-stress-"));
      await build(deck, { outDir: built, base: "./", ogImage: false });
      const capture = { browser, built, clicks };
      const failed = await stressEach(capture, plan);
      console.log('Look at every picture. "live" only means that the canvas drew something.');
      if (failed) throw new DeckError(failed);
    } finally {
      await browser.close();
      if (built) await rm(built, { recursive: true, force: true });
    }
  },
});

interface Capture {
  readonly browser: Browser;
  readonly built: string;
  readonly clicks: number[];
}

/**
 * Runs every step and returns what failed, a line for each. With several steps, one that fails
 * doesn't stop the rest, and a slide without a canvas is passed over.
 * @throws {DeckError} When there is no scene to stress.
 */
async function stressEach(
  capture: Capture,
  { batch, steps }: ReturnType<typeof stressPlan>,
): Promise<string | undefined> {
  const failures: string[] = [];
  let empty = 0;
  for (const step of steps) {
    let failed: string | undefined;
    try {
      failed = await stressStep(capture, step);
    } catch (cause) {
      if (!batch || !(cause instanceof DeckError) || cause instanceof MissingChromiumError)
        throw cause;
      if (cause instanceof NoCanvasError) {
        console.log(`${labelOf(step)}  has no canvas`);
        empty++;
      } else failed = cause.message;
    }
    if (failed) failures.push(batch ? `${labelOf(step)}: ${failed}` : failed);
  }
  if (empty === steps.length)
    throw new DeckError(
      `None of the ${steps.length} clicks has a canvas, so there is no scene to stress. Use decks shot to look at them.`,
    );
  return failures.join("\n") || undefined;
}

/**
 * Prints a step's lines, writes its sheet, and returns what failed on its pictures.
 * @throws {DeckError} When the slide has no scene, or it doesn't run.
 */
async function stressStep(
  { browser, built, clicks }: Capture,
  step: StressStep,
): Promise<string | undefined> {
  const lines: StressLine[] = [];
  for await (const line of stressSlide(built, step.slide, step.click, clicks)) {
    lines.push(line);
    for (const text of reportLine(labelOf(step), line)) console.log(text);
  }
  const unsure = names(lines.filter(({ answer }) => answer === "check"));
  if (unsure) console.log(`check on the sheet: ${unsure}`);
  const sheet = await drawSheet(browser, lines);
  await writing(step.sheet, () => writeFile(step.sheet, sheet));
  console.log(step.sheet);
  return failuresOf(lines, step.sheet);
}

const labelOf = ({ slide, click }: StressStep) =>
  click ? `slide ${slide} click ${click}` : `slide ${slide}`;

/** @throws {DeckError} When the sheet or its folder can't be written. */
async function writing(out: string, write: () => Promise<unknown>) {
  try {
    await write();
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    throw new DeckError(
      `Cannot write the sheet "${out}": ${reason}. Pass --out with a path you can write to.`,
      undefined,
      undefined,
      { cause },
    );
  }
}

/** The line, aligned with the ones still to come, and its page's errors. */
function reportLine(label: string, line: StressLine): string[] {
  const indent = " ".repeat(label.length + 2);
  return [
    `${label}  ${line.condition.padEnd(CONDITION_WIDTH)}   ${line.answer.padEnd(ANSWER_WIDTH)}  ${notes(line)}`.trimEnd(),
    ...counted(line.uncaught).map((message) => `${indent}uncaught error: ${message}`),
    ...counted(line.logged).map((message) => `${indent}console error: ${message}`),
  ];
}

const notes = ({ fps, detail }: StressLine) =>
  [fps === undefined ? undefined : `${frameRate(fps)} fps`, detail].filter(Boolean).join(", ");

const frameRate = (fps: number) => (fps < 1 ? fps.toFixed(1) : String(Math.round(fps)));

const names = (lines: readonly StressLine[]) => lines.map(({ condition }) => condition).join("; ");

/** Each message once, with how often it came, because a scene can fail again on every frame. */
function counted(messages: readonly string[]): string[] {
  const counts = new Map<string, number>();
  for (const message of messages) counts.set(message, (counts.get(message) ?? 0) + 1);
  return [...counts].map(([message, count]) =>
    count > 1 ? `${message} (${count} times)` : message,
  );
}

async function drawSheet(browser: Browser, lines: readonly StressLine[]): Promise<Buffer> {
  const shown = lines.flatMap(({ picture, ...line }) => (picture ? [{ picture, ...line }] : []));
  const page = await browser.newPage({ viewport: SHEET_SIZE });
  return contactSheet(
    page,
    shown.map(({ picture }) => picture),
    shown.map(({ condition, answer }) => `${condition}: ${answer}`),
  );
}

/** Names the pictures that are blank, and the ones with an error that nothing caught. */
function failuresOf(lines: readonly StressLine[], sheet: string): string | undefined {
  const blank = names(lines.filter(({ answer }) => answer === "blank"));
  const uncaught = names(lines.filter((line) => line.uncaught.length));
  const failures = [
    blank && `Blank: ${blank}.`,
    uncaught && `Errors nothing caught: ${uncaught}.`,
  ].filter(Boolean);
  return failures.length ? `${failures.join(" ")} Sheet: ${sheet}.` : undefined;
}
