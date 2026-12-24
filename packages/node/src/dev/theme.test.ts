import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from "vitest";
import { build, dev, loadDeck } from "../index";
import { launchBrowser, startPreview } from "./browser";
import { fixture, skipBrowserTests } from "./server.test-support";

const spotDeck = (files: Record<string, string> = {}) =>
  fixture(onTestFinished, { "theme.json": '{ "extends": "spot" }', ...files });

describe("the theme a deck names", () => {
  it("is the one theme.json extends", async () => {
    const { dir } = await spotDeck();
    expect((await loadDeck(dir)).theme).toBe("spot");
  });

  it.each<{ label: string; files: Record<string, string> }>([
    { label: "has no theme.json", files: {} },
    { label: "extends nothing", files: { "theme.json": '{ "brand": { "name": "Acme" } }' } },
    { label: "extends classic", files: { "theme.json": '{ "extends": "classic" }' } },
  ])("is none when the deck $label, and the kit's stylesheet stays allowed", async ({ files }) => {
    const { dir } = await fixture(onTestFinished, {
      "styles/index.css": '@import "@steamfield/decks/kit/styles.css";',
      ...files,
    });
    expect((await loadDeck(dir)).theme).toBeUndefined();
  });

  it.each([
    {
      label: "a name with the wrong case",
      json: '{ "extends": "Spot" }',
      message: 'theme.json: no theme is named "Spot". Themes: spot, planes, classic.',
    },
    {
      label: "a number",
      json: '{ "extends": 3 }',
      message:
        "theme.json: extends must be the name of a theme, got 3. Themes: spot, planes, classic.",
    },
    {
      label: "an empty file",
      json: "",
      message: "theme.json: not valid JSON: Unexpected end of JSON input.",
    },
    {
      label: "a trailing comma",
      json: '{ "extends": "spot", }',
      message: "theme.json: not valid JSON: Expected double-quoted property name",
    },
    {
      label: "an array",
      json: "[]",
      message: "theme.json: must hold a JSON object, got an array.",
    },
  ])("fails naming the file and the value for $label", async ({ json, message }) => {
    const { dir } = await fixture(onTestFinished, { "theme.json": json });
    await expect(loadDeck(dir)).rejects.toThrow(message);
  });
});

describe("the kit's stylesheet in a themed deck", () => {
  it.each([
    { label: "double quotes", css: '@import "@steamfield/decks/kit/styles.css";', at: "1:1" },
    { label: "single quotes", css: "@import '@steamfield/decks/kit/styles.css';", at: "1:1" },
    { label: "url()", css: "@import url(@steamfield/decks/kit/styles.css);", at: "1:1" },
    {
      label: "a comment above and a rule before it",
      css: '/* Deck\n   styles */\n@charset "utf-8"; @import url("@steamfield/decks/kit/styles.css") layer(kit);',
      at: "3:19",
    },
  ])("is refused at its line when imported with $label", async ({ css, at }) => {
    const { dir } = await spotDeck({ "styles/index.css": css });
    await expect(loadDeck(dir)).rejects.toThrow(
      `styles/index.css:${at}: delete this import of @steamfield/decks/kit/styles.css.`,
    );
  });

  it("may be named in a comment", async () => {
    const { dir } = await spotDeck({
      "styles/index.css":
        '/* @import "@steamfield/decks/kit/styles.css"; */\nh1::before { content: "/*"; }',
    });
    expect((await loadDeck(dir)).theme).toBe("spot");
  });
});

describe.skipIf(skipBrowserTests)("a themed deck in a browser", { timeout: 120_000 }, () => {
  let browser: Awaited<ReturnType<typeof launchBrowser>>;
  beforeAll(async () => {
    browser = await launchBrowser();
  });
  afterAll(() => browser?.close());

  const badTokens = '{ "extends": "spot", "data": { "bar": "4px" } }';
  const failure =
    "The deck failed to start: theme: data.bar is not a data key (expected one of accent, neutral,";

  /** A page that may fail to start, which the capture helpers would turn into an error. */
  async function openPage(url: string) {
    const page = await browser.newPage();
    onTestFinished(() => page.close());
    await page.goto(url);
    return page;
  }
  async function openBuild(dir: string) {
    const outDir = join(dir, "site");
    await mkdir(outDir, { recursive: true });
    await build(await loadDeck(dir), { outDir, ogImage: false });
    const preview = await startPreview(outDir, "./");
    onTestFinished(preview.close);
    return openPage(preview.url);
  }
  const rootVariable = (page: Page, name: string) =>
    page.evaluate<string>(
      `getComputedStyle(document.documentElement).getPropertyValue(${JSON.stringify(name)}).trim()`,
    );

  it("lets setup.ts read the theme as it loads and override it, and styles/index.css win over it", async () => {
    const { dir } = await spotDeck({
      "theme.json": '{ "extends": "spot", "surfaces": { "canvas": "#101820" } }',
      "setup.ts": `import { installTheme, resolveTheme, theme } from "@steamfield/decks/kit";
import own from "./theme.json";
document.documentElement.dataset.canvasBeforeSetup = theme().surfaces.canvas;
installTheme(resolveTheme({ ...own, text: { primary: "#fedcba" } }));`,
      "styles/index.css": ":root { --theme-body: 61px; }",
    });
    const page = await openBuild(dir);
    await page.getByRole("heading", { name: "First slide" }).waitFor();
    expect(await page.evaluate<string>("document.documentElement.dataset.canvasBeforeSetup")).toBe(
      "#101820",
    );
    expect(await rootVariable(page, "--od-canvas")).toBe("#101820");
    expect(await rootVariable(page, "--od-text")).toBe("#fedcba");
    expect(await rootVariable(page, "--theme-body")).toBe("61px");
  });

  it("says on the page of a build why a token stopped the deck", async () => {
    const { dir } = await spotDeck({ "theme.json": badTokens });
    const page = await openBuild(dir);
    await page.getByText(failure).waitFor();
  });

  it("says it in dev too, and shows the deck with no setup.ts once the token is fixed", async () => {
    const { dir, put } = await spotDeck({
      "deck.config.ts": 'export default { title: "Themed" };',
      "theme.json": badTokens,
    });
    const server = await dev(await loadDeck(dir), { port: 0 });
    onTestFinished(() => server.close());
    const page = await openPage(server.url);
    await page.getByText(failure).waitFor({ timeout: 60_000 });
    await put("theme.json", '{ "extends": "spot", "surfaces": { "canvas": "#101820" } }');
    await page.getByRole("heading", { name: "First slide" }).waitFor({ timeout: 60_000 });
    expect(await rootVariable(page, "--od-canvas")).toBe("#101820");
    const { text } = JSON.parse(
      await readFile(new URL("../../../kit/src/themes/spot/theme.json", import.meta.url), "utf8"),
    );
    expect(await rootVariable(page, "--od-text")).toBe(text.primary);
  });
});
