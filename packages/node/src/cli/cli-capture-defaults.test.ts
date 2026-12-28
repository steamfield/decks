import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import { bugNotice } from "../dev/errors";
import { fixture, skipBrowserTests } from "../dev/server.test-support";
import { runDecks } from "./cli-run.test-support";

describe.skipIf(skipBrowserTests)("capture defaults", () => {
  it("exports to the default PDF path at the canvas's shape, and a build leaves that file alone", async () => {
    const { dir } = await fixture(onTestFinished, {
      "deck.config.ts":
        'export default { title: "Square", canvas: { width: 1080, height: 1080 } };',
      "decks.json": '{"square":{"dir":"."}}',
    });
    const exported = await runDecks(dir, ["export", "square"]);
    expect(exported.code, exported.stderr).toBe(0);
    const pdf = await readFile(join(dir, "dist/square.pdf"), "latin1");
    expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
    expect(pdf).toMatch(/\/MediaBox\s*\[0 0 810 810\]/);
    const built = await runDecks(dir, ["build", "square"]);
    expect(built.code, built.stderr).toBe(0);
    expect(await readFile(join(dir, "dist/square.pdf"), "latin1")).toBe(pdf);
    const site = await readFile(join(dir, "dist/square/index.html"), "utf8");
    expect(site).toContain('<meta name="decks:name" content="square">');
    expect(site).toContain('src="./assets/');
  });

  it("shots a slide's arrival to its default filename and size", async () => {
    const { dir } = await fixture(onTestFinished, {
      "slides/01-first.mdx": "---\nclicks: 1\n---\n# Capture defaults",
    });
    const result = await runDecks(dir, ["shot", ".", "1"]);
    expect(result.code, result.stderr).toBe(0);
    const png = await readFile(join(dir, "slide-1-c0.png"));
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1920, 1080]);
  });
});

it.skipIf(skipBrowserTests)("names an output path that shot can't write to", async () => {
  const { dir } = await fixture(onTestFinished, { "sheets/readme.txt": "in the way" });
  const out = "sheets/readme.txt/one.png";
  const { code, stdout, stderr } = await runDecks(dir, ["shot", ".", "1", "--out", out]);
  expect({ code, stdout }).toEqual({ code: 1, stdout: "" });
  expect(stderr).toMatch(
    /^decks shot: Cannot use "sheets\/readme\.txt.*Check the path and its permissions\.\n$/,
  );
});

it("rejects a nonnumeric shot width with the offending value", async () => {
  const { dir } = await fixture(onTestFinished);
  const result = await runDecks(dir, ["shot", ".", "1", "--width", "abc"]);
  expect(result.code).toBe(1);
  expect(result.stderr).toContain('Invalid width "abc"');
  expect(result.stderr).not.toContain(bugNotice);
});
