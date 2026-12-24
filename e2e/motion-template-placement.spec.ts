import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { test as base } from "./fixtures/deck.fixture";
import { kitFixture } from "./fixtures/kit.fixture";
import { near } from "./fixtures/near";

// The guide's examples in a fresh deck, with only the kit stylesheet.
const test = base.extend<object, { placementURL: string }>({
  placementURL: [
    async ({ deckServer }, use) => {
      const guide = (file: string) => readFile(`examples/guide-demos/${file}`, "utf8");
      const server = await kitFixture(deckServer, {
        "slides/01-title.mdx": await guide("slides/10-title-reveal.mdx"),
        "slides/02-board.mdx": await guide("slides/32-bar-board.mdx"),
        "slides/03-overlay.mdx": await guide("slides/11-lower-third.mdx"),
        "slides/04-photo.mdx": await guide("slides/26-photo-reveal.mdx"),
        "public/north-inlet.svg": await guide("public/north-inlet.svg"),
        "slides/05-center.mdx": `---
title: Centered title
---

import { MotionTemplate } from "@steamfield/decks/kit";

<Center>
  <MotionTemplate template="title-reveal" title="The river changed course." />
</Center>`,
        "slides/06-chart.mdx": `---
title: Centered chart
---

import { DataTemplate } from "@steamfield/decks/kit";

<Center>
  <DataTemplate template="progress-goal" label="Trips" value={84} goal={100} source="Trip log" />
</Center>`,
        "slides/07-two-col.mdx": `---
title: Trips
---

import { DataTemplate, MotionTemplate } from "@steamfield/decks/kit";

<TwoCol align="center">
  <MotionTemplate template="title-reveal" title="The river changed course." />
  <DataTemplate template="progress-goal" label="Trips" value={84} goal={100} source="Trip log" />
</TwoCol>`,
      });
      try {
        await use(server.url);
      } finally {
        await server.close();
      }
    },
    { scope: "worker" },
  ],
  baseURL: async ({ placementURL }, use) => use(placementURL),
  viewport: { width: 1920, height: 1080 },
});

const active = (page: Page) => page.locator("[data-deck-active]");

test("a standalone title uses the slide margins and display type", async ({ page, deck }) => {
  await deck.goto(1, 1);
  const slide = active(page);
  await expect(slide).toHaveCSS("padding", "88px 112px");
  await expect(slide).toHaveCSS("font-size", "48px");
  const title = slide.getByRole("heading", { level: 2 });
  await expect(title).toHaveCSS("font-size", "160px");
  expect(near((await title.boundingBox())?.x ?? Number.NaN, 112, 2)).toBe(112);
});

test("the bar board fills the space between all four margins", async ({ page, deck }) => {
  await deck.goto(2, 2);
  expect(await active(page).getByRole("figure").boundingBox()).toEqual({
    x: 112,
    y: 88,
    width: 1696,
    height: 904,
  });
});

test("the lower third stands on the left edge near the bottom without framing its host", async ({
  page,
  deck,
}) => {
  await deck.goto(3, 1);
  const slide = active(page);
  await expect(slide).toHaveCSS("padding", "0px");
  await expect(slide).toHaveCSS("font-size", "16.8px");
  await expect(slide.getByRole("heading", { level: 2 })).toHaveCSS("font-size", "110.4px");
  const box = await slide.getByRole("figure").boundingBox();
  if (!box) throw new Error("Missing lower third");
  expect(near(box.x, 0, 2)).toBe(0);
  expect(near(box.y + box.height, 1080 - 96, 2)).toBe(1080 - 96);
});

test("the photo covers the entire unpadded slide", async ({ page, deck }) => {
  await deck.goto(4, 1);
  const slide = active(page);
  await expect(slide).toHaveCSS("padding", "0px");
  await expect(slide.getByRole("heading", { level: 2 })).toHaveCSS("font-size", "110.4px");
  const photo = slide.getByRole("img", { name: /North Inlet/ });
  await expect(photo).toBeVisible();
  expect(await photo.boundingBox()).toEqual(await slide.boundingBox());
});

for (const [name, no] of [
  ["motion", 5],
  ["data", 6],
] as const) {
  test(`Center keeps its own frame around a ${name} template`, async ({ page, deck }) => {
    await deck.goto(no);
    const slide = active(page);
    const layout = slide.locator('[data-deck-layout="center"]');
    await expect(layout.getByRole("figure")).toBeVisible();
    await expect(slide).toHaveCSS("padding", "0px");
    await expect(layout).toHaveCSS("padding", "96px 120px");
    await expect(layout.getByRole("figure")).toHaveCSS("font-size", "48px");
    await expect(layout.getByRole("figure")).toHaveCSS("line-height", "57.6px");
    if (name === "motion")
      await expect(layout.getByRole("heading")).toHaveCSS("font-size", "110.4px");
    expect(await layout.boundingBox()).toEqual(await slide.boundingBox());
  });
}

test("TwoCol keeps both templates at display size inside their columns", async ({ page, deck }) => {
  await deck.goto(7);
  const layout = active(page).locator('[data-deck-layout="two-col"]');
  await expect(layout).toHaveCSS("padding", "96px 120px");
  const figures = layout.getByRole("figure");
  for (const [index, left] of [120, 1000].entries()) {
    const figure = figures.nth(index);
    await expect(figure).toHaveCSS("font-size", "48px");
    const box = await figure.boundingBox();
    if (!box) throw new Error("Missing column figure");
    expect(box.x).toBeGreaterThanOrEqual(left);
    expect(box.x + box.width).toBeLessThanOrEqual(left + 800);
    expect(box.y).toBeGreaterThanOrEqual(96);
    expect(box.y + box.height).toBeLessThanOrEqual(984);
  }
});
