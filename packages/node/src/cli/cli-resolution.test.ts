import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { fixture } from "../dev/server.test-support";
import { runDecks } from "./cli-run.test-support";

it("builds under the deck's own base before the registry's", async () => {
  const { dir, put } = await fixture(onTestFinished, {
    "deck.config.ts": 'export default { title: "Talk", vite: { base: "/talks/x/" } };',
  });
  await put("decks.json", JSON.stringify({ _config: { base: "/registry/" }, talk: { dir: "." } }));
  const result = await runDecks(dir, ["build", "talk", "--out", "site"]);
  expect(result.code, result.stderr).toBe(0);
  expect(await readFile(join(dir, "site/index.html"), "utf8")).toContain('src="/talks/x/assets/');
});

it.each([false, true])(
  "resolves a bare deck name under decksDir with existing file %s",
  async (existingFile) => {
    const { dir } = await fixture(onTestFinished, {
      ...(existingFile ? { demo: "A file is not a deck directory" } : {}),
      "decks.json": JSON.stringify({ _config: { decksDir: "talks" } }),
      "talks/demo/deck.config.ts": 'export default { title: "Nested talk" };',
      "talks/demo/slides/01-first.mdx": "In other words, tides.",
    });
    expect(await runDecks(dir, ["lint", "demo"])).toEqual({
      code: 0,
      stdout: expect.stringContaining("talks/demo/slides/01-first.mdx:1:"),
      stderr: "",
    });
  },
);
