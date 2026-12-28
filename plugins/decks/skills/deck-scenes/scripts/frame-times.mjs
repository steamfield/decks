/**
 * How long a slide's frames take on this machine, with the browser's frame limit off. Run it from the
 * project, against `decks dev` or a served build:
 *
 *   node frame-times.mjs http://localhost:3030/#/4 [presses] [width] [height]
 *
 * Under 16.7 ms holds 60 frames a second. Leave room, because a second screen and a screen share cost
 * some. Close other programs first: whatever else uses the GPU counts too. It stops if the slide shows
 * a still, because a still's frames cost nothing.
 */
import { realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const decks = createRequire(
  realpathSync(join(process.cwd(), "node_modules/@steamfield/decks/package.json")),
);
const { chromium } = decks("playwright-core");
const [url, presses = 0, width = 1920, height = 1080] = process.argv.slice(2);
if (/[?&]motion=instant/.test(url))
  throw new Error(`${url} turns motion off, so it shows stills. Leave out motion=instant.`);

const browser = await chromium.launch({
  args: [
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    "--disable-gpu-vsync",
    "--disable-frame-rate-limit",
  ],
});
const page = await browser.newPage({ viewport: { width: +width, height: +height } });
page.on("pageerror", (error) => console.error(error.message));
await page.goto(url);
await page.waitForFunction("window.__deck");
console.log(
  await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "WebGL is not available";
  }),
);

/**
 * The average over two seconds. Without the limit the browser queues several frames and then waits
 * for the GPU, so one frame's own time says nothing.
 */
const average = () =>
  page.evaluate(
    () =>
      new Promise((done) => {
        let frames = 0;
        let start;
        requestAnimationFrame(function frame(now) {
          start ??= now;
          if (now - start >= 2000) return done((now - start) / frames);
          frames++;
          requestAnimationFrame(frame);
        });
      }),
  );
const report = async (name) => console.log(`${name}: ${(await average()).toFixed(1)} ms a frame`);

await page.evaluate("window.__deck.settled()");
await page.waitForTimeout(3000); // the scene may still be choosing a size
const running = await page.evaluate(() =>
  [...document.querySelectorAll("canvas")].some((canvas) =>
    canvas.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
  ),
);
if (!running) {
  await browser.close();
  throw new Error(`${url} has no canvas to time. Check that decks shot --live says live.`);
}
await report("at rest");
for (let press = 1; press <= +presses; press++) {
  await page.keyboard.press("ArrowRight");
  await report(`press ${press}`);
}
await browser.close();
