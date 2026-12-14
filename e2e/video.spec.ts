import { expect } from "@playwright/test";
import { test } from "./fixtures/parity.fixture";
import {
  ARRIVAL_LABEL,
  active,
  CLICK_END,
  CLICK_LABEL,
  CLICK_START,
  expectPlaying,
  expectStill,
  LOOP_LABEL,
  LOOP_START,
  looping,
  onArrival,
  onClick,
  playback,
} from "./fixtures/video";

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

test("Reaching at leaves a video the viewer already started where it is", async ({
  page,
  deck,
}) => {
  await deck.goto(onClick);
  const video = active(page).getByLabel(CLICK_LABEL);
  await deck.press("k");
  await expectPlaying(video, false, CLICK_START + 0.5);
  await video.evaluate((element: HTMLVideoElement) => {
    window.videoSeeks = [];
    element.addEventListener("seeking", () => window.videoSeeks?.push(element.currentTime));
  });
  await deck.press("ArrowRight");
  await expect(page).toHaveURL(/clicks=1$/);
  await deck.settled();
  expect(await page.evaluate(() => window.videoSeeks)).toEqual([]);
  expect((await playback(video)).paused).toBe(false);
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
