/** Custom engine and failure boundaries. */
import { expect } from "@playwright/test";
import { test } from "./fixtures/live-change/deck.fixture";

for (const mode of ["gsap", "waapi", "canvas"])
  test(`a deck can seek a paused ${mode} track`, async ({ page, openChange, motionClock }) => {
    await openChange(1, mode);
    await page.keyboard.press("ArrowRight");
    await motionClock.step(400);
    if (mode === "canvas") {
      const canvas = page.locator("[data-deck-active] canvas");
      expect(
        await canvas.evaluate((el: HTMLCanvasElement) =>
          [25, 75].map((x) => el.getContext("2d")?.getImageData(x, 1, 1, 1).data[3]),
        ),
      ).toEqual([255, 0]);
    } else
      await expect(page.getByRole("heading", { name: "Give each slide one claim." })).toHaveCSS(
        "opacity",
        "0.5",
      );
    await motionClock.settle();
    expect(await page.evaluate(() => window.disposals)).toBe(1);
  });
for (const mode of ["build", "seek", "late", "dispose", "invalid", "long"])
  test(`${mode} fault releases the arriving slide`, async ({ page, openChange, motionClock }) => {
    await openChange(1, mode);
    const messages: string[] = [];
    page.on("pageerror", (error) => messages.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "warning") messages.push(message.text());
    });
    await page.keyboard.press("ArrowRight");
    await motionClock.settle();
    await expect
      .poll(() => messages)
      .toContainEqual(
        expect.stringMatching(
          mode === "invalid"
            ? /travel.*-1/
            : mode === "long"
              ? /travel.*5000/
              : new RegExp(`failed ${mode}`),
        ),
      );
    await expect(page.getByRole("heading", { name: "Give each slide one claim." })).toHaveCSS(
      "opacity",
      "1",
    );
    expect(await page.evaluate(() => window.disposals)).toBe(mode === "build" ? 0 : 1);
    await expect(page.locator("html")).not.toHaveAttribute("data-deck-live");
  });
