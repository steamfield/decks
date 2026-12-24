import { expect } from "@playwright/test";
import { THEME_NAMES } from "../packages/core/src/theme-names";
import { settled, test } from "./fixtures/deck.fixture";
import { kitFixture } from "./fixtures/kit.fixture";

const lines = `<small>Priya Natarajan</small>
  <small>Transit review, October</small>`;
const covers = [
  { where: "", held: lines },
  { where: " in one step", held: `<Step at={0}>\n  ${lines}\n  </Step>` },
];

for (const theme of THEME_NAMES)
  for (const { where: placed, held } of covers)
    test(`a cover's two small lines${placed} stand clear of each other in ${theme}`, async ({
      page,
      deckServer,
    }) => {
      const server = await kitFixture(deckServer, {
        "theme.json": JSON.stringify({ extends: theme }),
        "slides/01-cover.mdx": `<Cover>\n  <h1>The night bus now reaches every district.</h1>\n  ${held}\n</Cover>`,
      });
      try {
        await page.goto(server.url);
        await settled(page);
        const who = await page.getByText("Priya Natarajan").boundingBox();
        const where = await page.getByText("Transit review, October").boundingBox();
        if (!who || !where) throw new Error("A line of the cover is missing");
        const apart =
          who.y + who.height <= where.y ||
          where.y + where.height <= who.y ||
          who.x + who.width <= where.x ||
          where.x + where.width <= who.x;
        expect(apart, JSON.stringify({ who, where })).toBe(true);
      } finally {
        await server.close();
      }
    });
