import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PNG } from "pngjs";
import { expect, it, onTestFinished } from "vitest";
import { build, loadDeck } from "../index";
import { fixture, skipBrowserTests } from "./server.test-support";

it.skipIf(skipBrowserTests)("includes a title revealed on the last click in og.png", async () => {
  const { dir } = await fixture(onTestFinished, {
    "slides/01-first.mdx": '<Step at={1}><h1 style={{color: "lime"}}>Ferry boardings</h1></Step>',
  });
  const outDir = join(dir, "site");
  await build(await loadDeck(dir), { outDir });
  const { data } = PNG.sync.read(await readFile(join(outDir, "og.png")));
  let titlePixels = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] === 0 && data[i + 1] === 255 && data[i + 2] === 0) titlePixels++;
  }
  expect(titlePixels).toBeGreaterThan(0);
});
