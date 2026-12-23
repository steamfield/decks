/** The kit's own slide change, timed from the animations the browser runs. */
import { expect } from "@playwright/test";
import { settled, test } from "./fixtures/kit.fixture";

test("Back through story lasts 0.3 s where the way forward takes its time", async ({ page }) => {
  await page.goto("/#/1");
  await settled(page);
  const longest = async (key: string) => {
    const end = page.waitForFunction(() =>
      Math.max(
        0,
        ...document
          .getAnimations()
          .filter(({ effect }) => effect instanceof KeyframeEffect && effect.pseudoElement)
          .map(({ effect }) => Number(effect?.getComputedTiming().endTime)),
      ),
    );
    await page.keyboard.press(key);
    const ms = await (await end).jsonValue();
    await settled(page);
    return ms;
  };
  expect(await longest("ArrowRight")).toBe(880);
  await page.goto("/#/2");
  await settled(page);
  expect(await longest("ArrowLeft")).toBe(300);
});
