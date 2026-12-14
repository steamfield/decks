import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import remarkMath from "remark-math";
import { expect, it, onTestFinished } from "vitest";
import { cli, repoPath } from "../dev/server.test-support";
import { slideRemarkPlugins } from "./math";
import { findMathErrors } from "./math-check";

const plugins = slideRemarkPlugins({ title: "Math deck", math: true });
const file = "slides/01-first.mdx";

it("reports the line and KaTeX's message for each invalid expression, in source order", () => {
  const source =
    "---\ntitle: Maths\n---\n# Heading\n\nFine $$x^2$$ here.\n\nBroken $$\\frac{a$$ here.\n\n$$\n\\sqrt{\n$$";
  const errors = findMathErrors(source, file, plugins);
  expect(errors.map(({ line }) => line)).toEqual([8, 10]);
  expect(errors[0]?.message).toContain("KaTeX parse error");
  expect(errors[0]?.message).toContain("\\frac{a");
});

it("reports nothing for valid expressions", () => {
  expect(
    findMathErrors("$$x^2$$\n\nPrice $4 and $5.\n\n$$\n\\frac{a}{b}\n$$", file, plugins),
  ).toEqual([]);
});

it("checks a paragraph holding only $$...$$ as display math, and inline math as inline", () => {
  // \tag is valid only in display mode.
  expect(findMathErrors("$$x\\tag{1}$$", file, plugins)).toEqual([]);
  expect(findMathErrors("See $$x\\tag{1}$$ above.", file, plugins).map(({ line }) => line)).toEqual(
    [1],
  );
});

it("skips TeX inside speaker notes, which the slide does not render", () => {
  const source = "$$x^2$$\n\n<Notes>\n\nSay $$\\frac{a$$ aloud.\n\n</Notes>\n\n$$\\sqrt{$$";
  expect(findMathErrors(source, file, plugins).map(({ line }) => line)).toEqual([9]);
});

it("finds nothing when the slide has no math syntax enabled", () => {
  expect(findMathErrors("$$\\sqrt$$", file, [])).toEqual([]);
});

it("parses with the plugins it is given", () => {
  expect(
    findMathErrors("$$\\frac{a$$", file, [[remarkMath, { singleDollarTextMath: false }]]),
  ).toHaveLength(1);
});

it("throws the compile error of a slide that does not parse", () => {
  expect(() => findMathErrors("<Step>unclosed", file, plugins)).toThrow(file);
});

async function project(files: Record<string, string>) {
  await mkdir(repoPath(".tmp"), { recursive: true });
  const dir = await mkdtemp(repoPath(".tmp/math-check-"));
  onTestFinished(() => rm(dir, { recursive: true, force: true }));
  for (const [name, contents] of Object.entries(files)) {
    await mkdir(dirname(join(dir, name)), { recursive: true });
    await writeFile(join(dir, name), contents);
  }
  return dir;
}

async function check(slide: string, config = "math: true") {
  const dir = await project({
    "decks.json": JSON.stringify({ q3: { dir: "decks/quarterly" } }),
    "decks/quarterly/deck.config.ts": `export default { title: "Quarterly", ${config} };`,
    "decks/quarterly/slides/01-cover.mdx": slide,
  });
  const process = cli(dir, ["check"]);
  const [code] = await process.exit;
  return { code, ...process.output() };
}

it("decks check prints one line per invalid expression and exits 1", async () => {
  const result = await check("# Maths\n\nBroken $$\\frac{a$$ here.\n\nFine $$x^2$$.");
  expect(result.code).toBe(1);
  const lines = result.stderr.trimEnd().split("\n");
  expect(lines).toHaveLength(1);
  expect(lines[0]).toMatch(
    /^q3: math: decks\/quarterly\/slides\/01-cover\.mdx:3 KaTeX parse error: .*\\frac\{a/,
  );
});

it("decks check passes a deck whose equations are valid", async () => {
  const result = await check("# Maths\n\n$$\n\\frac{a}{b}\n$$");
  expect(result).toMatchObject({ code: 0, stderr: "" });
  expect(result.stdout).toContain("All decks check out.");
});

it("decks check leaves $$ alone in a deck without math", async () => {
  const result = await check("# Maths\n\nBroken $$\\sqrt$$ here.", "");
  expect(result).toMatchObject({ code: 0, stderr: "" });
});
