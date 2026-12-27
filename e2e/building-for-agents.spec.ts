import { expect, type Page, test } from "@playwright/test";
import { deckServer } from "./fixtures/deck-server";

let server: Awaited<ReturnType<typeof deckServer>>;

test.beforeAll(async ({ browser }) => {
  server = await deckServer(browser, "examples/building-for-agents", "?motion=instant");
});
test.afterAll(() => server.close());

const picture = (page: Page) =>
  page.locator("[data-deck-active]").getByRole("img", { name: /^Night drive/ });
const still = (page: Page) => picture(page).locator("> g");
const scene = (page: Page) => page.locator("[data-deck-active] canvas");

// Without a GPU a frame of the night drive takes seconds. None of these tests looks at its shading.
test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    WebGL2RenderingContext.prototype.drawArrays = () => {};
    WebGL2RenderingContext.prototype.drawElements = () => {};
  }),
);

test("a cover opened in a hidden window goes live once the window is shown", async ({ page }) => {
  await page.addInitScript(() => {
    const visibility = { hidden: true };
    Object.defineProperty(document, "hidden", { get: () => visibility.hidden });
    window.addEventListener("show-window", () => {
      visibility.hidden = false;
      document.dispatchEvent(new Event("visibilitychange"));
    });
  });
  await page.clock.install();
  await page.goto(server.url);
  // An untouched canvas is 300 wide: another width means the scene has loaded and is waiting.
  await expect(scene(page)).not.toHaveJSProperty("width", 300);
  await page.clock.runFor(5000);
  await expect(still(page)).toHaveCSS("opacity", "0");
  await page.evaluate(() => window.dispatchEvent(new Event("show-window")));
  await expect(scene(page)).toHaveCSS("opacity", "1");
});

test("a night drive that loses its graphics context leaves the still in its place", async ({
  page,
}) => {
  await page.goto(server.url);
  await expect(scene(page)).toHaveCSS("opacity", "1");
  await scene(page).evaluate((canvas: HTMLCanvasElement) => {
    canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  });
  await expect(still(page)).toHaveCSS("opacity", "1");
  await expect(scene(page)).toHaveCSS("opacity", "0");
});

test("the deck is not settled while its cover shows neither picture", async ({ page }) => {
  await page.route(/scene\/night-drive/, () => {});
  await page.goto(server.url);
  // Read in the same turn as `settled()` resolves: a moment later the still is up either way.
  const opacity = await still(page).evaluate(async (group) => {
    await window.__deck?.settled();
    return getComputedStyle(group).opacity;
  });
  expect(opacity).toBe("1");
});
