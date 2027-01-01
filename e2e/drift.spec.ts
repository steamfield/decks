/** Slides drift in a deck that asks for it, and hold still in every other browser test. */
import { expect, type Page } from "@playwright/test";
import { test as base } from "./fixtures/deck.fixture";
import { kitFixture } from "./fixtures/kit.fixture";
import { near } from "./fixtures/near";

const slide = (title: string) => `<Drift>\n  <Center>\n    # ${title}\n  </Center>\n</Drift>\n`;
const slides = {
  "slides/01-harbour.mdx": slide("The harbour"),
  "slides/02-pier.mdx": slide("The pier"),
};
const config = (drift: string) => `export default { title: "Drift", transition: "cut"${drift} };`;

const test = base.extend<object, { drifting: string; held: string }>({
  drifting: [
    async ({ deckServer }, use) => {
      const on = config(', htmlAttrs: { "data-deck-drift": "on" }');
      const server = await kitFixture(deckServer, { ...slides, "deck.config.ts": on });
      await use(server.url);
      await server.close();
    },
    { scope: "worker" },
  ],
  held: [
    async ({ deckServer }, use) => {
      const server = await kitFixture(deckServer, { ...slides, "deck.config.ts": config("") });
      await use(server.url);
      await server.close();
    },
    { scope: "worker" },
  ],
});

async function box(page: Page, name: string) {
  const bounds = await page.getByRole("heading", { name }).boundingBox();
  if (!bounds) throw new Error(`"${name}" is not on screen.`);
  return bounds;
}

test("a slide grows slowly and the next one shrinks back, and neither holds up settled()", async ({
  page,
  motionClock,
  drifting,
}) => {
  await page.goto(`${drifting}?motion=instant#/1`);
  const laidOut = await box(page, "The harbour");
  await page.goto(`${drifting}#/1`);
  await motionClock.pauseAt();
  await motionClock.settle();
  await motionClock.step(60_000);
  const close = await box(page, "The harbour");
  expect(close.width / laidOut.width).toBeGreaterThan(1.03);
  expect(close.width / laidOut.width).toBeLessThan(1.07);

  await page.keyboard.press("ArrowRight");
  await motionClock.settle();
  const arrived = await box(page, "The pier");
  await motionClock.step(60_000);
  const wide = await box(page, "The pier");
  expect(arrived.width / wide.width).toBeGreaterThan(1.03);
});

test("a deck served for any other test holds its slides still in live motion", async ({
  page,
  motionClock,
  held,
}) => {
  await page.goto(`${held}?motion=instant#/2`);
  const laidOut = await box(page, "The pier");
  await page.goto(`${held}#/2`);
  await motionClock.pauseAt();
  await motionClock.settle();
  await motionClock.step(20_000);
  expect(near(await box(page, "The pier"), laidOut)).toEqual(laidOut);
});
