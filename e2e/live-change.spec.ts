/** Scene extraction, paint and the handoff to entrances. */

import { expect } from "@playwright/test";
import { PNG } from "pngjs";
import { settled } from "./fixtures/deck-driver";
import { kitFixture } from "./fixtures/kit.fixture";
import { test } from "./fixtures/live-change/deck.fixture";
import { near } from "./fixtures/near";

test("the conventional heading and items travel until settled and release entrances early", async ({
  page,
  openChange,
  motionClock,
}) => {
  await openChange();
  await page.keyboard.press("ArrowRight");
  const heading = page.getByRole("heading", { name: "Give each slide one claim." });
  expect(await page.evaluate(() => window.changes)).toEqual(["2 heading,item,item,item"]);
  await expect(heading).toHaveCSS("translate", "0px 120px");
  await motionClock.step(400);
  await expect(heading).toHaveCSS("translate", "0px 60px");
  await expect(page.locator("html")).not.toHaveAttribute("data-deck-transition");
  await expect(page.locator("html")).toHaveAttribute("data-deck-live", "");
  await motionClock.settle();
  await expect(heading).toHaveCSS("translate", "none");
  await expect(heading).toHaveCSS("opacity", "1");
});
for (const slide of [1, 2])
  test(`the arriving ground paints behind both slides from ${slide}`, async ({
    page,
    openChange,
    motionClock,
  }) => {
    await openChange(slide);
    await page.keyboard.press(slide === 1 ? "ArrowRight" : "ArrowLeft");
    await motionClock.step(slide === 1 ? 400 : 160);
    // The bottom left corner, which neither slide's planes cover.
    const y = (page.viewportSize()?.height ?? Number.NaN) - 10;
    const { data } = PNG.sync.read(
      await page.screenshot({ clip: { x: 10, y, width: 1, height: 1 } }),
    );
    expect([...data]).toEqual(slide === 1 ? [128, 0, 0, 255] : [0, 0, 128, 255]);
  });
test("a held neighbour supplies real pieces on its first visible frame", async ({ page }) => {
  const held = Promise.withResolvers<void>();
  await page.route("**/slides/02-first-point.mdx", async (route) => {
    await held.promise;
    await route.continue();
  });
  await page.goto("/#/1");
  await expect(page.getByRole("heading")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("[data-deck-active]")).toHaveAttribute("data-deck-slide", "1");
  held.resolve();
  await expect
    .poll(() => page.evaluate(() => window.changes))
    .toEqual(["2 heading,item,item,item"]);
});

for (const classic of [true, false])
  test(`the default is ${classic ? "a fade in classic mode" : "carry"}`, async ({
    page,
    deckServer,
  }) => {
    const server = await kitFixture(deckServer, {
      "deck.config.ts": classic
        ? 'export default {title:"Classic",motion:"classic"};'
        : 'export default {title:"Plain"};',
      "slides/01-one.mdx": "# One",
      "slides/02-two.mdx": "# Two",
      "styles/index.css": "",
      "setup.ts": classic
        ? `import {defineTransition} from "@steamfield/decks/motion";
 defineTransition("carry",()=>{throw new Error("Unexpected carry");});`
        : "",
    });
    try {
      await page.goto(server.url);
      await expect(page.getByRole("heading", { name: "One" })).toBeVisible();
      const names = await page.evaluateHandle(() => {
        const history: string[] = [];
        new MutationObserver(() => {
          const name = document.documentElement.dataset.deckTransition;
          if (name) history.push(name);
        }).observe(document.documentElement, { attributeFilter: ["data-deck-transition"] });
        return history;
      });
      await page.keyboard.press("ArrowRight");
      await settled(page);
      expect(await names.jsonValue()).toEqual([classic ? "fade" : "carry"]);
    } finally {
      await server.close();
    }
  });

test("painted containers stay whole and only the outer Morph travels", async ({
  page,
  openChange,
}) => {
  await openChange(9);
  await page.keyboard.press("ArrowDown");
  expect(await page.evaluate(() => window.changes)).toEqual([
    "10 text,figure,figure,figure,figure,figure,figure,figure",
    "outer shared shared",
  ]);
});
test("scaled boxes use canvas units and omit hidden content", async ({ page, openChange }) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await openChange(9);
  await page.keyboard.press("ArrowDown");
  const pieces = await page.evaluate(() => window.measurements);
  const box = { x: 400, y: 500, width: 120, height: 80 };
  expect(near(pieces.find((p) => p.text === "Low")?.box, box)).toEqual(box);
  expect(pieces.map((p) => p.text)).not.toContain("Hidden step");
  expect(pieces.map((p) => p.text)).not.toContain("Screen reader");
});
test("the host owns CSS timing until restored poses have painted", async ({
  page,
  openChange,
  motionClock,
}) => {
  await openChange(9);
  await page.keyboard.press("ArrowDown");
  await motionClock.step(400);
  const root = page.locator("[data-deck-active]");
  const step = root.getByText("Revealed");
  const pair = root.locator('[data-deck-morph="outer"]');
  await expect(step).toHaveCSS("transition-property", "none");
  await expect(pair).toHaveCSS("transition-property", "none");
  await expect(step).toHaveCSS("opacity", "0.5");
  await motionClock.step(400);
  await expect(step).toHaveCSS("transition-property", /opacity/);
  await expect(pair).toHaveCSS("transition-property", "opacity");
  expect(await step.evaluate((el) => el.getAnimations().length)).toBe(0);
});
test("a negative stacking level paints above the grounds", async ({
  page,
  openChange,
  motionClock,
}) => {
  await openChange(9);
  await page.keyboard.press("ArrowDown");
  await motionClock.step(720);
  const { data } = PNG.sync.read(
    await page.screenshot({ clip: { x: 450, y: 560, width: 1, height: 1 } }),
  );
  expect(data[1]).toBeGreaterThan(200);
});
test("the leaving slide hides its layers and retains nested kit transitions", async ({
  page,
  openChange,
}) => {
  await openChange(9);
  await page.keyboard.press("ArrowDown");
  const old = page.locator('[data-deck-slide="9"]');
  await expect(old.locator('[data-deck-layer="credit"]')).toBeHidden();
  await expect(old.getByText("Code", { exact: true })).toHaveCSS(
    "transition-property",
    /background/,
  );
  await expect(old.getByText("Graph", { exact: true })).toHaveCSS("transition-property", "opacity");
});
test("a slide's own background transition does not run during or after a change", async ({
  page,
  openChange,
  motionClock,
}) => {
  await openChange();
  await page.keyboard.press("ArrowRight");
  const running = () =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((a) => a instanceof CSSTransition && a.transitionProperty === "background-color")
          .length,
    );
  await motionClock.step(400);
  expect(await running()).toBe(0);
  await motionClock.step(400);
  await expect(page.locator("html")).not.toHaveAttribute("data-deck-live");
  expect(await running()).toBe(0);
});
test("cleanup removes both grounds and restores the slide and wrapper backgrounds", async ({
  page,
  openChange,
  motionClock,
}) => {
  await openChange();
  await page.keyboard.press("ArrowRight");
  await motionClock.settle();
  expect(await page.evaluate(() => window.grounds.map((g) => g.isConnected))).toEqual([
    false,
    false,
  ]);
  await expect(page.locator('[data-deck-slide="1"]')).toHaveCSS(
    "background-color",
    "rgb(0, 0, 128)",
  );
  await expect(page.getByText("Give each slide one claim.").locator("..")).toHaveCSS(
    "background-color",
    "rgb(128, 0, 0)",
  );
});
