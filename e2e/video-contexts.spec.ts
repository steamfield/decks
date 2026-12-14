import { expect, type Locator, type Page } from "@playwright/test";
import { settled } from "./fixtures/deck-driver";
import { slideNo, test } from "./fixtures/parity.fixture";

const onArrival = slideNo("video");
const onClick = slideNo("video-at");

const ARRIVAL_LABEL = "Colour bars with a steady tone";
const CLICK_LABEL = "Colour bars, seconds one to three";
const LOOP_LABEL = "Colour bars on a loop";
// The trimmed starts the fixtures set, in seconds.
const CLICK_START = 1;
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

declare global {
  interface Window {
    videoPlays?: string[];
  }
}

/** From the next load, records the label of every video that starts playing on the page. */
async function recordPlays(page: Page) {
  await page.addInitScript(() => {
    const plays: string[] = [];
    window.videoPlays = plays;
    document.addEventListener(
      "play",
      (event) => {
        if (event.target instanceof HTMLVideoElement) plays.push(event.target.ariaLabel ?? "");
      },
      true,
    );
  });
}

async function expectAllStill(page: Page, scope: Locator, expected: Record<string, number>) {
  for (const [label, start] of Object.entries(expected))
    await expectStill(scope.getByLabel(label), start, true);
  expect(await page.evaluate(() => window.videoPlays)).toEqual([]);
}

test("The presenter's Current and Next show each video paused at its start", async ({
  page,
  deck,
}) => {
  await recordPlays(page);
  await page.goto(`/#/presenter/${onArrival}`);
  await deck.settled();
  await expectAllStill(page, page.getByRole("region", { name: "Current slide" }), {
    [ARRIVAL_LABEL]: 0,
  });
  await expectAllStill(page, page.getByRole("region", { name: "Next" }), {
    [CLICK_LABEL]: CLICK_START,
  });
});

test("Overview tiles show each video paused at its start", async ({ page, deck }) => {
  await recordPlays(page);
  await page.goto(`/#/overview/${onArrival}`);
  await deck.settled();
  await expectAllStill(page, page.locator('[data-deck-context="overview"]'), {
    [ARRIVAL_LABEL]: 0,
    [CLICK_LABEL]: CLICK_START,
    [LOOP_LABEL]: LOOP_START,
  });
});

test("Print shows every video paused at its start", async ({ page, deck }) => {
  await recordPlays(page);
  await page.goto("/#/print");
  await deck.settled();
  const pages = page.locator(`[data-deck-slide="${onClick}"]`);
  await expect(pages).toHaveCount(2);
  for (const index of [0, 1])
    await expectStill(pages.nth(index).getByLabel(CLICK_LABEL), CLICK_START, true);
  await expectAllStill(page, page.locator(`[data-deck-slide="${onArrival}"]`), {
    [ARRIVAL_LABEL]: 0,
  });
});

test("With the presenter and overview open only the audience's video plays", async ({
  page,
  context,
  deck,
}) => {
  await deck.goto(onArrival);
  const presenter = await context.newPage();
  await recordPlays(presenter);
  await presenter.goto(`/#/presenter/${onArrival}`);
  const overview = await context.newPage();
  await recordPlays(overview);
  await overview.goto(`/#/overview/${onArrival}`);
  for (const other of [presenter, overview]) await settled(other);
  const playing = (target: Page) =>
    target
      .locator("video")
      .evaluateAll((videos: HTMLVideoElement[]) =>
        videos.filter((video) => !video.paused).map((video) => video.ariaLabel),
      );
  await expect.poll(() => playing(page)).toEqual([ARRIVAL_LABEL]);
  for (const other of [presenter, overview]) {
    await expect(other.getByLabel(ARRIVAL_LABEL).first()).toBeVisible();
    expect(await playing(other)).toEqual([]);
    expect(await other.evaluate(() => window.videoPlays)).toEqual([]);
  }
});

const instantModes: [string, (page: Page) => Promise<void>, string][] = [
  ["?motion=instant", async () => {}, `/?motion=instant#/${onArrival}`],
  ["reduced motion", (page) => page.emulateMedia({ reducedMotion: "reduce" }), `/#/${onArrival}`],
];

for (const [mode, setUp, url] of instantModes)
  test(`Under ${mode} a video waits at its start until Play video is pressed`, async ({
    page,
    deck,
  }) => {
    await setUp(page);
    await page.goto(url);
    await deck.settled();
    const video = active(page).getByLabel(ARRIVAL_LABEL);
    await expectStill(video, 0);
    const play = active(page).getByRole("button", { name: "Play video" });
    await play.click();
    await expectPlaying(video, false);
    await expect(play).toBeHidden();
  });
