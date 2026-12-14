import { readFile } from "node:fs/promises";
import { expect, type Page, type Route } from "@playwright/test";
import { slideNo, test } from "./fixtures/parity.fixture";

const onClick = slideNo("video-at");
const CLICK_LABEL = "Colour bars, seconds one to three";
// The trimmed start the fixture sets, in seconds.
const CLICK_START = 1;

declare global {
  interface Window {
    frameAtSettle?: Promise<{ decoded: boolean; time: number }>;
  }
}

/**
 * Holds every request for clip.mp4 until the returned `release` is called; later requests are
 * served at once. `requested` resolves once the first request arrives, so the page is known to
 * be waiting on the file.
 */
async function holdClip(page: Page) {
  const clip = await readFile("examples/parity/public/clip.mp4");
  const held: Route[] = [];
  let released = false;
  const { promise: requested, resolve } = Promise.withResolvers<void>();
  const serve = (route: Route) => {
    const from = Number(/bytes=(\d+)-/.exec(route.request().headers().range ?? "")?.[1] ?? 0);
    return route.fulfill({
      status: 206,
      contentType: "video/mp4",
      headers: {
        "accept-ranges": "bytes",
        "content-range": `bytes ${from}-${clip.length - 1}/${clip.length}`,
      },
      body: clip.subarray(from),
    });
  };
  await page.route("**/clip.mp4", async (route) => {
    if (released) return serve(route);
    held.push(route);
    resolve();
  });
  async function release() {
    released = true;
    for (const route of held.splice(0)) await serve(route);
  }
  return { requested, release };
}

test("settled() waits until the frame at start is decoded", async ({ page }) => {
  const clip = await holdClip(page);
  await page.goto(`/#/${onClick}`);
  await clip.requested;
  const video = page.locator("[data-deck-active]").getByLabel(CLICK_LABEL);
  // The test is about settled() itself, so it records the frame at the moment it resolves.
  await video.evaluate((element: HTMLVideoElement) => {
    if (!window.__deck) throw new Error("Missing deck settle API");
    window.frameAtSettle = window.__deck.settled().then(() => ({
      decoded: element.readyState >= element.HAVE_CURRENT_DATA && !element.seeking,
      time: element.currentTime,
    }));
  });
  await clip.release();
  expect(await page.evaluate(() => window.frameAtSettle)).toEqual({
    decoded: true,
    time: CLICK_START,
  });
});
