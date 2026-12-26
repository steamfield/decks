import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { guideId } from "../src/lib/guide";
import { test } from "./fixtures/test";

const MOTION = `/docs/${guideId("motion.md")}/`;

/** The title of the slide the `cube` demo ends on. */
const CUBE = "Part two: what we changed.";

/** The figure of a choice, by its legend. */
const choice = (page: Page, legend: string) =>
  page.getByRole("figure").filter({ has: page.getByRole("group", { name: legend, exact: true }) });
const playerOf = (figure: ReturnType<typeof choice>) =>
  figure.getByRole("group", { name: /^Deck player:/ });
const pageHeight = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight);

/** Scrolls a choice's stage into view and waits for its deck. */
async function goLive(page: Page, legend: string) {
  const figure = choice(page, legend);
  await figure.locator("[data-deck-demo-player]").scrollIntoViewIfNeeded();
  await expect(playerOf(figure).getByRole("status")).toContainText("Live deck", {
    timeout: 20_000,
  });
  return figure;
}

test("picking a transition shows its code and plays it in the deck already open", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(MOTION);
  const figure = await goLive(page, "transition");
  await expect(figure.getByText("transition: carry")).toBeVisible();
  const frame = await figure.locator("iframe").elementHandle();
  const height = await pageHeight(page);

  // The radio covers its label, so a click on the text lands on it.
  await figure.getByRole("radio", { name: "cube" }).check({ force: true });
  await expect(figure.getByText("transition: cube")).toBeVisible();
  await expect(figure.getByText("transition: carry")).toBeHidden();
  await expect(figure.locator("iframe").contentFrame().getByText(CUBE)).toBeVisible();
  await expect(playerOf(figure)).toHaveAttribute("data-phase", "ready");
  expect(await figure.locator("iframe").evaluate((now, before) => now === before, frame)).toBe(
    true,
  );
  expect(await pageHeight(page)).toBe(height);
});

test("arrow keys on the options pick the next one and leave the player's step alone", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(MOTION);
  const figure = await goLive(page, "transition");
  await figure.getByRole("radio", { name: "carry" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(figure.getByRole("radio", { name: "fade" })).toBeChecked();
  // With reduced motion a pick rests on the option's last step.
  await expect(playerOf(figure).getByText("Slide 2 of 2 · Step 1 of 1")).toBeVisible();
});

test("stepping a demo marks the lines each step runs", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(MOTION);
  const figure = page
    .getByRole("figure")
    .filter({ has: page.locator("[data-deck-demo-player]") })
    .filter({ hasText: "privacy review" });
  const live = playerOf(figure);
  await figure.locator("[data-deck-demo-player]").scrollIntoViewIfNeeded();
  await expect(live.getByRole("status")).toContainText("Live deck", { timeout: 20_000 });
  const running = figure.locator("[data-running]");
  await expect(running).toContainText([/<Step at=\{2\}/, /review cleared/, /<\/Step>/]);
  // Shiki paints a background on every token, which would cover the line's tint.
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.reload();
    await expect(running).toHaveCount(3, { timeout: 20_000 });
    const painted = await running.first().evaluate((line) => ({
      line: getComputedStyle(line).backgroundColor,
      block: getComputedStyle(line.closest("pre") as Element).backgroundColor,
      tokens: [...new Set([...line.children].map((t) => getComputedStyle(t).backgroundColor))],
    }));
    expect(painted.line).not.toBe(painted.block);
    expect(painted.line).not.toBe("rgba(0, 0, 0, 0)");
    expect(painted.tokens).toEqual(["rgba(0, 0, 0, 0)"]);
    const contrast = await new AxeBuilder({ page })
      .include(".deck-demo pre:has([data-running])")
      .withRules("color-contrast")
      .analyze();
    expect(contrast.violations).toEqual([]);
  }
  const height = await pageHeight(page);
  await live.getByRole("button", { name: "Step back" }).click();
  await expect(running).toContainText([/<Step at=\{1\}/, /privacy review/, /<\/Step>/]);
  await live.getByRole("button", { name: "Step back" }).click();
  await expect(running).toHaveCount(0);
  expect(await pageHeight(page)).toBe(height);
});

for (const scheme of ["light", "dark"] as const) {
  test(`a choice with its player live passes axe in ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto(MOTION);
    await goLive(page, "transition");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}

test("a demo's code has the padding and type size of the page's other code", async ({ page }) => {
  await page.goto(MOTION);
  const look = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((element) => {
        const { paddingTop, paddingLeft, fontSize, lineHeight } = getComputedStyle(element);
        return {
          paddingTop,
          paddingLeft,
          fontSize,
          lineHeight: Math.round(Number.parseFloat(lineHeight)),
        };
      });
  expect(await look(".deck-demo pre")).toEqual(
    await look("[data-code-block]:not(.deck-demo *) pre"),
  );
});

for (const width of [1440, 360]) {
  test(`at ${width}px a table's names stay whole and the page does not scroll sideways`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [MOTION, `/docs/${guideId("themes.md")}/`]) {
      await page.goto(path);
      const broken = await page.locator("td:first-child code").evaluateAll((names) =>
        names
          // A cell that is the name alone; a name in a sentence may break at its hyphen.
          .filter((name) => name.textContent === name.closest("td")?.textContent?.trim())
          .filter((name) => !name.textContent?.includes(" ") && name.getClientRects().length > 1)
          .map((name) => name.textContent),
      );
      expect(broken).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
    }
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("every option shows its code under its name", async ({ page }) => {
    await page.goto(MOTION);
    for (const name of ["carry", "push", "cube", "cut"]) {
      const option = page.locator(`[data-demo-option="${name}"]`);
      await expect(option.getByText(name, { exact: true })).toBeVisible();
      await expect(option.locator("pre")).toContainText(`transition: ${name}`);
    }
  });
});
