import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/parity.fixture";
import { ARRIVAL_LABEL, expectPlaying, onArrival } from "./fixtures/video";

// Chromium in Playwright lets any page play sound. Under this policy a frame plays sound only
// once it, or a page that delegated autoplay to it, has had the viewer's interaction. The host
// page below is served by page.route, which Chromium places outside the local network, so the
// local network checks that would block its localhost iframe are turned off.
test.use({
  launchOptions: {
    args: [
      "--autoplay-policy=document-user-activation-required",
      "--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests",
    ],
  },
});

/**
 * Embeds a slide on another origin in an iframe without `allow="autoplay"`, where a browser
 * refuses sound until the viewer interacts with the deck. A top-level page.goto would count as
 * the viewer's action, so it cannot show this.
 */
async function embedWithoutAutoplay(page: Page, baseURL: string, slide: number) {
  const deckURL = new URL(`/#/${slide}`, baseURL).href;
  // The same server under its IP address is another origin.
  const host = new URL("/video-host", baseURL.replace("localhost", "127.0.0.1")).href;
  await page.route(host, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<iframe src="${deckURL}" style="width: 1920px; height: 1080px; border: 0"></iframe>`,
    }),
  );
  await page.goto(host);
  return page.frameLocator("iframe");
}

test("When the browser refuses sound, a video without at plays muted", async ({
  page,
  baseURL,
}) => {
  // Playwright evaluates scripts as if the viewer had acted, which would allow sound, so nothing
  // reads the frame until the video reports that it plays, through the console.
  await page.addInitScript(() => {
    const report = (event: Event) => {
      if (event.target instanceof HTMLVideoElement)
        console.log(`video playing, muted: ${event.target.muted}`);
    };
    document.addEventListener("playing", report, { capture: true, once: true });
  });
  const playing = page.waitForEvent("console", (message) =>
    message.text().startsWith("video playing"),
  );
  const deck = await embedWithoutAutoplay(page, String(baseURL), onArrival);
  expect((await playing).text()).toBe("video playing, muted: true");
  await expectPlaying(deck.locator("[data-deck-active]").getByLabel(ARRIVAL_LABEL), true);
});

test("A video that cannot play logs one error naming its file", async ({ page, deck }) => {
  // Other parity slides log their own errors, so only those naming the clip are kept.
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("/clip.mp4"))
      errors.push(message.text());
  });
  await page.route("**/clip.mp4", (route) =>
    route.fulfill({ contentType: "text/plain", body: "not a video" }),
  );
  await deck.goto(onArrival);
  await expect.poll(() => errors.length).toBeGreaterThan(0);
  // settled() is the sentinel: nothing more is logged once the deck is idle.
  await deck.settled();
  expect(errors).toEqual([expect.stringMatching(/Video \S*\/clip\.mp4 failed to play/)]);
});
