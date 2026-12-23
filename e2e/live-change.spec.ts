/** Scene extraction, paint and the handoff to entrances. */

import { expect } from "@playwright/test";
import { PNG } from "pngjs";
import { settled } from "./fixtures/deck-driver";
import { kitFixture } from "./fixtures/kit.fixture";
import { test } from "./fixtures/live-change/deck.fixture";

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
    const { data } = PNG.sync.read(
      await page.screenshot({ clip: { x: 10, y: 10, width: 1, height: 1 } }),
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
  test(`the default fades ${classic ? "in classic mode" : "without the motion package"}`, async ({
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
      expect(await names.jsonValue()).toEqual(["fade"]);
    } finally {
      await server.close();
    }
  });
