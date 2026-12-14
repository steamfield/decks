/**
 * The presenter's control for the audience's video: progress, Play and Pause, `k`, and the
 * notice when the audience's browser silenced the sound.
 */
import { expect, type Page } from "@playwright/test";
import { settled } from "./fixtures/deck-driver";
import { test } from "./fixtures/parity.fixture";
import {
  ARRIVAL_LABEL,
  active,
  CLICK_LABEL,
  expectPlaying,
  LOOP_LABEL,
  looping,
  onArrival,
  onClick,
  playback,
} from "./fixtures/video";

const SOUND_OFF = "Sound off on the audience screen. Click it once, or press k there.";

/** An audience window playing `slide`'s video and a presenter beside it. */
async function talkOn(page: Page, newPage: () => Promise<Page>, slide: number, label: string) {
  await page.goto(`/#/${slide}`);
  await settled(page);
  const audienceVideo = active(page).getByLabel(label);
  const presenter = await newPage();
  await presenter.goto(`/#/presenter/${slide}`);
  await settled(presenter);
  const status = presenter.getByRole("contentinfo", { name: "Presentation status" });
  return { audienceVideo, presenter, status };
}

test("the presenter shows the audience video's progress and pauses it with its button", async ({
  page,
  context,
}) => {
  const { audienceVideo, status } = await talkOn(
    page,
    () => context.newPage(),
    onArrival,
    ARRIVAL_LABEL,
  );
  await expectPlaying(audienceVideo, false);
  await status.getByRole("button", { name: "Pause" }).click();
  await expect.poll(async () => (await playback(audienceVideo)).paused).toBe(true);
  await expect(status.getByRole("button", { name: "Play" })).toBeVisible();
  // A viewer's seek on the audience screen reaches the presenter.
  await audienceVideo.evaluate((video: HTMLVideoElement) => {
    video.currentTime = 2.5;
  });
  await expect(status.getByText("0:02 / 0:06")).toBeVisible();
  await status.getByRole("button", { name: "Play" }).click();
  await expectPlaying(audienceVideo, false, 2.5);
  await expect(status.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("k in the presenter toggles the audience video and leaves its own still frame", async ({
  page,
  context,
}) => {
  const { audienceVideo, presenter, status } = await talkOn(
    page,
    () => context.newPage(),
    onArrival,
    ARRIVAL_LABEL,
  );
  await expect(status.getByRole("button", { name: "Pause" })).toBeVisible();
  await presenter.keyboard.press("k");
  await expect.poll(async () => (await playback(audienceVideo)).paused).toBe(true);
  await presenter.keyboard.press("k");
  await expectPlaying(audienceVideo, false);
  const own = presenter.getByRole("region", { name: "Current slide" }).getByLabel(ARRIVAL_LABEL);
  expect(await playback(own)).toEqual({ paused: true, muted: true, time: 0 });
});

test("the presenter hides the video control on a slide without a video", async ({
  page,
  context,
}) => {
  const { presenter, status } = await talkOn(
    page,
    () => context.newPage(),
    onArrival,
    ARRIVAL_LABEL,
  );
  await expect(status.getByRole("button", { name: "Pause" })).toBeVisible();
  await presenter.keyboard.press("Home");
  await expect(page).toHaveURL(/#\/1$/);
  await settled(page);
  await expect(status.getByText("1 / ")).toBeVisible();
  await expect(status.getByRole("button", { name: /^(Play|Pause)$/ })).toHaveCount(0);
});

test("the presenter says the sound is off when the audience fell back to muted playback", async ({
  page,
  context,
}) => {
  const { audienceVideo, status } = await talkOn(
    page,
    () => context.newPage(),
    onArrival,
    ARRIVAL_LABEL,
  );
  await expect(status.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(status.getByText(SOUND_OFF)).toHaveCount(0);
  // The state the autoplay fallback leaves: playing, muted, though the Video has sound.
  await audienceVideo.evaluate((video: HTMLVideoElement) => {
    video.muted = true;
  });
  await expect(status.getByText(SOUND_OFF)).toBeVisible();
});

test("a video muted by its author shows no sound-off notice", async ({ page, context }) => {
  const { status } = await talkOn(page, () => context.newPage(), looping, LOOP_LABEL);
  await expect(status.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(status.getByText(/ \/ 0:01$/)).toBeVisible();
  await expect(status.getByText(SOUND_OFF)).toHaveCount(0);
});

test("a presenter opened beside a paused video offers Play, and Play starts it", async ({
  page,
  context,
}) => {
  // Before its click the video waits paused at its start, so it sends no media events.
  const { audienceVideo, presenter, status } = await talkOn(
    page,
    () => context.newPage(),
    onClick,
    CLICK_LABEL,
  );
  await expect(status.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(status.getByText("0:00 / 0:02")).toBeVisible();
  // The overview unmounts the control; coming back asks again.
  await presenter.keyboard.press("o");
  await presenter.keyboard.press("Escape");
  await status.getByRole("button", { name: "Play" }).click();
  await expect.poll(async () => (await playback(audienceVideo)).paused).toBe(false);
});
