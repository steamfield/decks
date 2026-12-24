import { expect } from "@playwright/test";
import { test } from "./fixtures/test";

test("picking another theme in theme.json shows the same slide in it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const section = page.locator("#themes");
  await section.getByRole("group", { name: "theme.json" }).scrollIntoViewIfNeeded();
  const next = section.getByRole("button", { name: "Next" });
  await next.click();
  await next.click();
  await expect(section.getByText("Slide 3 of 10")).toBeVisible();
  await section.getByText("spot", { exact: false }).and(section.locator("label")).click();
  await expect(section.getByRole("radio", { name: "spot" })).toBeChecked();
  await expect(section.getByRole("img", { name: /in the spot theme/ })).toBeVisible();
  // The deck in that theme is the one on screen, and it is on the slide the reader left.
  const deck = section.locator('[data-theme-build="spot"] iframe');
  await expect(deck).toBeVisible({ timeout: 20_000 });
  await expect(
    deck.contentFrame().locator('[data-deck-active][data-deck-slide="3"]'),
  ).toBeVisible();
});
