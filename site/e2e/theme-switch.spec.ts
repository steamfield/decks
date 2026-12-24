import { expect } from "@playwright/test";
import { test } from "./fixtures/test";

test("picking another theme in theme.json shows the same slide in it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const section = page.locator("#themes");
  await section.getByRole("group", { name: "theme.json" }).scrollIntoViewIfNeeded();
  const stage = (theme: string) => section.locator(`[data-theme-build="${theme}"]`);
  await expect(stage("planes")).toHaveCSS("opacity", "1");
  await expect(stage("spot")).toHaveCSS("opacity", "0");
  const next = section.getByRole("button", { name: "Next" });
  await next.click();
  await next.click();
  await expect(section.getByText("Slide 3 of 10")).toBeVisible();
  await section.getByText("spot", { exact: false }).and(section.locator("label")).click();
  await expect(section.getByRole("radio", { name: "spot" })).toBeChecked();
  await expect(section.getByRole("img", { name: /in the spot theme/ })).toBeVisible();
  await expect(stage("planes")).toHaveCSS("opacity", "0");
  await expect(stage("spot")).toHaveCSS("opacity", "1");
  // It is on the slide the reader left.
  const deck = stage("spot").locator("iframe");
  await expect(deck).toBeVisible({ timeout: 20_000 });
  await expect(
    deck.contentFrame().locator('[data-deck-active][data-deck-slide="3"]'),
  ).toBeVisible();
});
