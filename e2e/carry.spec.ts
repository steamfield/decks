/** Exercise carry through the gallery's real slide changes. */

import { expect } from "@playwright/test";
import { PNG } from "pngjs";
import { carryComponents, carrySlides } from "../examples/motion/carry.fixture";
import { boot, step } from "./fixtures/embed.fixture";
import { templateTest, test } from "./fixtures/motion.fixture";
import { position, slideNo } from "./fixtures/motion-gallery";
import { near } from "./fixtures/near";

test("the headline keeps its text node", async ({ page, deck, motionClock }) => {
  const start = slideNo("carry-last");
  await deck.goto(start);
  const heading = page.getByRole("heading", { name: "The last boat left at nine." });
  const original = await heading.evaluateHandle((el) => el.firstChild);
  await page.evaluate((n) => window.__deck?.preload(n), start + 1);
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.step(140);
  const spread = await original.evaluate((node) => {
    const children = Array.from(node?.parentElement?.children ?? []);
    return new Set(children.map((el) => getComputedStyle(el).translate)).size;
  });
  expect(spread).toBeGreaterThan(1);
  await page.clock.resume();
  await deck.settled();
  expect(
    await original.evaluate(
      (node) => node?.parentElement?.firstChild === node && !node?.nextSibling,
    ),
  ).toBe(true);
  await deck.press("ArrowLeft");
  await position(page, start);
  await deck.settled();
  await expect(heading).toBeVisible();
});

test("one count follows the arc", async ({ page, deck, motionClock }) => {
  const start = slideNo("carry-number");
  await deck.goto(start);
  await page.evaluate((n) => window.__deck?.preload(n), start + 1);
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.step(180);
  const visible = await page
    .locator('[data-deck-morph="tickets"]')
    .evaluateAll((els) =>
      els
        .filter((el) => el.checkVisibility({ opacityProperty: true }))
        .map((el) => el.getBoundingClientRect()),
    );
  expect(visible).toHaveLength(1);
  const box = visible[0];
  if (!box) throw new Error("Missing count");
  expect(box.x).toBeGreaterThan(116);
  expect(box.y).toBeLessThan(360 + ((box.x - 116) * 380) / 1304 - 40);
  await page.clock.resume();
  await deck.settled();
});

test("the bar grows once and stays drawn on Back", async ({ page, deck, motionClock }) => {
  const chart = slideNo("carry-chart");
  await deck.goto(chart - 1);
  await page.evaluate((n) => Promise.all([n, n + 1].map((i) => window.__deck?.preload(i))), chart);
  const pause = await page.addStyleTag({
    content: "rect[data-desk] { animation-play-state: paused !important }",
  });
  const bar = page.getByRole("figure").locator('rect[data-desk="North"]');
  const height = (ms: number) =>
    bar.evaluate((el, time) => {
      for (const a of el.getAnimations()) a.currentTime = time;
      const clip = getComputedStyle(el).clipPath;
      return clip === "none" ? 100 : 100 - parseFloat(clip.slice(6));
    }, ms);
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.step(100);
  expect(await bar.count()).toBe(1);
  await motionClock.step(280);
  const early = await height(50);
  const draw = await bar.evaluateHandle((el) => el.getAnimations()[0]);
  await motionClock.step(900);
  await deck.press("ArrowRight");
  await motionClock.step(32);
  await deck.press("ArrowLeft");
  await motionClock.step(48);
  const resumed = await height(120);
  expect(await bar.evaluate((el, a) => el.getAnimations()[0] === a, draw)).toBe(true);
  const full = await height(1000);
  expect(early).toBeGreaterThan(0);
  expect(resumed).toBeGreaterThan(early);
  expect(resumed).toBeLessThan(full);
  await pause.evaluate((el) => el.parentNode?.removeChild(el));
  await page.clock.resume();
  await deck.settled();
  await deck.press("ArrowRight");
  await deck.settled();
  await motionClock.pauseAt(172800000);
  await deck.press("ArrowLeft");
  await motionClock.step(100);
  expect(near(await height(0), full)).toBe(full);
});

