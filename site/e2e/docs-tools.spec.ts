import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { guideDemos } from "../src/data/guide-demos";
import { guideId } from "../src/lib/guide";
import { test } from "./fixtures/test";

const docs = (page: string) => `/docs/${guideId(page)}/`;
const tool = (page: Page, name: string) => page.locator(`[data-docs-tool="${name}"]`);

const TOOLS = [
  { name: "theme-switch", path: docs("themes.md"), ready: "radio" },
  { name: "canvas-fit", path: docs("canvas.md"), ready: "slider" },
  { name: "motion-curve", path: docs("motion.md"), ready: "slider" },
] as const;

for (const { name, path, ready } of TOOLS) {
  test(`${name} takes its picture's place without moving the page, and passes axe`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    // The tool's height as the server sent it, before any script could mount it.
    await page.addInitScript((slot) => {
      document.addEventListener("DOMContentLoaded", () => {
        const element = document.querySelector<HTMLElement>(`[data-docs-tool="${slot}"]`);
        (window as unknown as { still?: number }).still = element?.offsetHeight;
      });
    }, name);
    await page.goto(path);
    const slot = tool(page, name);
    await slot.scrollIntoViewIfNeeded();
    await expect(slot.getByRole(ready).first()).toBeAttached();
    const still = await page.evaluate(() => (window as unknown as { still: number }).still);
    const live = await slot.evaluate((element) => (element as HTMLElement).offsetHeight);
    expect(Math.abs(live - still)).toBeLessThanOrEqual(2);
    const results = await new AxeBuilder({ page })
      .include(`[data-docs-tool="${name}"]`)
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}

test("the canvas tool reports the size the guide's table gives a 4:3 window", async ({ page }) => {
  await page.goto(docs("canvas.md"));
  const slot = tool(page, "canvas-fit");
  await slot.scrollIntoViewIfNeeded();
  await expect(slot.getByText("1920 × 1080")).toHaveCount(2, { timeout: 20_000 });
  await slot.getByRole("radio", { name: "4:3" }).check({ force: true });
  await expect(slot.getByText("1920 × 1440")).toBeVisible();
  await expect(slot.getByText("0.833")).toBeVisible();
});

test("the template gallery links each picture to its section", async ({ page }) => {
  await page.goto(docs("motion-templates.md"));
  const templates = guideDemos().filter(
    (demo) => demo.page === "motion-templates.md" && !demo.first.startsWith("device-"),
  );
  for (const { first } of templates.slice(0, 3))
    await expect(page.locator(".template-gallery").getByRole("link", { name: first })).toHaveCount(
      1,
    );
  await page
    .locator(".template-gallery")
    .getByRole("link", { name: templates[2]?.first ?? "" })
    .click();
  await expect(page).toHaveURL(new RegExp(`#${templates[2]?.first}$`));
  await expect(page.getByRole("heading", { name: templates[2]?.first ?? "" })).toBeInViewport();
});
