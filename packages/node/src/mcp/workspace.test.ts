import { existsSync } from "node:fs";
import { lstat, mkdir, readFile, realpath, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { DeckError } from "../dev/errors";
import { folderWithDeck, scratch } from "./mcp.test-support";
import { deckFile, listDecks, packagesDir, prepareWorkspace } from "./workspace";

describe("prepareWorkspace", () => {
  test("creates a missing folder with decks.json and a node_modules link to the server's packages", async () => {
    const root = join(await scratch(), "Decks");
    await prepareWorkspace(root);
    expect(JSON.parse(await readFile(join(root, "decks.json"), "utf8"))).toEqual({
      _config: { decksDir: "." },
    });
    expect(await realpath(join(root, "node_modules"))).toBe(packagesDir());
    expect(existsSync(join(root, "node_modules/react/package.json"))).toBe(true);
  });

  test("keeps an existing decks.json byte for byte", async () => {
    const root = await scratch();
    const registry = '{"_config":{"decksDir":"."},"old":{"dir":"old"}}';
    await writeFile(join(root, "decks.json"), registry);
    await prepareWorkspace(root);
    expect(await readFile(join(root, "decks.json"), "utf8")).toBe(registry);
  });

  test("leaves a real node_modules directory alone", async () => {
    const root = await scratch();
    await mkdir(join(root, "node_modules/mine"), { recursive: true });
    await prepareWorkspace(root);
    expect((await lstat(join(root, "node_modules"))).isSymbolicLink()).toBe(false);
    expect(existsSync(join(root, "node_modules/mine"))).toBe(true);
  });

  test("replaces a node_modules link that points somewhere else", async () => {
    const root = await scratch();
    await mkdir(join(root, "elsewhere"));
    await symlink(join(root, "elsewhere"), join(root, "node_modules"), "junction");
    await prepareWorkspace(root);
    expect(await realpath(join(root, "node_modules"))).toBe(packagesDir());
  });
});

describe("listDecks", () => {
  test("returns no decks for a new folder", async () => {
    const root = await scratch();
    await prepareWorkspace(root);
    expect(await listDecks(root)).toEqual([]);
  });

  test("returns each registered deck with its visible slide count", async () => {
    const root = await folderWithDeck({
      "slides/02-hidden.mdx": "---\nhide: true\n---\n\n# Hidden\n",
      "slides/03-results.mdx": "# Results\n",
    });
    expect(await listDecks(root)).toEqual([{ name: "talk", slides: 2 }]);
  });
});

describe("deckFile", () => {
  test("resolves a file inside a registered deck, with either separator", async () => {
    const root = await folderWithDeck();
    const cover = join(root, "talk", "slides", "01-cover.mdx");
    expect(deckFile(root, "talk", "slides/01-cover.mdx")).toBe(cover);
    expect(deckFile(root, "talk", "slides\\01-cover.mdx")).toBe(cover);
    expect(deckFile(root, "talk")).toBe(join(root, "talk"));
  });

  test("rejects a path that leaves the deck through a symlink inside it", async () => {
    const root = await folderWithDeck();
    await mkdir(join(root, "outside"));
    await symlink(join(root, "outside"), join(root, "talk", "linked"), "junction");
    expect(() => deckFile(root, "talk", "linked/secret.txt")).toThrow(DeckError);
    expect(() => deckFile(root, "talk", "linked/secret.txt")).toThrow("linked/secret.txt");
  });

  test("rejects a path through a symlink whose target does not exist", async () => {
    const root = await folderWithDeck();
    await symlink(join(root, "outside", "made.txt"), join(root, "talk", "notes.md"));
    expect(() => deckFile(root, "talk", "notes.md")).toThrow(DeckError);
    expect(() => deckFile(root, "talk", "notes.md")).toThrow("does not exist");
  });

  test("rejects an unregistered deck and names the registered ones", async () => {
    const root = await folderWithDeck();
    expect(() => deckFile(root, "nope")).toThrow(DeckError);
    expect(() => deckFile(root, "nope")).toThrow(/Unknown deck "nope".*talk/);
  });

  test.each([
    "../other/slides/01.mdx",
    "slides/../../escape.mdx",
    "/etc/hosts",
    "D:notes.md",
    "",
    ".",
    "node_modules/react/index.js",
    "dist/index.html",
  ])("rejects the path %s", async (file) => {
    const root = await folderWithDeck();
    expect(() => deckFile(root, "talk", file)).toThrow(DeckError);
    expect(() => deckFile(root, "talk", file)).toThrow(file);
  });
});