test("reversing twice preserves chart space", async ({ page, deck, motionClock }) => {
  const chart = slideNo("carry-chart");
  await deck.goto(chart - 1);
  await page.evaluate((no) => window.__deck?.preload(no), chart);
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.step(128);
  const active = page.locator("[data-deck-active]");
  await expect(active).toHaveAttribute("data-deck-slide", String(chart));
  const figure = page.getByRole("figure", { name: "Ticket sales" });
  const size = () => figure.evaluate((el) => [el.clientWidth, el.clientHeight]);
  const reserved = await size();
  expect(reserved.every((size) => size > 0)).toBe(true);
  const plot = page.getByRole("img");
  await expect(plot).toHaveCount(0);
  await deck.press("ArrowLeft");
  await motionClock.step(48);
  await expect(page.getByText("By Friday, every seat was taken.")).toBeVisible();
  await deck.press("ArrowRight");
  await page.clock.resume();
  await deck.settled();
  await position(page, chart);
  await expect(plot).toBeVisible();
  await expect(page.getByLabel("North: 84")).toBeVisible();
  expect(near(await size(), reserved)).toEqual(reserved);
});

test("three quick advances across the chart land on the shared count", async ({
  page,
  deck,
  motionClock,
}) => {
  const chart = slideNo("carry-chart");
  await deck.goto(chart - 1);
  await page.evaluate(async (no) => {
    await Promise.all([no, no + 1, no + 2].map((n) => window.__deck?.preload(n)));
  }, chart);
  await motionClock.pauseAt();
  for (let i = 0; i < 3; i++) {
    await deck.press("ArrowRight");
    await motionClock.step(48);
  }
  await page.clock.resume();
  await deck.settled();
  await position(page, chart + 2);
  await expect(page.locator("[data-deck-active]").getByText("84", { exact: true })).toBeVisible();
});

const stageTest = templateTest(carrySlides, { "components/Arrival.tsx": carryComponents });
stageTest(
  "three presses across story stages leave only visible rows in the stagger",
  async ({ page, deck, motionClock }) => {
    await deck.goto(1);
    await page.evaluate(async () => {
      await Promise.all([2, 3, 4].map((n) => window.__deck?.preload(n)));
    });
    await motionClock.pauseAt();
    for (let i = 0; i < 3; i++) {
      await deck.press("ArrowRight");
      await motionClock.step(48);
    }
    await motionClock.step(560);
    await expect(page.getByRole("listitem")).toHaveText(["North", "South"]);
    const hidden = page.getByText("Central");
    await expect(hidden).toBeHidden();
    await expect(hidden).toHaveCSS("translate", "none");
    await expect(page.getByText("South")).not.toHaveCSS("translate", "none");
    await motionClock.settle();
    await expect(page.getByText("South")).toBeVisible();
  },
);

stageTest(
  "the embed reports the arriving caption while both cards are visible",
  async ({ page }) => {
    await page.route("**/embed-host.html*", (route) =>
      route.fulfill({ path: "e2e/fixtures/embed-host.html" }),
    );
    await boot(page, "/", "/?decks-bridge=1#/2");
    const frame = page.frames().find((candidate) => candidate.parentFrame());
    if (!frame) throw new Error("Missing deck frame");
    await frame.evaluate(() => window.__deck?.preload(3));
    const messages = await step(page, "nextSlide", 1);
    expect(messages.find((message) => message.settled === false)).toMatchObject({
      slide: 3,
      lead: "The second crew",
    });
  },
);

