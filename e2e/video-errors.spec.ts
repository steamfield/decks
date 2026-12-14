import { expect } from "@playwright/test";
import { slideNo, test } from "./fixtures/parity.fixture";

const invalid = slideNo("video-errors");

// The fixture slide renders one invalid video per click.
const invalidProps = [
  ["start after end", 'Video start must be before end ("0:02"), got 4'],
  [
    "start past the duration",
    /^Video start must be before the end of \/clip\.mp4 \([\d.]+ s\), got 10$/,
  ],
  ["a negative at", "Video at must be a whole number of clicks, 0 or more, got -1"],
  ["an empty label", 'Video label must not be empty, got ""'],
  ["no label", "Video label must not be empty, got undefined"],
] as const;

for (const [click, [problem, message]] of invalidProps.entries())
  test(`A video with ${problem} shows the slide's error`, async ({ page }) => {
    await page.goto(`/#/${invalid}${click ? `?clicks=${click}` : ""}`);
    const error = page
      .locator("[data-deck-active]")
      .getByText(/^Slide 10-video-errors \(.*\) failed to render: /);
    await expect(error).toBeVisible();
    const shown = (await error.textContent())?.replace(/^.*failed to render: /, "");
    if (typeof message === "string") expect(shown).toBe(message);
    else expect(shown).toMatch(message);
  });
