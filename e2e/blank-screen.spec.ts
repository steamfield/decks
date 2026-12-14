import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/deck.fixture";
import { paintAt } from "./fixtures/paint";

const BLACK = 0x000000;
const WHITE = 0xffffff;

async function openDeck(page: Page) {
  await page.goto("/#/2?clicks=1");
  await expect(page.getByRole("heading", { name: "Three steps", exact: true })).toBeVisible();
}

/** The colour painted at the centre and at the bottom-left corner, where the tray sits. */
async function paint(page: Page) {
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  return paintAt(page, [
    { x: width / 2, y: height / 2 },
    { x: 8, y: height - 8 },
  ]);
}

async function expectBlank(page: Page, colour: number) {
  await expect(page.getByRole("region", { name: "Blank screen" })).toBeVisible();
  await expect.poll(() => paint(page)).toEqual([colour, colour]);
}

async function openPresenter(page: Page) {
  const opened = page.waitForEvent("popup");
  await page.keyboard.press("p");
  const presenter = await opened;
  await expect(presenter.getByRole("region", { name: "Current slide" })).toBeVisible();
  return presenter;
}

test("b and . blank the play view black over the slide and the tray; pressing again shows it", async ({
  page,
}) => {
  await openDeck(page);
  for (const key of ["b", "."]) {
    await page.keyboard.press(key);
    await expectBlank(page, BLACK);
    await page.keyboard.press(key);
    await expect(page.getByRole("region", { name: "Blank screen" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Three steps", exact: true })).toBeVisible();
  }
});

test("w and , blank the play view white, and w while black switches to white", async ({ page }) => {
  await openDeck(page);
  await page.keyboard.press(",");
  await expectBlank(page, WHITE);
  await page.keyboard.press("b");
  await expectBlank(page, BLACK);
  await page.keyboard.press("w");
  await expectBlank(page, WHITE);
  await expect(page).toHaveURL(/#\/2\?clicks=1$/);
});

test("b in the presenter blanks the audience and the presenter keeps its boxes under a banner", async ({
  page,
}) => {
  await openDeck(page);
  const presenter = await openPresenter(page);
  await presenter.keyboard.press("b");
  await expect(
    presenter.getByText("Audience screen is black. Press b to show it.", { exact: true }),
  ).toBeVisible();
  await expectBlank(page, BLACK);
  await expect(presenter.getByRole("region", { name: "Blank screen" })).toHaveCount(0);
  await expect(
    presenter.getByRole("region", { name: "Current slide" }).getByRole("listitem"),
  ).toHaveText(["First point"]);
  await presenter.keyboard.press("w");
  await expect(
    presenter.getByText("Audience screen is white. Press w to show it.", { exact: true }),
  ).toBeVisible();
  await expectBlank(page, WHITE);
});

test("while blank, ArrowRight in the presenter shows the slide without moving; the next press moves", async ({
  page,
}) => {
  await openDeck(page);
  const presenter = await openPresenter(page);
  await presenter.keyboard.press("b");
  await expectBlank(page, BLACK);
  await presenter.keyboard.press("ArrowRight");
  await expect(page.getByRole("region", { name: "Blank screen" })).toHaveCount(0);
  await expect(presenter.getByText(/^Audience screen is/)).toHaveCount(0);
  await expect(page).toHaveURL(/#\/2\?clicks=1$/);
  await presenter.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/#\/2\?clicks=2$/);
  await expect(page.getByRole("listitem")).toHaveText(["First point", "Second point"]);
});

test("a window opened while the room is blank joins blank", async ({ page, context }) => {
  await openDeck(page);
  await page.keyboard.press("b");
  await expectBlank(page, BLACK);
  const third = await context.newPage();
  await third.goto(new URL("/#/1", page.url()).href);
  await expect(third).toHaveURL(/#\/2\?clicks=1$/);
  await expectBlank(third, BLACK);
});

test("a blank screen is not in the URL, so reloading the only window shows the slide", async ({
  page,
}) => {
  await openDeck(page);
  await page.keyboard.press("b");
  await expectBlank(page, BLACK);
  await expect(page).toHaveURL(/#\/2\?clicks=1$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Three steps", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Blank screen" })).toHaveCount(0);
});
