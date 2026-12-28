/**
 * Draws the still for every slide and click from the scene itself, into stills/. Start the deck first with
 * `bun run decks dev sky`, then:
 *
 *   node examples/why-the-sky-is-blue/scripts/stills.mjs [http://localhost:3178] [4.1 ...]
 */
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const [url = "http://localhost:3178", ...only] = process.argv.slice(2);
const folder = new URL("../stills/", import.meta.url);
await mkdir(folder, { recursive: true });

const browser = await chromium.launch({
  args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"],
});
try {
  const page = await browser.newPage();
  await page.goto(`${url}/?motion=instant`);
  // The dev server reloads the page when a still changes, so none is written until all are drawn.
  const drawn = await page.evaluate(async (only) => {
    const { openSky } = await import("/scene/sky.ts");
    const { STATES } = await import("/scene/views.ts");
    const canvas = document.createElement("canvas");
    const sky = openSky(canvas);
    sky.resize({ width: 2560, height: 1440, ratio: 1 });
    return STATES.filter((state) => !only.length || only.includes(state)).map((state) => {
      sky.go(state);
      sky.start();
      sky.draw(0, 0);
      return [state, canvas.toDataURL("image/webp", 0.86)];
    });
  }, only);
  for (const [state, data] of drawn) {
    const file = new URL(`${state.replace(".", "-")}.webp`, folder);
    await writeFile(file, Buffer.from(data.split(",")[1], "base64"));
    console.log(file.pathname);
  }
} finally {
  await browser.close();
}
