import { expect } from "@playwright/test";
import { deckDriver } from "./fixtures/deck-driver";
import { slideNo, test } from "./fixtures/parity.fixture";

test("display and inline math are visible and KaTeX's stylesheet applies", async ({ page }) => {
  await deckDriver(page).goto(slideNo("math"));
  const slide = page.locator("[data-deck-active]");
  const display = slide.locator(".katex-display");
  const inline = slide.locator("p .katex").first();
  await expect(display).toBeVisible();
  await expect(inline).toBeVisible();
  await expect(display.locator(".katex").first()).toHaveCSS("font-family", /^KaTeX_/);
});
