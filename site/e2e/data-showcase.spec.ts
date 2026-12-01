import { expect } from "@playwright/test";
import { site } from "../src/config";
import { loadDataShowcase } from "../src/data/data-showcase";
import { test } from "./fixtures/test";

const slides = loadDataShowcase(site.dataShowcase.example);
const byLength = slides.toSorted((a, b) => a.lines - b.lines);
const [first] = slides;
const [shortest] = byLength;
const longest = byLength.at(-1);
if (!first || !shortest || !longest) throw new Error("Missing data showcase slides");

for (const width of [1440, 390]) {
  test(`at ${width}px the data showcase keeps Install in place as the source changes`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#data");
    const showcase = page.locator("#data");
    const player = showcase.getByRole("group", { name: /^Deck player:/ });
    await player.scrollIntoViewIfNeeded();
    await expect(player.getByRole("status")).toContainText("Live deck", { timeout: 20_000 });
    const source = (file: string) => showcase.getByRole("region", { name: `Source for ${file}` });
    await expect(source(first.file)).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    // Use document coordinates because clicking the slide rail can scroll the viewport.
    const installTop = () =>
      page.locator("#install").evaluate((section) => section.getBoundingClientRect().top + scrollY);
    const initialTop = await installTop();
    const rail = player.getByRole("navigation", { name: "Slides" });
    for (const slide of [longest, shortest]) {
      await rail.getByRole("button").nth(slides.indexOf(slide)).click();
      await expect(source(slide.file)).toBeVisible();
      await expect(showcase.getByRole("figure")).toHaveCount(1);
      await expect.poll(installTop).toBe(initialTop);
    }
  });
}
