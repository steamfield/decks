/** A held position leaves the audience controls live. */

import { expect, type Page } from "@playwright/test";
import { boot, step } from "./fixtures/embed.fixture";
import { lastSlide, settle, test } from "./fixtures/transitions";

async function holdEnd(page: Page) {
  const gate = Promise.withResolvers<void>();
  await page.route(
    (url) => url.pathname === `/${lastSlide.file}`,
    async (route) => {
      await gate.promise;
      await route.continue();
    },
  );
  return gate.resolve;
}

test("Blank, unblank and browser Back work during a held End", async ({ page }) => {
  const release = await holdEnd(page);
  try {
    await page.goto("/#/1");
    const title = page.getByRole("heading", { name: "Motion", exact: true });
    await expect(title).toBeVisible();
    await page.keyboard.press("End");
    await expect(page).toHaveURL(new RegExp(`#/${lastSlide.no}$`));
    const blank = page.getByRole("region", { name: "Blank screen" });
    await page.keyboard.press("b");
    await expect(blank).toBeVisible();
    await page.keyboard.press("b");
    await expect(blank).toHaveCount(0);
    await expect(title).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/#\/1$/);
    await settle(page);
    release();
    await page.evaluate((no) => window.__deck?.preload(no), lastSlide.no);
    await settle(page);
    await expect(title).toBeVisible();
  } finally {
    release();
  }
});

for (const cmd of ["go", "show"]) {
  test(`An embedded ${cmd} keeps its motion setting across a held jump`, async ({ page }) => {
    const release = await holdEnd(page);
    await page.route("**/embed-host.html*", (route) =>
      route.fulfill({ path: "e2e/fixtures/embed-host.html" }),
    );
    try {
      await boot(page, "/", "/?decks-bridge=1#/1");
      const frame = page.frame({ url: (url) => url.searchParams.has("decks-bridge") });
      if (!frame) throw new Error("No deck frame");
      const result = step(page, cmd, 1, { slide: lastSlide.no, direction: "backward" });
      await page.waitForFunction(() =>
        window.embedMessages.some((m) => m.requestId === 1 && m.settled === false),
      );
      await expect(frame.getByRole("heading", { name: "Motion", exact: true })).toBeVisible();
      release();
      await result;
      await expect(frame.locator("[data-deck-active]")).toHaveAttribute(
        "data-deck-slide",
        String(lastSlide.no),
      );
      const directions = await frame.evaluate(() => window.e2eNavAttributes);
      if (cmd === "go") expect(directions).toContain("backward");
      else expect(directions).toEqual([]);
    } finally {
      release();
    }
  });
}

test("End during a running push keeps the already committed slide", async ({ page }) => {
  const release = await holdEnd(page);
  try {
    await page.goto("/#/17");
    await expect(page.getByRole("heading", { name: "Keep moving." })).toBeVisible();
    await page.evaluate(() => window.__deck?.preload(17));
    await page.addStyleTag({
      content: "::view-transition-new(root) { animation-play-state:paused !important }",
    });
    await page.keyboard.press("ArrowRight");
    await page.evaluate(() => window.e2eTransition?.ready);
    await page.keyboard.press("End");
    await expect(page).toHaveURL(new RegExp(`#/${lastSlide.no}$`));
    await expect(page.locator("html")).not.toHaveAttribute("data-deck-transition");
    await expect(page.getByRole("heading", { name: "Change the scale." })).toBeVisible();
    await page.keyboard.press("Home");
    await expect(page).toHaveURL(/#\/1$/);
  } finally {
    release();
  }
});

test("Blanking and unblanking preserve the held move's forced direction", async ({ page }) => {
  const release = await holdEnd(page);
  try {
    await page.goto("/#/1");
    await expect(page.getByRole("heading", { name: "Motion", exact: true })).toBeVisible();
    await page.evaluate(async () => {
      const module = performance
        .getEntriesByType("resource")
        .find((entry) => new URL(entry.name).pathname.endsWith("/transitions/transition.ts"));
      if (!module) throw new Error("Missing transition module");
      const { forceNextDirection } = await import(module.name);
      forceNextDirection("backward");
    });
    await page.keyboard.press("End");
    await expect(page).toHaveURL(new RegExp(`#/${lastSlide.no}$`));
    const blank = page.getByRole("region", { name: "Blank screen" });
    await page.keyboard.press("b");
    await expect(blank).toBeVisible();
    await page.keyboard.press("b");
    await expect(blank).toHaveCount(0);
    release();
    await settle(page);
    expect(await page.evaluate(() => window.e2eNavAttributes)).toContain("backward");
  } finally {
    release();
  }
});
