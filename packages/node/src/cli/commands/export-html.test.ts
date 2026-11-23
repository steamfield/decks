import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { runCommand } from "citty";
import { describe, expect, it, onTestFinished } from "vitest";
import { launchBrowser } from "../../dev/browser";
import { cli, fixture, skipBrowserTests } from "../../dev/server.test-support";
import { exportDeck } from "./export";

const slides = {
  "slides/01-cover.mdx": "# Quarterly review\n",
  "slides/02-steps.mdx": "<Step at={1}>Costs fell</Step>\n",
};

async function exportHtml() {
  const { dir } = await fixture(onTestFinished, slides);
  const out = join(dir, "out", "talk.html");
  await runCommand(exportDeck, { rawArgs: [dir, "--html", "--out", out] });
  return out;
}

describe("decks export --html", () => {
  it("writes one file that loads nothing beside it", async () => {
    const html = await readFile(await exportHtml(), "utf8");
    expect(html).toContain("<script");
    // The markup outside inline scripts and styles: their code may quote tags in strings.
    const markup = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, "<$1></$1>");
    expect(html).not.toMatch(/(src|href)="\.?\/?assets\//);
    expect(markup).not.toMatch(/<script[^>]+src=/);
    expect(markup).not.toMatch(/<link[^>]+rel="stylesheet"[^>]+href=/);
  });

  it.skipIf(skipBrowserTests)("plays from a file:// URL with no server", async () => {
    const out = await exportHtml();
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
    expect(errors).toEqual([]);
  });

  it("warns that files in public/ are left out of the HTML file", async () => {
    const { dir } = await fixture(onTestFinished, {
      ...slides,
      "public/logo.svg": "<svg xmlns='http://www.w3.org/2000/svg'/>",
      "public/data/rates.csv": "year,rate\n2026,4\n",
    });
    const command = cli(dir, ["export", ".", "--html", "--out", "talk.html"]);
    expect((await command.exit)[0]).toBe(0);
    expect(command.output().stderr).toBe(
      "decks export: public/ files are not inlined, so 2 file(s) there will be missing from the HTML file.\n",
    );
  });

  it("refuses --final, which only applies to a PDF", async () => {
    const { dir } = await fixture(onTestFinished, slides);
    const command = cli(dir, ["export", ".", "--html", "--final"]);
    expect((await command.exit)[0]).toBe(1);
    expect(command.output().stderr).toContain("--final");
  });
});
