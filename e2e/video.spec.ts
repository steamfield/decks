import { expect, type Locator, type Page } from "@playwright/test";
import { slideNo, test } from "./fixtures/parity.fixture";

const onArrival = slideNo("video");
const onClick = slideNo("video-at");
const looping = slideNo("video-loop");

const ARRIVAL_LABEL = "Colour bars with a steady tone";
const CLICK_LABEL = "Colour bars, seconds one to three";
const LOOP_LABEL = "Colour bars on a loop";
// The trims the fixtures set, in seconds.
const CLICK_START = 1;
const CLICK_END = 3;
const LOOP_START = 1;

const active = (page: Page) => page.locator("[data-deck-active]");

interface Playback {
  paused: boolean;
  muted: boolean;
  time: number;
}

function playback(video: Locator): Promise<Playback> {
  return video.evaluate((element: HTMLVideoElement) => ({
    paused: element.paused,
    muted: element.muted,
    time: element.currentTime,
  }));
}

/** Waits until the video plays, with sound as given, and has moved past `from`. */
async function expectPlaying(video: Locator, muted: boolean, from = 0) {
  await expect
    .poll(() => playback(video))
    .toEqual({ paused: false, muted, time: expect.any(Number) });
  await expect.poll(async () => (await playback(video)).time).toBeGreaterThan(from);
}

/** Waits until the video is paused at `time`. */
async function expectStill(video: Locator, time: number, muted?: boolean) {
  await expect
    .poll(() => playback(video))
    .toEqual({ paused: true, muted: muted ?? expect.any(Boolean), time });
}

test("A video without at plays from its start with sound on arriving", async ({ page, deck }) => {
  await deck.goto(onArrival);
  await expectPlaying(active(page).getByLabel(ARRIVAL_LABEL), false);
});

test("A video with at waits for its click and stops again on going back", async ({
  page,
  deck,
}) => {
  await deck.goto(onClick);
  const video = active(page).getByLabel(CLICK_LABEL);
  await expectStill(video, CLICK_START);
  await deck.press("ArrowRight");
  await expectPlaying(video, false, CLICK_START);
  await deck.press("ArrowLeft");
  await expectStill(video, CLICK_START);
});

test("Leaving the slide pauses the video and returning plays it from the start", async ({
  page,
  deck,
}) => {
  await deck.goto(onArrival);
  const video = page.getByLabel(ARRIVAL_LABEL);
  await expectPlaying(video, false, 1);
  await deck.press("ArrowDown");
  await expect(active(page)).toHaveAttribute("data-deck-slide", String(onClick));
  await expectStill(video, 0);
  await deck.press("ArrowUp");
  await expectPlaying(video, false);
});

test("Playback stops at end", async ({ page, deck }) => {
  await deck.goto(onClick, 1);
  await expectStill(active(page).getByLabel(CLICK_LABEL), CLICK_END, false);
});

test("A looping video returns to its start at end and keeps playing", async ({ page, deck }) => {
  await deck.goto(looping);
  const video = active(page).getByLabel(LOOP_LABEL);
  await video.evaluate((element: HTMLVideoElement) => {
    window.videoSeeks = [];
    element.addEventListener("seeking", () => window.videoSeeks?.push(element.currentTime));
  });
  await expect.poll(() => page.evaluate(() => window.videoSeeks)).toContain(LOOP_START);
  await expectPlaying(video, true, LOOP_START);
});

test("k and a click on the video pause and resume the current slide's video", async ({
  page,
  deck,
}) => {
  // The neighbouring slides' videos are mounted too; k must reach this one.
  await deck.goto(looping);
  const video = active(page).getByLabel(LOOP_LABEL);
  await expectPlaying(video, true);
  await deck.press("k");
  await expect.poll(async () => (await playback(video)).paused).toBe(true);
  await deck.press("k");
  await expect.poll(async () => (await playback(video)).paused).toBe(false);
  await video.click();
  await expect.poll(async () => (await playback(video)).paused).toBe(true);
  await video.click();
  await expect.poll(async () => (await playback(video)).paused).toBe(false);
});

test("After moving from one video slide to the next, k toggles the new slide's video", async ({
  page,
  deck,
}) => {
  await deck.goto(onArrival);
  await expectPlaying(page.getByLabel(ARRIVAL_LABEL), false);
  await deck.press("ArrowDown");
  await deck.press("ArrowRight");
  const video = active(page).getByLabel(CLICK_LABEL);
  await expectPlaying(video, false, CLICK_START);
  await deck.press("k");
  await expect.poll(async () => (await playback(video)).paused).toBe(true);
  await expectStill(page.getByLabel(ARRIVAL_LABEL), 0);
});

test("ArrowRight, Space and PageDown move through the clicks without pausing", async ({
  page,
  deck,
}) => {
  await deck.goto(looping);
  const video = active(page).getByLabel(LOOP_LABEL);
  await expectPlaying(video, true);
  for (const [click, key] of ["ArrowRight", "Space", "PageDown"].entries()) {
    await deck.press(key);
    await expect(page).toHaveURL(new RegExp(`clicks=${click + 1}$`));
    await deck.settled();
    expect((await playback(video)).paused, `after ${key}`).toBe(false);
  }
});

test("A video's accessible name is its label", async ({ page, deck }) => {
  await deck.goto(onArrival);
  await expect(active(page).getByLabel(ARRIVAL_LABEL)).toHaveAccessibleName(ARRIVAL_LABEL);
});

declare global {
  interface Window {
    videoSeeks?: number[];
  }
}
