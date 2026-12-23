/** Exercise carry through the gallery's real slide changes. */
import { expect } from "@playwright/test";
import { test } from "./fixtures/motion.fixture";
import { position, slideNo } from "./fixtures/motion-gallery";

test("the headline lifts word by word and returns its original text node", async ({
  page,
  deck,
}) => {
  const start = slideNo("carry-last");
  await deck.goto(start);
  const heading = page.getByRole("heading", { name: "The last boat left at nine." });
  const record = await heading.evaluateHandle((el) => {
    const original = el.firstChild;
    let moved = false;
    const observer = new MutationObserver(() => {
      const translations = Array.from(el.children, (child) => getComputedStyle(child).translate);
      if (new Set(translations).size > 1) moved = true;
    });
    observer.observe(el, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style"],
    });
    return () => {
      observer.disconnect();
      return { moved, restored: el.firstChild === original && el.lastChild === original };
    };
  });
  await deck.press("ArrowRight");
  await position(page, start + 1);
  await deck.settled();
  expect(await record.evaluate((read) => read())).toEqual({ moved: true, restored: true });
  await deck.press("ArrowLeft");
  await position(page, start);
  await deck.settled();
  await expect(heading).toBeVisible();
});

test("the ticket count follows an arc with a single visible copy", async ({ page, deck }) => {
  const start = slideNo("carry-number");
  await deck.goto(start);
  const path = await page.evaluateHandle(() => {
    const points: number[][] = [];
    const observer = new MutationObserver(() => {
      if (!document.documentElement.hasAttribute("data-deck-live")) return;
      const visible = Array.from(document.querySelectorAll('[data-deck-morph="tickets"]')).filter(
        (el) => el.checkVisibility({ opacityProperty: true }),
      );
      const box = visible[0]?.getBoundingClientRect();
      points.push([visible.length, box?.x ?? 0, box?.y ?? 0]);
    });
    observer.observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: ["style"],
    });
    return () => {
      observer.disconnect();
      return points;
    };
  });
  await deck.press("ArrowRight");
  await position(page, start + 1);
  await deck.settled();
  const points = await path.evaluate((read) => read());
  expect(points.every(([count]) => count === 1)).toBe(true);
  expect(
    points.some(
      ([, x = 0, y = 0]) => x > 500 && x < 1100 && y < 360 + ((x - 116) * 380) / 1304 - 40,
    ),
  ).toBe(true);
});

test("the chart draws on arrival and is present on Back", async ({ page, deck }) => {
  const chart = slideNo("carry-chart");
  await deck.goto(chart - 1);
  for (const [key, no] of [
    ["ArrowRight", chart],
    ["ArrowRight", chart + 1],
    ["ArrowLeft", chart],
  ] as const) {
    await deck.press(key);
    await position(page, no);
    await deck.settled();
    if (no === chart) await expect(page.getByRole("img")).toBeVisible();
  }
});
