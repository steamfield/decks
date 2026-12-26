import { expect, test } from "@playwright/test";
import { deckDriver } from "./fixtures/deck-driver";
import { deckServer } from "./fixtures/deck-server";

let server: Awaited<ReturnType<typeof deckServer>>;

test.beforeAll(async ({ browser }) => {
  server = await deckServer(browser, "examples/agent-experience");
});
test.afterAll(() => server.close());

const active = "[data-deck-active]";

test("a deck shown without motion has each state's words and no live room", async ({ page }) => {
  await page.goto(`${server.url}?motion=instant#/2`);
  const slide = page.locator(active);
  await expect(slide.getByRole("heading", { level: 1 })).toHaveText(
    "I built rr to run my tests on other machines.",
  );
  await page.keyboard.press("ArrowRight");
  await expect(slide.getByRole("heading", { level: 1 })).toHaveText(
    "It had a spinner, colorsand a progress bar.",
  );
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("keys pressed faster than the room moves still end on the right state", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${server.url}#/1`);
  const driver = deckDriver(page);
  await driver.settled();
  for (const key of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft"])
    await page.keyboard.press(key);
  await expect(page).toHaveURL(/#\/2\?clicks=1$/);
  await expect(page.locator(active).getByRole("heading", { level: 1 })).toHaveText(
    /a progress bar/,
  );
  await driver.settled();
  expect(errors).toEqual([]);
});
