import { describe, expect, test } from "vitest";
import { connect, scratch } from "./mcp.test-support";
import { prepareWorkspace } from "./workspace";

const cliTimeout = 30_000;

async function newFolder() {
  const root = await scratch();
  await prepareWorkspace(root);
  return root;
}

describe("the Decks MCP server", () => {
  test("offers the deck tools", async () => {
    const { client } = await connect(await newFolder());
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "check_deck",
      "create_deck",
      "decks_guide",
      "delete_file",
      "export_deck",
      "list_decks",
      "list_files",
      "preview_deck",
      "read_file",
      "review_slide",
      "screenshot_slide",
      "write_file",
    ]);
  });

  test(
    "creates a deck that list_decks shows and check_deck passes",
    async () => {
      const { call } = await connect(await newFolder());
      expect((await call("list_decks")).text).toMatch(/No decks yet/);
      expect(await call("create_deck", { name: "q3-review" })).toMatchObject({ isError: false });
      expect(await call("list_decks")).toEqual({ isError: false, text: "q3-review (2 slides)" });
      expect(await call("check_deck", { deck: "q3-review" })).toMatchObject({ isError: false });
    },
    cliTimeout,
  );

  test(
    "creates a deck in the theme asked for",
    async () => {
      const { call } = await connect(await newFolder());
      await call("create_deck", { name: "talk", theme: "spot" });
      const { text } = await call("read_file", { deck: "talk", path: "theme.json" });
      expect(text).toContain('"extends": "spot"');
    },
    cliTimeout,
  );

  test(
    "registers both decks when two are created at once",
    async () => {
      const { call } = await connect(await newFolder());
      const results = await Promise.all([
        call("create_deck", { name: "alpha" }),
        call("create_deck", { name: "beta" }),
      ]);
      expect(results.map((result) => result.isError)).toEqual([false, false]);
      expect((await call("list_decks")).text).toBe("alpha (2 slides)\nbeta (2 slides)");
    },
    cliTimeout,
  );

  test.each(["Q3 Review", "dist", "exports", "Exports", "node_modules"])(
    "refuses the deck name %s, naming it",
    async (name) => {
      const { call } = await connect(await newFolder());
      const result = await call("create_deck", { name });
      expect(result.isError).toBe(true);
      expect(result.text).toContain(`"${name}"`);
    },
  );

  test(
    "refuses a slide write with an em dash and returns the lint report",
    async () => {
      const { call } = await connect(await newFolder());
      await call("create_deck", { name: "talk" });
      const result = await call("write_file", {
        deck: "talk",
        path: "slides/02-first-point.mdx",
        content: "# Costs fell — fast.\n",
      });
      expect(result.isError).toBe(true);
      expect(result.text).toMatch(/em-dash/);
    },
    cliTimeout,
  );

  test("reports an unknown deck as a tool error", async () => {
    const { call, opened } = await connect(await newFolder());
    for (const name of ["check_deck", "preview_deck", "list_files"]) {
      const result = await call(name, { deck: "nope" });
      expect(result).toMatchObject({ isError: true });
      expect(result.text).toMatch(/Unknown deck "nope"/);
    }
    expect(opened).toEqual([]);
  });
});
