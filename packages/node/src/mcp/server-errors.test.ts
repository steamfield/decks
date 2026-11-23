import { existsSync } from "node:fs";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { connect, folderWithDeck, scratch } from "./mcp.test-support";

const cliTimeout = 30_000;

describe("the Decks MCP server's error results", () => {
  test("names a folder it cannot create, then uses it once the obstacle is gone", async () => {
    const blocker = join(await scratch(), "blocker");
    await writeFile(blocker, "a file where a folder should be\n");
    const root = join(blocker, "Decks");
    const { call } = await connect(root);

    const refused = await call("list_decks");
    expect(refused.isError).toBe(true);
    expect(refused.text).toMatch(new RegExp(`^Cannot use the decks folder ${root}: .*ENOTDIR`));
    expect(refused.text).not.toMatch(/Privacy & Security|permissions/);

    await rm(blocker);
    expect(await call("list_decks")).toEqual({
      isError: false,
      text: `No decks yet in ${root}. create_deck makes one.`,
    });
  });

  test("lists a deck whose config throws as unloadable, beside the decks that load", async () => {
    const root = await folderWithDeck();
    await folderWithDeck(
      { "deck.config.ts": 'throw new Error("config exploded");\n' },
      "broken",
      root,
    );
    await writeFile(
      join(root, "decks.json"),
      JSON.stringify({
        _config: { decksDir: "." },
        talk: { dir: "talk" },
        broken: { dir: "broken" },
      }),
    );
    const { call } = await connect(root);

    const listed = await call("list_decks");
    expect(listed.isError).toBe(false);
    const [broken, talk] = listed.text.split("\n");
    expect(broken).toMatch(/^broken \(cannot load: .*config exploded.*\)$/s);
    expect(talk).toBe("talk (1 slide)");
  });

  test(
    "returns the lint hits, naming the slide, when check_deck finds error-level prose",
    async () => {
      const root = await folderWithDeck({
        "slides/02-point.mdx": "# Costs fell — fast.\n",
      });
      const { call } = await connect(root);

      const checked = await call("check_deck", { deck: "talk" });
      expect(checked.isError).toBe(true);
      expect(checked.text).toMatch(/error-level prose hit/);
      expect(checked.text).toMatch(/talk\/slides\/02-point\.mdx.*em-dash/);
    },
    cliTimeout,
  );

  test(
    "names prose hits in another deck when check_deck finds them",
    async () => {
      const root = await folderWithDeck({ "slides/02-point.mdx": "# Costs fell — fast.\n" }, "old");
      await folderWithDeck({}, "new", root);
      await writeFile(
        join(root, "decks.json"),
        JSON.stringify({ _config: { decksDir: "." }, old: { dir: "old" }, new: { dir: "new" } }),
      );
      const { call } = await connect(root);

      const checked = await call("check_deck", { deck: "new" });
      expect(checked.isError).toBe(true);
      expect(checked.text).toMatch(/old\/slides\/02-point\.mdx.*em-dash/);
    },
    cliTimeout,
  );

  test("reports a write the prose lint cannot check, without the repair advice", async () => {
    const root = await folderWithDeck({
      "deck.config.ts": 'throw new Error("config exploded");\n',
    });
    const { call } = await connect(root);

    const written = await call("write_file", {
      deck: "talk",
      path: "slides/02-results.mdx",
      content: "# Revenue doubled.\n",
    });
    expect(written.isError).toBe(true);
    expect(written.text).toMatch(
      /^The prose lint could not check slides\/02-results\.mdx, so it was not written: .*config exploded.*so the write is refused\.$/s,
    );
    expect(written.text).not.toMatch(/Restore the scanner/);
    expect(existsSync(join(root, "talk/slides/02-results.mdx"))).toBe(false);
  });
});
