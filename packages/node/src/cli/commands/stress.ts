/** Runs a slide's scene under other machines' conditions, and reports it as lines and one sheet. */
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { defineCommand } from "citty";
import type { Browser } from "playwright-core";
import { launchBrowser } from "../../dev/browser";
import { contactSheet } from "../../dev/contact-sheet";
import { DeckError } from "../../dev/errors";
import { build } from "../../dev/server";
import { type StressLine, stressSlide } from "../../dev/stress";
import { scanSlides } from "../../mdx/slides";
import { commandPositionals, wholeNumber } from "../command-args";
import { resolveDeck } from "../registry";

const SHEET_SIZE = { width: 1920, height: 1080 };

/**
 * Prints a line per picture and writes the sheet.
 * @throws {DeckError} For invalid arguments, a scene that doesn't run, and pictures that failed.
 */
export const stress = defineCommand({
  meta: {
    name: "decks stress",
    description: "Run a slide's scene as it would be on other machines",
  },
  args: {
    deck: { type: "positional", required: true, description: "Deck alias or directory" },
    slide: { type: "positional", required: true, description: "Slide number" },
    click: { type: "positional", required: false, description: "Click step (default 0)" },
    out: { type: "string", default: "stress.png", description: "Sheet path" },
  },
  setup({ rawArgs }) {
    const positionals = commandPositionals(rawArgs, { out: { type: "string" } });
    if (positionals.length > 3)
      throw new DeckError(
        `Unexpected argument "${positionals[3]}". Pass a deck, slide and optional click.`,
      );
  },
  async run({ args }) {
    const { deck } = await resolveDeck(args.deck);
    const slides = await scanSlides(deck);
    const slide = wholeNumber(args.slide, "slide", 1);
    const click = wholeNumber(args.click ?? "0", "clicks", 0);
    const meta = slides[slide - 1];
    if (!meta) throw new DeckError(`Unknown slide ${slide}. Use 1 through ${slides.length}.`);
    if (click > meta.meta.clicks)
      throw new DeckError(`Slide ${slide} has ${meta.meta.clicks} clicks, got ${click}.`);
    const out = resolve(args.out);
    const browser = await launchBrowser();
    let built: string | undefined;
    try {
      await writing(out, () => mkdir(dirname(out), { recursive: true }));
      built = await mkdtemp(join(tmpdir(), "decks-stress-"));
      await build(deck, { outDir: built, base: "./", ogImage: false });
      const lines = await stressSlide(
        built,
        slide,
        click,
        slides.map((s) => s.meta.clicks),
      );
      const label = click ? `slide ${slide} click ${click}` : `slide ${slide}`;
      for (const text of reportLines(label, lines)) console.log(text);
      const sheet = await drawSheet(browser, lines);
      await writing(out, () => writeFile(out, sheet));
      console.log('Look at every picture. "live" only means that the canvas drew something.');
      console.log(out);
      throwFailures(lines, out);
    } finally {
      await browser.close();
      if (built) await rm(built, { recursive: true, force: true });
    }
  },
});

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

/** The aligned lines, each followed by its page's errors, and then the pictures to look at. */
function reportLines(label: string, lines: readonly StressLine[]): string[] {
  const conditionWidth = Math.max(...lines.map(({ condition }) => condition.length));
  const answerWidth = Math.max(...lines.map(({ answer }) => answer.length));
  const indent = " ".repeat(label.length + 2);
  const report = lines.flatMap((line) => [
    `${label}  ${line.condition.padEnd(conditionWidth)}   ${line.answer.padEnd(answerWidth)}  ${notes(line)}`.trimEnd(),
    ...counted(line.uncaught).map((message) => `${indent}uncaught error: ${message}`),
    ...counted(line.logged).map((message) => `${indent}console error: ${message}`),
  ]);
  const unsure = names(lines.filter(({ answer }) => answer === "check"));
  return unsure ? [...report, `check on the sheet: ${unsure}`] : report;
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

/** @throws {DeckError} When a picture is blank, or an error on a page was never caught. */
function throwFailures(lines: readonly StressLine[], out: string) {
  const blank = names(lines.filter(({ answer }) => answer === "blank"));
  const uncaught = names(lines.filter((line) => line.uncaught.length));
  const failures = [
    blank && `Blank: ${blank}.`,
    uncaught && `Errors nothing caught: ${uncaught}.`,
  ].filter(Boolean);
  if (failures.length) throw new DeckError(`${failures.join(" ")} Sheet: ${out}.`);
}