for (const [slide, label] of [
  [6, "Fade"],
  [7, "Arrived"],
] as const)
  stageTest(
    `${label} finishes when Right resumes a waiting entrance`,
    async ({ page, deck, motionClock }) => {
      await deck.goto(slide - 1, slide === 7 ? 1 : 0);
      await page.evaluate((n) => window.__deck?.preload(n), slide);
      await motionClock.pauseAt();
      await deck.press("ArrowRight");
      await motionClock.step(100);
      await deck.press("ArrowLeft");
      await motionClock.step(32);
      await deck.press("ArrowRight");
      await page.clock.resume();
      await deck.settled();
      await expect(page.getByText(label, { exact: true })).toHaveCSS("opacity", "1");
    },
  );

for (const action of ["finish", "reverse", "click"])
  stageTest(`author styles survive ${action} during carry`, async ({ page, deck, motionClock }) => {
    await deck.goto(5);
    await page.evaluate(() => window.__deck?.preload(6));
    const item = page.getByText("Click", { exact: true });
    const original = await item.getAttribute("style");
    await motionClock.pauseAt();
    await deck.press("ArrowRight");
    await motionClock.step(100);
    const during = await item.evaluate((el) => getComputedStyle(el).translate);
    if (action !== "finish") await deck.press(action === "click" ? "ArrowRight" : "ArrowLeft");
    await page.clock.resume();
    await deck.settled();
    if (action === "click") await expect(page.getByRole("heading")).toHaveText("Update: Two crews");
    expect(await item.getAttribute("style")).toBe(
      action === "click" ? original?.replace("opacity: 1", "opacity: 0.3") : original,
    );
    if (action !== "reverse") {
      await expect(page.getByText("Fade", { exact: true })).toHaveCSS("opacity", "1");
      await expect(page.getByText("Shift", { exact: true })).toHaveCSS(
        "transform",
        "matrix(1, 0, 0, 1, 40, 0)",
      );
    }
    expect(during).toBe("-50% -50%");
  });

for (const [slide, name] of [
  [8, "svg"],
  [10, "clipped"],
  [12, "wide"],
] as const)
  stageTest(
    `a ${name} Morph flies above the card at its natural proportions`,
    async ({ page, deck, motionClock }) => {
      await deck.goto(slide);
      await page.evaluate((n) => window.__deck?.preload(n), slide + 1);
      await motionClock.pauseAt();
      await deck.press("ArrowRight");
      await motionClock.step(800);
      const boxes = await page.locator(`[data-deck-morph="${name}"]`).evaluateAll((els) =>
        els.map((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const box =
            el instanceof SVGElement ? el.getBoundingClientRect() : range.getBoundingClientRect();
          return {
            x: box.x,
            y: box.y,
            width: box.width,
            height: box.height,
            ratio: box.width / box.height,
          };
        }),
      );
      const [a, b] = boxes;
      if (!a || !b) throw new Error("Missing pair");
      expect(Math.abs(a.x - b.x)).toBeLessThan(40);
      expect(a.ratio).toBeCloseTo(b.ratio, 1);
      const pixels = PNG.sync.read(
        await page.screenshot({ clip: { x: a.x, y: a.y, width: a.width, height: a.height } }),
      );
      expect(pixels.data.includes(Buffer.from([255, 255, 255, 255]))).toBe(true);
    },
  );

stageTest(
  "auto-height charts reserve their final height and static charts never wait",
  async ({ page, deck, motionClock }) => {
    await deck.goto(14);
    await page.evaluate(() => window.__deck?.preload(15));
    await motionClock.pauseAt();
    await deck.press("ArrowRight");
    await motionClock.step(100);
    const sales = page.getByRole("region", { name: "Sales" });
    const height = await sales.evaluate((el) => el.clientHeight);
    const staticCharts = await page
      .getByRole("region", { name: "Static" })
      .getByRole("img")
      .count();
    await page.clock.resume();
    await deck.settled();
    expect(near(await sales.evaluate((el) => el.clientHeight), height)).toBe(height);
    expect(staticCharts).toBe(1);
  },
);
