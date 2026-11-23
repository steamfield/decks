import { existsSync, lstatSync } from "node:fs";
import { readFile, symlink } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { DeckError } from "../dev/errors";
import { deleteDeckFile, listFiles, readDeckFile, writeDeckFile } from "./files";
import { folderWithDeck } from "./mcp.test-support";

describe("listFiles", () => {
  test("lists the deck's files sorted, without node_modules, dist and dotfiles", async () => {
    const root = await folderWithDeck({
      "data/rows.ts": "export const rows = [];\n",
      ".DS_Store": "",
      "dist/index.html": "<html></html>",
      "node_modules/local/index.js": "",
      "components/dist/built.js": "",
      "vendor/node_modules/dep/index.js": "",
    });
    expect(await listFiles(root, "talk")).toEqual([
      "data/rows.ts",
      "deck.config.ts",
      "slides/01-cover.mdx",
    ]);
  });
});

describe("readDeckFile", () => {
  test("returns a file's text", async () => {
    const root = await folderWithDeck();
    expect(await readDeckFile(root, "talk", "slides/01-cover.mdx")).toBe("# Cover\n");
  });

  test("names a directory given as a file", async () => {
    const root = await folderWithDeck();
    await expect(readDeckFile(root, "talk", "slides")).rejects.toThrow(
      '"slides" in deck "talk" is a directory',
    );
  });

  test("names a missing file", async () => {
    const root = await folderWithDeck();
    const read = readDeckFile(root, "talk", "slides/09-missing.mdx");
    await expect(read).rejects.toThrow(DeckError);
    await expect(read).rejects.toThrow('No file "slides/09-missing.mdx" in deck "talk"');
  });
});

describe("writeDeckFile", () => {
  test("writes clean slide prose, creating its directories", async () => {
    const root = await folderWithDeck();
    await writeDeckFile(root, "talk", "slides/02-results.mdx", "# Revenue doubled in 2025.\n");
    expect(await readFile(join(root, "talk/slides/02-results.mdx"), "utf8")).toBe(
      "# Revenue doubled in 2025.\n",
    );
  });

  test("refuses an em dash in slide prose with the lint report and keeps the old file", async () => {
    const root = await folderWithDeck();
    const write = writeDeckFile(
      root,
      "talk",
      "slides/01-cover.mdx",
      "# Revenue doubled — again.\n",
    );
    await expect(write).rejects.toThrow(DeckError);
    await expect(write).rejects.toThrow(/em-dash/);
    expect(await readFile(join(root, "talk/slides/01-cover.mdx"), "utf8")).toBe("# Cover\n");
  });

  test("writes a slide even when the deck config prints an object", async () => {
    const root = await folderWithDeck({
      "deck.config.ts": 'console.log({ a: 1 });\nexport default { title: "Talk" };\n',
    });
    await writeDeckFile(root, "talk", "slides/02-results.mdx", "# Revenue doubled.\n");
    expect(await readFile(join(root, "talk/slides/02-results.mdx"), "utf8")).toBe(
      "# Revenue doubled.\n",
    );
  });

  test("writes a data file without linting it", async () => {
    const root = await folderWithDeck();
    await writeDeckFile(root, "talk", "data/notes.ts", 'export const note = "a — b";\n');
    expect(await readFile(join(root, "talk/data/notes.ts"), "utf8")).toBe(
      'export const note = "a — b";\n',
    );
  });
});

describe("deleteDeckFile", () => {
  test("deletes a link to something that does not exist", async () => {
    const root = await folderWithDeck();
    await symlink(join(root, "outside", "x.md"), join(root, "talk", "notes.md"));
    await deleteDeckFile(root, "talk", "notes.md");
    expect(lstatSync(join(root, "talk", "notes.md"), { throwIfNoEntry: false })).toBeUndefined();
  });

  test("refuses a directory, naming it", async () => {
    const root = await folderWithDeck();
    await expect(deleteDeckFile(root, "talk", "slides")).rejects.toThrow(
      '"slides" in deck "talk" is a directory',
    );
    expect(existsSync(join(root, "talk/slides/01-cover.mdx"))).toBe(true);
  });

  test("removes a file", async () => {
    const root = await folderWithDeck({ "slides/02-old.mdx": "# Old\n" });
    await deleteDeckFile(root, "talk", "slides/02-old.mdx");
    expect(existsSync(join(root, "talk/slides/02-old.mdx"))).toBe(false);
  });

  test("names a missing file", async () => {
    const root = await folderWithDeck();
    await expect(deleteDeckFile(root, "talk", "slides/09-missing.mdx")).rejects.toThrow(
      'No file "slides/09-missing.mdx" in deck "talk"',
    );
  });
});
