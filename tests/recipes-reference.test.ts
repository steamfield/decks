import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { cliProcess } from "../packages/node/src/cli/cli-process.test-support";
import { skipBrowserTests } from "../packages/node/src/dev/server.test-support";

async function decks(...args: string[]) {
  const command = cliProcess("bun", ["--silent", "run", "decks", ...args], {});
  onTestFinished(() => command.close());
  const [code] = await command.exit;
  return { code, ...command.output() };
}

test("every recipe slide file appears in recipes.md with identical MDX", async () => {
  const directory = "examples/recipes/slides";
  const names = (await readdir(directory)).filter((name) => name.endsWith(".mdx")).sort();
  expect(names).toHaveLength(8);
  const slides = await Promise.all(names.map((name) => readFile(join(directory, name), "utf8")));
  const reference = await readFile(
    "plugins/decks/skills/building-a-deck/references/recipes.md",
    "utf8",
  );
  const snippets = [...reference.matchAll(/^~~~~mdx\n([\s\S]*?)^~~~~$/gm)].map((match) => match[1]);
  expect(snippets).toEqual(slides);
});

// A cold CLI process that compiles the node package and parses every slide of every registered
// deck: about 1.5 s on a laptop, past the 30 s default on a loaded CI runner. The limit bounds
// a hang.
test("bun run decks check passes for every deck", async () => {
  expect(await decks("check")).toEqual({
    code: 0,
    stdout: "All decks check out.\n",
    stderr: "",
  });
}, 60_000);

test("bun run decks lint recipes passes", async () => {
  expect(await decks("lint", "recipes")).toEqual({ code: 0, stdout: "", stderr: "" });
});

test.skipIf(skipBrowserTests)("bun run decks inspect recipes reports no findings", async () => {
  expect(await decks("inspect", "recipes")).toEqual({
    code: 0,
    stdout: "no layout findings in 8 slides\n",
    stderr: "",
  });
});
