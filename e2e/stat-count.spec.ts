import { expect } from "@playwright/test";
import { expectMonotone, record, settled, test } from "./fixtures/deck.fixture";
import { kitFixture } from "./fixtures/kit.fixture";

test("both units stay fixed as the count gains digits and a thousands separator", async ({
  page,
  deckServer,
  motionClock,
}) => {
  const server = await kitFixture(deckServer, {
    "slides/01-cost.mdx": `---
title: Cost per kilometre
---

import { MotionTemplate } from "@steamfield/decks/kit";

<MotionTemplate template="stat-burst" value={1248} prefix="$" suffix="/km" label="Survey cost" at={1} />`,
  });
  try {
    await page.goto(`${server.url}#/1`);
    const value = page.locator("[data-deck-active]").getByRole("heading", { includeHidden: true });
    await expect(value).toBeAttached();
    await settled(page);
    await motionClock.pauseAt();
    const count = await record(
      value,
      (heading) => {
        const reading = heading.firstElementChild;
        const prefix = reading?.firstElementChild;
        const suffix = reading?.lastElementChild;
        if (!prefix || !suffix) throw new Error("Missing separate prefix and suffix on the count");
        return {
          prefix: prefix.getBoundingClientRect().right,
          suffix: suffix.getBoundingClientRect().left,
          width: heading.getBoundingClientRect().width,
          value: Number(heading.textContent?.replace(/\D/g, "")),
        };
      },
      motionClock.settle,
    );
    await page.keyboard.press("ArrowRight");
    await expect(page).toHaveURL(/#\/1\?clicks=1$/);
    const frames = await count.log();
    expectMonotone(
      frames.map((frame) => frame.value),
      0,
      1248,
    );
    await expect(value).toHaveText("$1,248/km");
    for (const key of ["prefix", "suffix", "width"] as const) {
      const positions = frames.map((frame) => frame[key]);
      expect(positions[0]).toBeGreaterThan(0);
      expect(new Set(positions), key).toEqual(new Set([positions[0]]));
    }
  } finally {
    await server.close();
  }
});
