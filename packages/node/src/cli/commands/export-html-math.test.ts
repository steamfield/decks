import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { runCommand } from "citty";
import { expect, it, onTestFinished } from "vitest";
import { fixture, testVite } from "../../dev/server.test-support";
import { exportDeck } from "./export";

it("inlines KaTeX's styles and fonts in the single-file export", async () => {
  const { dir } = await fixture(onTestFinished, {
    "deck.config.ts": `export default ${JSON.stringify({ title: "Math deck", math: true, vite: testVite })};`,
    "slides/01-first.mdx": "# Euler\n\n$$\ne^{i\\pi}+1=0\n$$",
  });
  const out = join(dir, "out", "talk.html");
  await runCommand(exportDeck, { rawArgs: [dir, "--html", "--out", out] });
  const html = await readFile(out, "utf8");
  expect(html).toContain(".katex");
  expect(html).toMatch(/font-face\{[^}]*KaTeX_Main/);
  expect(html).toContain("data:font/woff2;base64,");
  expect(html).not.toMatch(/KaTeX_[\w-]+\.(woff2?|ttf)/);
  expect(html).not.toMatch(/(src|href)="\.?\/?assets\//);
});
