import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { templateTest } from "./fixtures/motion.fixture";

import { paints } from "./fixtures/paint";

// Templates whose parts must be drawn, and drawn on the board, at the edges of their input.

const active = (page: Page) => page.locator("[data-deck-active]");

const rows = [
  { label: "North pier", value: 1250000 },
  { label: "East ramp", value: 600000 },
];
const segments = [
  { label: "Ferries", value: 995 },
  { label: "Kayaks", value: 5 },
];
const title = 'title="The river changed course."';
const header = 'import {MotionTemplate} from "@steamfield/decks/kit";\n\n<h1>Fixture</h1>\n';
const test = templateTest(
  [
    `<MotionTemplate template="bar-board" rows={${JSON.stringify(rows)}} source="Demo data" prefix="approx. " suffix=" ships/d" />`,
    `<MotionTemplate template="donut-build" segments={${JSON.stringify(segments)}} />`,
    `<MotionTemplate template="title-reveal" ${title} subtitle="A field guide" />`,
    `<MotionTemplate template="title-reveal" ${title} />`,
  ].map((body) => header + body),
  { "styles/index.css": await readFile("examples/basic/styles/index.css", "utf8") },
);

test("bar-board keeps its longest value on the board when the top bar fills its track", async ({
  page,
}) => {
  await page.goto("/?motion=instant#/1");
  const figure = active(page).getByRole("figure");
  const value = figure
    .getByRole("listitem", { name: /^North pier/ })
    .getByText("approx. 1,250,000 ships/d", { exact: true });
  await expect(value).toBeVisible();
  const [box, board] = [await value.boundingBox(), await figure.boundingBox()];
  if (!box || !board) throw new Error("Missing value or bar board");
  expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width);
});

test("donut-build draws a segment smaller than the gap between segments", async ({ page }) => {
  await page.goto("/?motion=instant#/2?clicks=1");
  await expect(active(page).getByText("Kayaks", { exact: true })).toBeVisible();
  // The arcs are decorative parts of a hidden drawing; their tag is their only identity. Each
  // arc's drawn length is the first entry of its dash pattern.
  const drawn = await active(page)
    .locator("circle")
    .evaluateAll((circles) =>
      circles.slice(1).map((arc) => Number.parseFloat(getComputedStyle(arc).strokeDasharray)),
    );
  expect(drawn).toHaveLength(2);
  for (const length of drawn) expect(length).toBeGreaterThan(0);
  // Only the active arc is cyan. The previous arc, track and leader are neutral.
  expect(await paints(active(page).locator("figure svg"), 0x2bd4f0)).toBe(true);
});

test("title-reveal draws its accent rule under a subtitle and none without one", async ({
  page,
}) => {
  // The rule is a decorative block hidden from assistive technology, found by its tag.
  const rule = (no: number) =>
    page.locator(`[data-deck-active][data-deck-slide="${no}"] figure div[aria-hidden=true]`);
  await page.goto("/?motion=instant#/3");
  await expect(active(page).getByText("A field guide", { exact: true })).toBeVisible();
  const heading = await active(page).getByRole("heading", { level: 2 }).boundingBox();
  const drawn = await rule(3).boundingBox();
  if (!heading || !drawn) throw new Error("Missing title or accent rule");
  expect(drawn.width).toBeGreaterThan(0);
  expect(drawn.y).toBeGreaterThanOrEqual(heading.y + heading.height);
  await page.goto("/?motion=instant#/4");
  await expect(active(page)).toHaveAttribute("data-deck-slide", "4");
  await expect(active(page).getByRole("heading", { level: 2 })).toBeVisible();
  await expect(rule(4)).toHaveCount(0);
});
