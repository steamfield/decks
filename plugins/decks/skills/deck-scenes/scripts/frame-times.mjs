/**
 * How long a slide's frames take on this machine, with the browser's frame limit off. Run it from the
 * project, against `decks dev` or a served build:
 *
 *   node frame-times.mjs http://localhost:3030/#/4 [presses] [width] [height]
 *
 * Under 16.7 ms holds 60 frames a second. Leave room: a projector and a screen share cost some.
 */
import { createRequire } from "node:module";
import { join } from "node:path";

const decks = createRequire(join(process.cwd(), "node_modules/@steamfield/decks/package.json"));
const { chromium } = decks("playwright-core");
const [url, presses = 0, width = 1920, height = 1080] = process.argv.slice(2);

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

/** Two seconds of frames, sorted by how long each took. */
const frames = () =>
  page.evaluate(
    () =>
      new Promise((done) => {
        const times = [];
        const start = performance.now();
        let last = start;
        requestAnimationFrame(function frame(now) {
          times.push(now - last);
          last = now;
          if (now - start < 2000) requestAnimationFrame(frame);
          else done(times.sort((a, b) => a - b));
        });
      }),
  );
const report = async (name) => {
  const times = await frames();
  const share = (part) => times[Math.floor((times.length - 1) * part)].toFixed(1);
  console.log(
    `${name}  median ${share(0.5)} ms  slowest 5% over ${share(0.95)} ms  longest ${share(1)} ms`,
  );
};

await page.waitForTimeout(3000); // the scene opens and settles on a size
await report("at rest");
for (let press = 1; press <= +presses; press++) {
  await page.keyboard.press("ArrowRight");
  await report(`press ${press}`);
}
await browser.close();
