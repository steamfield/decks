import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { runCommand } from "citty";
import { expect, it, onTestFinished } from "vitest";
import { fixture, testVite } from "../../dev/server.test-support";
import { exportDeck } from "./export";

// A string from Mermaid's own bundle that Decks' code never contains.
const MERMAID_ONLY = "flowchart-v2";

async function exportedHtml(slide: string) {
  const { dir } = await fixture(onTestFinished, {
    "deck.config.ts": `export default ${JSON.stringify({ title: "Diagram deck", vite: testVite })};`,
    "slides/01-first.mdx": slide,
  });
  const out = join(dir, "out", "talk.html");
  await runCommand(exportDeck, { rawArgs: [dir, "--html", "--out", out] });
  return readFile(out, "utf8");
}

it("bundles Mermaid into a deck with a mermaid fence", async () => {
  const html = await exportedHtml("# Flow\n\n```mermaid\nflowchart LR\n  A --> B\n```");
  expect(html).toContain(MERMAID_ONLY);
}, 60_000);

it("leaves Mermaid out of a deck without a mermaid fence", async () => {
  const html = await exportedHtml("# Plain\n\n```ts\nconst flow = 1;\n```");
  expect(html).not.toContain(MERMAID_ONLY);
}, 60_000);
