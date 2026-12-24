/** Where a themed slide says its title, value and current step come to rest. */
import { expect, type Locator } from "@playwright/test";
import { near } from "./fixtures/near";
import { publishedBox, slides, test } from "./fixtures/theme.fixture";

type Part = Parameters<typeof publishedBox>[1];

/** Waits for the published box, because a slide is measured again as it loads and grows. */
async function expectPublished(slide: Locator, part: Part, box: object | null) {
  await expect.poll(async () => near(await publishedBox(slide, part), box)).toEqual(box);
}

const marker = (index: number) => ({
  x: 130 + 500 * index,
  y: 400,
  width: index === 1 ? 0 : 60,
  height: 60,
});

test("the current step is published at every click, a marker of no width included", async ({
  page,
  deck,
}) => {
  await deck.goto(slides.rail);
  const slide = page.locator("[data-deck-active]");
  await expectPublished(slide, "current", marker(0));
  for (const key of ["ArrowRight", "ArrowRight", "ArrowLeft"]) {
    await deck.press(key);
    await deck.settled();
    const click = Number(await slide.getAttribute("data-deck-click"));
    await expectPublished(slide, "current", marker(click));
  }
});

test("a slide opened directly at a click is measured once its module arrives", async ({ page }) => {
  const held = Promise.withResolvers<void>();
  await page.route("**/slides/02-rail.mdx", async (route) => {
    await held.promise;
    await route.continue();
  });
  await page.goto(`/#/${slides.rail}?clicks=2`);
  const slide = page.locator("[data-deck-active]");
  await expect(slide).toHaveAttribute("data-deck-click", "2");
  expect(await publishedBox(slide, "current")).toBeNull();
  held.resolve();
  await expectPublished(slide, "current", marker(2));
});

test("a part's box is cleared when the part goes, and is absent when the slide has none", async ({
  page,
  deck,
}) => {
  await deck.goto(slides.rail, 1);
  const slide = page.locator("[data-deck-active]");
  await expectPublished(slide, "value", { x: 800, y: 600, width: 200, height: 60 });
  expect(await publishedBox(slide, "title")).toBeNull();
  await deck.press("ArrowRight");
  await expect(slide).toHaveAttribute("data-deck-click", "2");
  await expectPublished(slide, "value", null);
});

const landing = { x: 900, y: 200, width: 400, height: 100 };

test("a part still on its way in reports where it lands", async ({ page, deck }) => {
  await deck.goto(slides.entrance);
  await expect(page.getByText("Still on its way")).toHaveCSS("translate", "-600px 300px");
  await expectPublished(page.locator("[data-deck-active]"), "title", landing);
});

test("a scaled canvas publishes canvas pixels", async ({ page, deck }) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await deck.goto(slides.entrance);
  await expectPublished(page.locator("[data-deck-active]"), "title", landing);
});

test("steps keep the part they are given on their own element", async ({ page, deck }) => {
  await deck.goto(slides.steps);
  const named = page
    .locator("[data-deck-active]")
    .locator('[data-deck-part="support"], [data-deck-part="items"], [data-deck-part="list"]');
  await expect(named).toHaveText([
    "One step",
    "FirstSecond",
    "AlphaBeta",
    "GammaDelta",
    "NorthSouth",
  ]);
  await expect(named.first()).toHaveAttribute("data-step-state", /./);
  await expect(named.nth(2)).toHaveAttribute("data-deck-part", "items");
});

test("content that grows moves what is below it", async ({ page, deck }) => {
  await deck.goto(slides.growing);
  const slide = page.locator("[data-deck-active]");
  const before = await publishedBox(slide, "value");
  if (!before) throw new Error("The value was not published");
  await page.getByRole("button", { name: "Grow" }).click();
  await expectPublished(slide, "value", { ...before, y: Number(before.y) + 400 });
});

test("a font that arrives late is measured again", async ({ page }) => {
  const held = Promise.withResolvers<void>();
  await page.route("**/late.woff2", async (route) => {
    await held.promise;
    await route.continue();
  });
  // The page's load event waits for the font too.
  await page.goto(`/#/${slides.lateFont}`, { waitUntil: "commit" });
  const slide = page.locator("[data-deck-active]");
  await expect.poll(() => publishedBox(slide, "title")).not.toBeNull();
  const fallback = await publishedBox(slide, "title");
  held.resolve();
  const title = page.getByText("Illinois lilies");
  await expect
    .poll(async () => Number(fallback?.width) - Number((await title.boundingBox())?.width))
    .toBeGreaterThan(200);
  await expectPublished(slide, "title", await title.boundingBox());
});
