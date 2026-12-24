import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, expect, inject, it } from "vitest";

const packageDir = inject("builtPackage");
let dir: string;
let assets: string[];
/** Every stylesheet the page links, in the order it links them, which is the cascade. */
let css: string;

beforeAll(async () => {
  await mkdir(resolve(".tmp"), { recursive: true });
  dir = await mkdtemp(resolve(".tmp/published-theme-"));
  await mkdir(join(dir, "slides"));
  await mkdir(join(dir, "styles"));
  await mkdir(join(dir, "node_modules/@steamfield"), { recursive: true });
  await symlink(packageDir, join(dir, "node_modules/@steamfield/decks"), "dir");
  for (const [file, text] of Object.entries({
    "package.json": '{ "type": "module" }',
    "deck.config.ts": 'export default { title: "Themed deck" };',
    "theme.json": '{ "extends": "spot" }',
    "styles/index.css": ".deck-own-rule { color: var(--od-amber); }",
    "slides/01-first.mdx":
      'import { MotionTemplate } from "@steamfield/decks/kit";\n\n<MotionTemplate template="process-flow" steps={["Read", "Reply"]} />',
  }))
    await writeFile(join(dir, file), text);
  await promisify(execFile)(
    "node",
    [join(packageDir, "dist/cli.js"), "build", ".", "--out", "site"],
    { cwd: dir },
  );
  assets = await readdir(join(dir, "site/assets"));
  const html = await readFile(join(dir, "site/index.html"), "utf8");
  const linked = Array.from(
    html.matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"/g),
    ([, href]) => readFile(join(dir, "site", href ?? ""), "utf8"),
  );
  css = (await Promise.all(linked)).join("\n");
}, 60_000);
afterAll(() => rm(dir, { recursive: true, force: true }));

it("ships only the fonts of the theme the deck names", () => {
  const fonts = assets.filter((file) => file.endsWith(".woff2"));
  expect(fonts.some((file) => file.startsWith("hanken-grotesk-latin"))).toBe(true);
  expect(fonts.filter((file) => /inter|mona/i.test(file))).toEqual([]);
  const faces = Array.from(
    css.matchAll(/@font-face\s*{[^}]*font-family:\s*["']?([^"';]+)/g),
    ([, family]) => family,
  );
  expect(new Set(faces)).toEqual(new Set(["Hanken Grotesk"]));
});

it("orders a template's rules, then the theme's, then the deck's, so a tie goes to the later one", () => {
  // CSS Modules are the only source of a class name shaped like this.
  const templateRules = Array.from(
    css.matchAll(/\._[\w-]+_[a-z0-9]{5}_\d+/g),
    ({ index }) => index,
  );
  const themeRule = css.indexOf("[data-deck-shape=");
  const deckRule = css.indexOf(".deck-own-rule");
  expect(templateRules.length).toBeGreaterThan(0);
  expect(themeRule).toBeGreaterThan(Math.max(...templateRules));
  expect(deckRule).toBeGreaterThan(css.lastIndexOf("[data-deck-shape"));
});
