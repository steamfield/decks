import { expect, type Page } from "@playwright/test";
import { settled, test } from "./fixtures/deck.fixture";
import { classicDeck, kitFixture } from "./fixtures/kit.fixture";
import { paintAt } from "./fixtures/paint";

const slides = {
  "slides/01-cover.mdx": `---
title: Cover
---

<Cover>
  <h1 className="od-title">Night buses run.</h1>
  <small>Priya Natarajan</small>
  <small>Transit review</small>
</Cover>`,
  "slides/02-points.mdx": `---
title: Points
---

# Two changes cut the wait.

<Steps from={1}>
  <ul>
    <li>Buses leave more often.</li>
    <li>Two routes merged.</li>
  </ul>
</Steps>`,
};

const cyan = 0x2bd4f0;
const violet = 0x7446f5;
const planesCanvas = 0x0c0b14;

/** Colours at fractions of the window, so the points hold at any size. */
async function colours(page: Page, points: [number, number][]) {
  const size = page.viewportSize();
  if (!size) throw new Error("The page has no viewport");
  return paintAt(
    page,
    points.map(([x, y]) => ({ x: x * size.width, y: y * size.height })),
  );
}

// The front plane's top right, the plane behind it, and the canvas above that one.
const cover: [number, number][] = [
  [0.75, 0.05],
  [0.95, 0.6],
  [0.95, 0.1],
];

test("a new deck's cover stands on two planes, and each click lays the next point over the last", async ({
  page,
  deckServer,
}) => {
  const server = await kitFixture(deckServer, slides);
  try {
    await page.goto(server.url);
    await settled(page);
    expect(await colours(page, cover)).toEqual([cyan, violet, planesCanvas]);

    await page.goto(`${server.url}#/2?clicks=1`);
    await settled(page);
    const slide = page.locator("[data-deck-active]");
    const first = slide.getByRole("listitem").filter({ hasText: "Buses leave" });
    const second = slide.getByRole("listitem").filter({ hasText: "Two routes" });
    await expect(first).toBeVisible();
    await expect(second).toBeHidden();
    await page.keyboard.press("ArrowRight");
    await expect(second).toBeVisible();
    await settled(page);
    const [below, above] = await Promise.all([first.boundingBox(), second.boundingBox()]);
    if (!below || !above) throw new Error("Missing a point's bounds");
    expect(above.y, "the second plane covers the first one's end").toBeLessThan(
      below.y + below.height,
    );
    const edge = page.viewportSize()?.width ?? Number.NaN;
    expect(
      Math.abs(above.x + above.width - edge),
      "the plane reaches the slide's edge",
    ).toBeLessThan(2);
  } finally {
    await server.close();
  }
});

test("a theme.json that extends nothing draws no planes", async ({ page, deckServer }) => {
  const server = await kitFixture(deckServer, {
    ...slides,
    ...classicDeck,
    "theme.json": '{ "surfaces": { "canvas": "#102030" } }',
    "setup.ts": `import { installTheme, resolveTheme } from "@steamfield/decks/kit";
import theme from "./theme.json";
installTheme(resolveTheme(theme));`,
  });
  try {
    await page.goto(server.url);
    await settled(page);
    expect(await colours(page, cover)).toEqual([0x102030, 0x102030, 0x102030]);
  } finally {
    await server.close();
  }
});
