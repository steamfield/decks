/**
 * A video inside an embedded deck that a host steps through with `show` commands.
 */
import { resolve } from "node:path";
import { expect } from "@playwright/test";
import { boot, step } from "./fixtures/embed.fixture";
import { test } from "./fixtures/parity.fixture";
import { expectPlaying, LOOP_LABEL, looping } from "./fixtures/video";

declare global {
  interface Window {
    videoPauses?: number;
  }
}

test("a host's show commands within a video slide leave the playing video alone", async ({
  page,
  parityURL,
}) => {
  // The host page from the embed fixtures, served from the parity deck's origin.
  await page.route(
    (url) => url.pathname.endsWith("/embed-host.html"),
    (route) => route.fulfill({ path: resolve("e2e/fixtures/embed-host.html") }),
  );
  await boot(page, parityURL, `./?decks-bridge=1#/${looping}`);
  const frame = page.frame({ url: (url) => url.searchParams.has("decks-bridge") });
  if (!frame) throw new Error("Missing deck frame");
  const video = frame.locator("[data-deck-active]").getByLabel(LOOP_LABEL);
  await expectPlaying(video, true);
  await video.evaluate((element: HTMLVideoElement) => {
    window.videoPauses = 0;
    element.addEventListener("pause", () => {
      window.videoPauses = (window.videoPauses ?? 0) + 1;
    });
  });
  for (const beat of [1, 2, 3]) await step(page, "show", beat, { slide: looping, beat });
  await expect(frame.getByText("and on Page Down.")).toBeVisible();
  expect(await frame.evaluate(() => window.videoPauses)).toBe(0);
  await expectPlaying(video, true);
});
