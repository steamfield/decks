import { gzipSync } from "node:zlib";
import { expect, type Page } from "@playwright/test";
import { trackRequests } from "./fixtures/request-idle";
import { test } from "./fixtures/test";

// 350 KB plus 5 KB for the GitHub star button: its stylesheet and refresh script, and its two marks in the HTML (about 3.5 KB gzipped). Plus 12 KB for the sixth gallery card: the agent-experience poster and the deck's entry in the HTML.
const SHELL_BUDGET = 367_000;

/**
 * Records every request through the DevTools protocol, so range requests, which have no body
 * Playwright can read, are counted by the bytes that arrived. `sizes` is called once loading
 * has finished: text is counted gzipped from its body (a static host compresses it and the
 * preview server doesn't); images and video go over as they are.
 */
async function recordNetwork(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  type Request = { url: string; mime: string; bytes: number; done: boolean };
  const requests = new Map<string, Request>();
  cdp.on("Network.requestWillBeSent", ({ requestId, request }) => {
    requests.set(requestId, { url: request.url, mime: "", bytes: 0, done: false });
  });
  cdp.on("Network.responseReceived", ({ requestId, response }) => {
    const request = requests.get(requestId);
    if (request) request.mime = response.mimeType;
  });
  cdp.on("Network.dataReceived", ({ requestId, encodedDataLength }) => {
    const request = requests.get(requestId);
    if (request) request.bytes += encodedDataLength;
  });
  const finished = new Map<string, number>();
  cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
    finished.set(requestId, encodedDataLength);
    const request = requests.get(requestId);
    if (request) request.done = true;
  });
  cdp.on("Network.loadingFailed", ({ requestId }) => {
    // An aborted range request: what arrived before the abort is in its dataReceived bytes.
    const request = requests.get(requestId);
    if (request) request.done = true;
  });
  return async () => {
    const sizes: [string, number][] = [];
    for (const [id, request] of requests) {
      if (request.url.startsWith("data:")) continue;
      expect(request.done, `still loading, so unmeasured: ${request.url}`).toBe(true);
      if (/text|javascript|json|svg|xml/.test(request.mime) && finished.has(id)) {
        const { body, base64Encoded } = await cdp.send("Network.getResponseBody", {
          requestId: id,
        });
        sizes.push([
          request.url,
          gzipSync(Buffer.from(body, base64Encoded ? "base64" : "utf8")).length,
        ]);
      } else {
        sizes.push([request.url, finished.get(id) ?? request.bytes]);
      }
    }
    expect(sizes.length).toBeGreaterThan(0);
    // Deck builds under /d/ are the live assets: the page shell is everything else.
    const sum = (rows: [string, number][]) => rows.reduce((total, [, size]) => total + size, 0);
    const live = sizes.filter(([url]) => /\/d\//.test(url));
    const shell = sizes.filter(([url]) => !/\/d\//.test(url));
    return {
      sizes,
      live,
      shellBytes: sum(shell),
      liveBytes: sum(live),
      report: sizes.map(([url, size]) => `${Math.round(size / 1000)} KB ${url}`).join("\n"),
    };
  };
}

for (const width of [390, 1440])
  test(`at ${width}px shell stays within 367 KB and the gallery player's live assets are measured separately`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const network = trackRequests(page);
    const measure = await recordNetwork(page);
    await page.goto("/");
    // The gallery player hydrates when it scrolls into view; its deck's resources are
    // reported separately from the page shell and loading poster.
    const player = page.locator("#examples").getByRole("group", { name: /^Deck player:/ });
    await player.scrollIntoViewIfNeeded();
    await expect(player).toHaveAttribute("data-phase", "ready", { timeout: 20_000 });
    await expect(page.locator("video")).toHaveCount(0);
    await network.idle();
    const { sizes, live, shellBytes, liveBytes, report } = await measure();
    expect(sizes.some(([url]) => /\/loops\//.test(url))).toBe(false);
    expect(live.length, "live deck resources must be measured").toBeGreaterThan(0);
    await test.info().attach(`network-budget-${width}`, {
      body: JSON.stringify({ width, shellBytes, liveBytes, requests: sizes }, null, 2),
      contentType: "application/json",
    });
    expect(shellBytes, report).toBeLessThanOrEqual(SHELL_BUDGET);
  });

test("at 1440px the shell with the agent session hydrated stays within 367 KB", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const network = trackRequests(page);
  const measure = await recordNetwork(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Replay" })).toBeVisible();
  await expect(page.locator('iframe[src^="/d/agent-hero/"]')).toBeVisible({ timeout: 20_000 });
  // Paused, the session sends the deck no further step, so no lazy slide starts loading while
  // the requests drain; without it the count can catch a slide chunk mid-load.
  await page.getByRole("button", { name: "Pause" }).click();
  await network.idle();
  const { sizes, shellBytes, liveBytes, report } = await measure();
  await test.info().attach("network-budget-session-1440", {
    body: JSON.stringify({ width: 1440, shellBytes, liveBytes, requests: sizes }, null, 2),
    contentType: "application/json",
  });
  expect(shellBytes, report).toBeLessThanOrEqual(SHELL_BUDGET);
});
