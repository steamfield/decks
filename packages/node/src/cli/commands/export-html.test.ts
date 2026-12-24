import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { runCommand } from "citty";
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from "vitest";
import { launchBrowser } from "../../dev/browser";
import { cli, fixture, skipBrowserTests } from "../../dev/server.test-support";
import { exportDeck } from "./export";

const slides = {
  "slides/01-cover.mdx": '# Quarterly review\n\n<img src="/charts/revenue.svg" alt="Revenue" />\n',
  "public/charts/revenue.svg":
    "<svg xmlns='http://www.w3.org/2000/svg' width='40' height='20'><rect width='40' height='20'/></svg>",
  "slides/02-steps.mdx": "<Step at={1}>Costs fell</Step>\n",
};

describe("decks export --html", () => {
  let out = "";
  const cleanups: (() => Promise<void>)[] = [];
  beforeAll(async () => {
    const { dir } = await fixture((close) => cleanups.push(close), slides);
    out = join(dir, "out", "talk.html");
    await runCommand(exportDeck, { rawArgs: [dir, "--html", "--out", out] });
  }, 30_000);
  afterAll(() => Promise.all(cleanups.map((close) => close())));

  it("writes one file that loads nothing beside it", async () => {
    const html = await readFile(out, "utf8");
    expect(html).toContain("<script");
    // Inline code can quote tags. Preserve the opening tags and their attributes.
    const markup = html.replace(/(<(script|style)\b[^>]*>)[\s\S]*?<\/\2>/gi, "$1");
    expect(html).not.toMatch(/(src|href)="\.?\/?assets\//);
    expect(markup).not.toMatch(/<script\b[^>]*\ssrc\s*=/i);
    expect(markup).not.toMatch(/<link\b(?=[^>]*\srel\s*=\s*["']?stylesheet\b)[^>]*\shref\s*=/i);
    expect(html).toContain("data:image/svg+xml;base64,");
    expect(html).not.toContain("revenue.svg");
  });

  it.skipIf(skipBrowserTests)("plays from a file:// URL with no server", async () => {
    const browser = await launchBrowser();
    onTestFinished(() => browser.close());
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(`${pathToFileURL(out).href}#/1`);
    await page.waitForFunction(
      "window.__deck !== undefined && window.__deck.settled().then(() => true)",
    );
    expect(await page.getByRole("heading", { name: "Quarterly review" }).isVisible()).toBe(true);
    expect(await page.getByRole("img", { name: "Revenue" }).isVisible()).toBe(true);
    // decode() rejects when an image cannot load. A string, since the node tsconfig has no DOM.
    expect(
      await page.evaluate(
        "Promise.all([...document.images].map((img) => img.decode().then(() => img.naturalWidth)))",
      ),
    ).toEqual([40]);
    expect(errors).toEqual([]);
  });

  it("refuses an --out that is a directory before building", async () => {
    const { dir } = await fixture(onTestFinished, slides);
    await expect(
      runCommand(exportDeck, { rawArgs: [dir, "--html", "--out", join(dir, "slides")] }),
    ).rejects.toThrow(
      `--out ${join(dir, "slides")} is a directory. Pass a file path ending in .html.`,
    );
  });

  it("refuses --final, which only applies to a PDF", async () => {
    const { dir } = await fixture(onTestFinished, slides);
    const command = cli(dir, ["export", ".", "--html", "--final"]);
    expect((await command.exit)[0]).toBe(1);
    expect(command.output().stderr).toContain("--final");
  });
});
