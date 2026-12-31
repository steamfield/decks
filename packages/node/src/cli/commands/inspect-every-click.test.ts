import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { fixture, skipBrowserTests } from "../../dev/server.test-support";
import { build, loadDeck } from "../../index";
import { runDecks } from "../cli-run.test-support";

const browserTest = it.skipIf(skipBrowserTests);

// Overflow shows only before the last click: on arrival on slide 1, at click 1 of 2 on slide 2.
const intermediateOverflow = {
  "slides/01-first.mdx": [
    "---",
    "clicks: 1",
    "---",
    "",
    '<ArrivalOnly><h1 style={{position: "absolute", right: -20}}>Arrival headline</h1></ArrivalOnly>',
  ].join("\n"),
  "components/ArrivalOnly.tsx": [
    'import type { ReactNode } from "react";',
    'import { useSlide } from "@react-decks/runtime";',
    "export function ArrivalOnly({ children }: { children: ReactNode }) {",
    "  return useSlide().clicks === 0 ? children : null;",
    "}",
  ].join("\n"),
  "slides/02-reveal.mdx": [
    '<Step at={1} until={2}><h2 style={{position: "absolute", right: -30}}>Passing headline</h2></Step>',
    "<Step at={2}><p>Final point</p></Step>",
  ].join("\n\n"),
};

async function inspect(flags: string[]) {
  const { dir } = await fixture(onTestFinished, intermediateOverflow);
  return runDecks(dir, ["inspect", ".", ...flags]);
}

browserTest("with --slide and --every-click, inspects only that slide at every click", async () => {
  expect(await inspect(["--slide", "2", "--every-click"])).toEqual({
    code: 1,
    stdout: [
      'slide 2 click 1 (02-reveal.mdx): outside by 30px right: h2 "Passing headline"',
      "1 finding in 1 slide\n",
    ].join("\n"),
    stderr: "",
  });
});

browserTest("with --built, inspects that build as it was made and keeps it", async () => {
  const { dir, put } = await fixture(onTestFinished, intermediateOverflow);
  await build(await loadDeck(dir), { outDir: join(dir, "site"), base: "./", ogImage: false });
  await put("slides/01-first.mdx", "---\nclicks: 1\n---\n\n# Fits since the build");
  const flags = ["--slide", "1", "--every-click", "--built", "site"];
  expect(await runDecks(dir, ["inspect", ".", ...flags])).toEqual({
    code: 1,
    stdout: [
      'slide 1 click 0 (01-first.mdx): outside by 20px right: h1 "Arrival headline"',
      "1 finding in 1 slide\n",
    ].join("\n"),
    stderr: "",
  });
  expect(existsSync(join(dir, "site/index.html"))).toBe(true);
});

it("refuses a --built folder that holds no build", async () => {
  expect(await inspect(["--built", "site"])).toEqual({
    code: 1,
    stdout: "",
    stderr:
      'decks inspect: No built deck in --built "site": it has no index.html. Make one with decks build . --out site.\n',
  });
});

it("refuses a --slide past the last slide in decks shot's words", async () => {
  expect(await inspect(["--slide", "3", "--every-click"])).toEqual({
    code: 1,
    stdout: "",
    stderr: "decks inspect: Unknown slide 3. Use 1 through 2.\n",
  });
});

browserTest(
  "inspects a prefixed build by its registered alias or directory",
  { timeout: 90000 },
  async () => {
    const { dir } = await fixture(onTestFinished, {
      "decks.json": JSON.stringify({ talk: { dir: "." } }),
    });
    const outDir = join(dir, "site");
    await build(await loadDeck(dir), { outDir, base: "/talks/fall/", ogImage: false });
    const inspectBuilt = (deck: string) => runDecks(dir, ["inspect", deck, "--built", "site"]);
    expect(await inspectBuilt("talk")).toEqual({
      code: 0,
      stdout: "no layout findings in 1 slide\n",
      stderr: "",
    });
    await build(await loadDeck(dir, "talk"), { outDir, base: "./", ogImage: false });
    expect(await inspectBuilt(".")).toEqual({
      code: 0,
      stdout: "no layout findings in 1 slide\n",
      stderr: "",
    });
  },
);

browserTest("rejects another deck's build before judging layout or motion", async () => {
  const { dir } = await fixture(onTestFinished, {
    "decks.json": JSON.stringify({ target: { dir: "." } }),
  });
  const other = await fixture(onTestFinished);
  await build(await loadDeck(other.dir, "other"), {
    outDir: join(other.dir, "site"),
    ogImage: false,
  });
  for (const flag of ["--every-click", "--motion"]) {
    const result = await runDecks(dir, [
      "inspect",
      "target",
      "--built",
      join(other.dir, "site"),
      flag,
    ]);
    expect(result.code).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("other");
    expect(result.stderr).toContain("site");
    expect(result.stderr).toContain("decks build target");
  }
});
