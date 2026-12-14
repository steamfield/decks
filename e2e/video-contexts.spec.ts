import { expect, type Locator, type Page } from "@playwright/test";
import { settled } from "./fixtures/deck-driver";
import { test } from "./fixtures/parity.fixture";
import {
  ARRIVAL_LABEL,
  active,
  CLICK_LABEL,
  CLICK_START,
  expectPlaying,
  expectStill,
  LOOP_LABEL,
  LOOP_START,
  onArrival,
  onClick,
} from "./fixtures/video";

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

test("Under reduced motion a video waits at its start until Play video is pressed", async ({
  page,
  deck,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/#/${onArrival}`);
  await deck.settled();
  const video = active(page).getByLabel(ARRIVAL_LABEL);
  await expectStill(video, 0);
  const play = active(page).getByRole("button", { name: "Play video" });
  await play.click();
  await expectPlaying(video, false);
  await expect(play).toBeHidden();
});

test("Under ?motion=instant alone a video shows its still frame with no button", async ({
  page,
  deck,
}) => {
  await recordPlays(page);
  await page.goto(`/?motion=instant#/${onArrival}`);
  await deck.settled();
  await expectStill(active(page).getByLabel(ARRIVAL_LABEL), 0);
  await expect(active(page).getByRole("button", { name: "Play video" })).toHaveCount(0);
  expect(await page.evaluate(() => window.videoPlays)).toEqual([]);
});
