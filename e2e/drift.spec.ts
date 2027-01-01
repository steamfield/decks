/** Slides drift in a deck that asks for it, and hold still in every other browser test. */
import { expect, type Page } from "@playwright/test";
import { PNG } from "pngjs";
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
  await motionClock.pauseAt();
  await page.goto(`${drifting}#/1`);
  await motionClock.until(() => page.getByRole("heading", { name: "The harbour" }).isVisible());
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
  await motionClock.pauseAt();
  await page.goto(`${held}#/2`);
  await motionClock.until(() => page.getByRole("heading", { name: "The pier" }).isVisible());
  await motionClock.settle();
  await motionClock.step(20_000);
  expect(near(await box(page, "The pier"), laidOut)).toEqual(laidOut);
});

const shop = (left: number, top: number) => `<Drift>
  <div style={{ width: "100%", height: "100%", background: "linear-gradient(90deg, #a00 5%, #00a 5%)" }}>
    <div style={{ position: "absolute", left: ${left}, top: ${top}, width: 500 }}>
      <Morph name="total">1,200 tickets</Morph>
    </div>
  </div>
</Drift>
`;
/** The red and blue of the page at a point, as the screen shows it. */
async function paintAt(page: Page, x: number, y: number) {
  const { data } = PNG.sync.read(await page.screenshot({ clip: { x, y, width: 1, height: 1 } }));
  return { red: data[0] ?? 0, blue: data[2] ?? 0 };
}
const carried = base.extend<object, { shopURL: string }>({
  shopURL: [
    async ({ deckServer }, use) => {
      const server = await kitFixture(deckServer, {
        "slides/01-first.mdx": slide("Tickets"),
        "slides/02-before.mdx": shop(100, 200),
        "slides/03-after.mdx": shop(1300, 700),
        "deck.config.ts":
          'export default { title: "Drift", transition: "carry", htmlAttrs: { "data-deck-drift": "on" } };',
      });
      await use(server.url);
      await server.close();
    },
    { scope: "worker" },
  ],
});

carried(
  "a shared element lands on its mark when carry takes it out of a slide that is zoomed in",
  async ({ page, motionClock, shopURL }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await motionClock.pauseAt();
    await page.goto(`${shopURL}#/2`);
    await motionClock.until(() => page.getByText("1,200 tickets").first().isVisible());
    await motionClock.settle();
    await page.evaluate(() => window.__deck?.preload(3));
    await page.keyboard.press("ArrowRight");
    const path: number[] = [];
    for (let frame = 0; frame < 120; frame++) {
      await motionClock.step(16);
      const seen = await page
        .locator('[data-deck-morph="total"]')
        .evaluateAll((els) =>
          els
            .filter((el) => el.checkVisibility({ opacityProperty: true }))
            .map((el) => el.getBoundingClientRect().x),
        );
      path.push(...seen);
    }
    const jumps = path.slice(1).map((x, k) => Math.abs(x - (path[k] ?? x)));
    const landed = path.findLastIndex((x) => Math.abs(x - (path.at(-1) ?? x)) > 2);
    expect(path[0]).toBeLessThan(200);
    expect(path.at(-1)).toBeGreaterThan(1200);
    // It slows down to land, so the last of its frames that moves it covers little ground.
    expect(jumps[landed]).toBeLessThan(15);
  },
);

carried(
  "a slide's own background holds its place when carry starts on a slide that is zoomed in",
  async ({ page, motionClock, shopURL }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await motionClock.pauseAt();
    await page.goto(`${shopURL}#/2`);
    await motionClock.until(() => page.getByText("1,200 tickets").first().isVisible());
    await motionClock.settle();
    await page.evaluate(() => window.__deck?.preload(3));
    // Laid out, the red ends at 96. Zoomed in and moved, it ends at 77.
    const before = await paintAt(page, 86, 1000);
    expect(before.blue).toBeGreaterThan(150);
    await page.keyboard.press("ArrowRight");
    await motionClock.step(32);
    await expect(page.locator("html")).toHaveAttribute("data-deck-transition");
    const after = await paintAt(page, 86, 1000);
    expect(after.blue).toBeGreaterThan(130);
    expect(after.red).toBeLessThan(40);
  },
);
