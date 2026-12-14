/**
 * The video fixture slides in examples/parity, what they set, and readers for a video element's
 * playback state, shared by the e2e/video*.spec.ts files.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { slideNo } from "./parity.fixture";

/** The slide whose video has no `at`, so it plays on arrival. */
export const onArrival = slideNo("video");
/** The slide whose trimmed video plays on click 1. */
export const onClick = slideNo("video-at");
/** The slide whose muted video loops under three steps. */
export const looping = slideNo("video-loop");

export const ARRIVAL_LABEL = "Colour bars with a steady tone";
export const CLICK_LABEL = "Colour bars, seconds one to three";
export const LOOP_LABEL = "Colour bars on a loop";
// The trims the fixtures set, in seconds.
export const CLICK_START = 1;
export const CLICK_END = 3;
export const LOOP_START = 1;

/** The slide the audience sees in the play view. */
export const active = (page: Page) => page.locator("[data-deck-active]");

/** What a video element reports about its playback. */
export interface Playback {
  paused: boolean;
  muted: boolean;
  time: number;
}

/** Reads the video's paused, muted and current time once. */
export function playback(video: Locator): Promise<Playback> {
  return video.evaluate((element: HTMLVideoElement) => ({
    paused: element.paused,
    muted: element.muted,
    time: element.currentTime,
  }));
}

/** Waits until the video plays, with sound as given, and has moved past `from`. */
export async function expectPlaying(video: Locator, muted: boolean, from = 0) {
  await expect
    .poll(() => playback(video))
    .toEqual({ paused: false, muted, time: expect.any(Number) });
  await expect.poll(async () => (await playback(video)).time).toBeGreaterThan(from);
}

/** Waits until the video is paused at `time`, muted as given when given. */
export async function expectStill(video: Locator, time: number, muted?: boolean) {
  await expect
    .poll(() => playback(video))
    .toEqual({ paused: true, muted: muted ?? expect.any(Boolean), time });
}
