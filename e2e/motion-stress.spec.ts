import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/deck.fixture";
import { near } from "./fixtures/near";

test.use({
  baseURL: async ({ deckServer }, use) => {
    await use((await deckServer("examples/motion-stress")).url);
  },
  viewport: { width: 1920, height: 1080 },
});

function widths(page: Page) {
  return page
    .getByRole("img", { name: "Fill" })
    .evaluateAll((bars) => bars.map((bar) => bar.getBoundingClientRect().width));
}

test("Two rapid presses leave both rails where a direct visit does", async ({ page, deck }) => {
  await deck.goto(1);
  await deck.press("ArrowRight");
  await deck.press("ArrowRight");
  await expect(page).toHaveURL(/#\/1\?clicks=2$/);
  await deck.settled();
  const played = await widths(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Two timelines share a click." })).toBeVisible();
  await deck.settled();
  const direct = await widths(page);
  expect(near(direct, [1500, 1500])).toEqual([1500, 1500]);
  expect(near(played, direct)).toEqual(direct);
});

test("The rebuilt rail reaches sixty percent and Back restores forty-five", async ({
  page,
  deck,
}) => {
  await deck.goto(2, 1);
  await deck.press("ArrowRight");
  await deck.settled();
  expect(near(await widths(page), [900])).toEqual([900]);
  await deck.press("ArrowLeft");
  await deck.settled();
  expect(near(await widths(page), [675])).toEqual([675]);
});

test("Back midway through a long second leg restores the first stop", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(4, 1);
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.step(1000);
  const [moving] = await widths(page);
  expect(moving).toBeGreaterThan(675);
  expect(moving).toBeLessThan(1500);
  await deck.press("ArrowLeft");
  await motionClock.settle();
  expect(near(await widths(page), [675])).toEqual([675]);
});
