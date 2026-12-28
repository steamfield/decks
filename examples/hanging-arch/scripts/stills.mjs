/**
 * Draws the still for every click from the scene itself, into stills/. Start the deck first with
 * `bun run decks dev arch`, then:
 *
 *   node examples/hanging-arch/scripts/stills.mjs [http://localhost:3177]
 */
import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const [url = "http://localhost:3177"] = process.argv.slice(2);
const states = ["1.0", "2.0", "2.1", "3.0", "3.1", "4.0", "4.1", "4.2", "5.0"];

const browser = await chromium.launch({
  args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"],
});
try {
  const page = await browser.newPage();
  // The scene is loaded and its stills come from `archStill`, so nothing on the slide has to run.
  await page.goto(`${url}/?motion=instant`);
  await page.waitForFunction("window.archStill");
  // The dev server reloads the page when a still changes, so none is written until all are drawn.
  const drawn = new Map();
  for (const state of states)
    drawn.set(state, await page.evaluate(`window.archStill("${state}", 2560, 1440, 1)`));
  for (const [state, data] of drawn) {
    const file = new URL(`../stills/${state.replace(".", "-")}.webp`, import.meta.url);
    await writeFile(file, Buffer.from(data.split(",")[1], "base64"));
    console.log(file.pathname);
  }
} finally {
  await browser.close();
}
