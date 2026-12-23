/** Image readiness affects capture but never advances the film clock. */
import { expect } from "@playwright/test";
import { startSettling, test } from "./fixtures/deck.fixture";

for (const outcome of ["load", "error", "leave", "visible lazy load"]) {
  test(`An active image holds settle until ${outcome} without reporting motion`, async ({
    page,
    deck,
    motionClock,
  }) => {
    await deck.goto(1);
    await motionClock.pauseAt();
    const request = page.waitForRequest("**/held.svg");
    const gate = Promise.withResolvers<void>();
    await page.route("**/held.svg", async (route) => {
      await gate.promise;
      await route.fulfill(
        outcome === "error"
          ? { status: 404 }
          : {
              contentType: "image/svg+xml",
              body: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
            },
      );
    });
    await page.locator("[data-deck-active]").evaluate((slide, lazy) => {
      const image = new Image(100, 100);
      if (lazy) image.loading = "lazy";
      image.src = "/held.svg";
      slide.append(image);
    }, outcome === "visible lazy load");
    await request;
    const state = await startSettling(page);
    try {
      await motionClock.step(100);
      expect(await state.evaluate((s) => s.done)).toBe(false);
      expect(await page.evaluate(() => window.__deck?.busy())).toEqual([]);
      await page.clock.resume();
      if (outcome === "leave") await page.keyboard.press("ArrowRight");
      else gate.resolve();
      await state.evaluate((s) => s.promise);
    } finally {
      gate.resolve();
      await state.dispose();
    }
  });
}

test("An empty source and an offscreen lazy image do not block a capture", async ({
  page,
  deck,
}) => {
  await deck.goto(1);
  const gate = Promise.withResolvers<void>();
  await page.route("**/lazy.png", async (route) => {
    await gate.promise;
    await route.abort();
  });
  try {
    await page.locator("[data-deck-active]").evaluate((slide) => {
      const empty = new Image();
      empty.src = "";
      const lazy = new Image(100, 100);
      lazy.loading = "lazy";
      lazy.style.cssText = "position:absolute;top:20000px";
      lazy.src = "/lazy.png";
      slide.append(empty, lazy);
    });
    await deck.settled();
  } finally {
    gate.resolve();
  }
});
