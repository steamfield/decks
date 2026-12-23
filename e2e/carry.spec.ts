/** Exercise carry through the gallery's real slide changes. */
import { expect } from "@playwright/test";
import { boot, step } from "./fixtures/embed.fixture";
import { templateTest, test } from "./fixtures/motion.fixture";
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

test("turning back twice before release draws the chart once in its reserved space", async ({
  page,
  deck,
  motionClock,
}) => {
  const chart = slideNo("carry-chart");
  await deck.goto(chart - 1);
  await page.evaluate((no) => window.__deck?.preload(no), chart);
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.step(128);
  const active = page.locator("[data-deck-active]");
  await expect(active).toHaveAttribute("data-deck-slide", String(chart));
  const figure = page.getByRole("figure", { name: "Ticket sales" });
  const reserved = await figure.evaluate((el) => [el.clientWidth, el.clientHeight]);
  expect(reserved.every((size) => size > 0)).toBe(true);
  const plot = page.getByRole("img");
  await expect(plot).toHaveCount(0);
  const record = await active.evaluateHandle((root) => {
    const seen = new Set<Element>();
    const observer = new MutationObserver(() => {
      for (const image of root.querySelectorAll('[role="img"]')) seen.add(image);
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      return seen.size;
    };
  });
  await deck.press("ArrowLeft");
  await motionClock.step(48);
  await expect(page.getByText("By Friday, every seat was taken.")).toBeVisible();
  await deck.press("ArrowRight");
  await page.clock.resume();
  await deck.settled();
  await position(page, chart);
  await expect(plot).toBeVisible();
  await expect(page.getByLabel("North: 84")).toBeVisible();
  expect(await figure.evaluate((el) => [el.clientWidth, el.clientHeight])).toEqual(reserved);
  expect(await record.evaluate((read) => read())).toBe(1);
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

const stageTest = templateTest([
  "<h1>The route</h1>",
  `import { StoryStage, StoryCard } from "@steamfield/decks/kit";

<StoryStage card={<StoryCard lead="The first crew" />} />`,
  `import { StoryStage, StoryCard } from "@steamfield/decks/kit";

<StoryStage card={<StoryCard lead="The second crew" />} />`,
  `<h1>On duty</h1>
<ul><li>North</li><Step as="li" at={1}>Central</Step><li>South</li></ul>`,
]);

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
