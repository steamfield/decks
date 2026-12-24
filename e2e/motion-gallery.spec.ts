import { type Browser, expect, type Page } from "@playwright/test";

import { throttleCPU } from "./fixtures/deck.fixture";
import { test as motionTest } from "./fixtures/motion.fixture";
import {
  expectSamePose,
  gallery,
  pauseEntry,
  poses,
  position,
  settled,
  slideNo,
} from "./fixtures/motion-gallery";

// The gallery walk shares the read-only production preview across workers. Individual
// motion specs still use the development server.
const test = motionTest.extend<object, { motionURL: string }>({
  motionURL: [
    async ({ browserName }, use) => {
      const url = process.env.DECK_GALLERY_URL;
      if (!url) throw new Error(`Missing gallery preview for ${browserName} in global setup`);
      await use(url);
    },
    { scope: "worker" },
  ],
});

// Every test here only reads the preview, so the file can be shared out between workers and shards.
test.describe.configure({ mode: "parallel" });

const [steps, stagger, textWord, textChar, timeline] = [
  slideNo("steps"),
  slideNo("stagger"),
  slideNo("text-word"),
  slideNo("text-char"),
  slideNo("timeline"),
];

const clicksOf = (no: number) => gallery[no - 1]?.meta.clicks ?? 0;

// Live and instant renders that differ by design, left out of the instant comparison: the 3D
// scene draws WebGL live and a poster instantly (kit-scene-3d.spec.ts covers each), and the
// loop keeps turning live but rests in instant mode.
const instantExcept: Record<number, string> = {
  [slideNo("scene-3d")]: '[aria-label="Three studio forms"] > *',
  [slideNo("loop")]: '[aria-label="Continuously turning ring"]',
};

/** Presses `key` and waits until slide `no` rests at `click`. */
async function move(page: Page, key: "ArrowLeft" | "ArrowRight", no: number, click: number) {
  await page.keyboard.press(key);
  await position(page, no, click);
  await settled(page, no, click);
}

/**
 * Loads slide `no` at `click` with `?motion=instant` in its own browser context, so its sync
 * channel cannot move the live page, and returns its pose after settle. Every frame from the
 * first one showing the slide until settle must already be in instant mode.
 */
async function instantPose(browser: Browser, baseURL: string, no: number, click: number) {
  const context = await browser.newContext({ baseURL, viewport: { width: 1920, height: 1080 } });
  const errors: string[] = [];
  try {
    const page = await context.newPage();
    await throttleCPU(page);
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.addInitScript(() => {
      const modes: (string | null)[] = [];
      Reflect.set(window, "motionModes", modes);
      const record = () => {
        if (document.querySelector("[data-deck-active] h1"))
          modes.push(document.documentElement.getAttribute("data-deck-motion"));
        requestAnimationFrame(record);
      };
      requestAnimationFrame(record);
    });
    await page.goto(`/?motion=instant#/${no}${click ? `?clicks=${click}` : ""}`);
    await position(page, no, click);
    await settled(page, no, click);
    const modes: unknown = await page.evaluate(() => Reflect.get(window, "motionModes"));
    if (!Array.isArray(modes)) throw new Error("Missing gallery motion log");
    expect(new Set(modes)).toEqual(new Set(["instant"]));
    await expect(page.locator("html")).toHaveCSS("--deck-dur-base", /^0m?s$/);
    const pose = await poses(page, instantExcept[no]);
    expect(errors).toEqual([]);
    return pose;
  } finally {
    await context.close();
  }
}

/**
 * Walks slide `no` live: arrives from the end of the slide before it, steps through every
 * click, then steps back through each one and over the boundary, checking every pose it
 * returns to matches the one it left. Returns the pose at the last click.
 */
async function walkLive(page: Page, no: number) {
  const previous = no - 1;
  let left: Awaited<ReturnType<typeof poses>> | undefined;
  if (previous) {
    await page.goto(`/#/${previous}?clicks=${clicksOf(previous)}`);
    await position(page, previous, clicksOf(previous));
    await settled(page, previous, clicksOf(previous));
    left = await poses(page);
    await move(page, "ArrowRight", no, 0);
  } else {
    await page.goto("/#/1");
    await position(page, no);
    await settled(page, no, 0);
  }
  const forward = [await poses(page)];
  for (let click = 1; click <= clicksOf(no); click++) {
    await move(page, "ArrowRight", no, click);
    forward.push(await poses(page));
  }
  const last = await poses(page, instantExcept[no]);
  for (let click = clicksOf(no) - 1; click >= 0; click--) {
    await move(page, "ArrowLeft", no, click);
    expectSamePose(await poses(page), forward[click]);
  }
  if (left) {
    await move(page, "ArrowLeft", previous, clicksOf(previous));
    expectSamePose(await poses(page), left);
  }
  return last;
}

for (let no = 1; no <= gallery.length; no++) {
  test(`Gallery slide ${no} arrives live, reverses every click and matches its instant load.`, async ({
    page,
    browser,
    motionURL,
  }) => {
    // The instant page loads in its own context while the live walk runs; both are awaited
    // before either result is used, so a failure in one never leaves the other running.
    const [instant, live] = await Promise.allSettled([
      instantPose(browser, motionURL, no, clicksOf(no)),
      walkLive(page, no),
    ]);
    if (instant.status === "rejected") throw instant.reason;
    if (live.status === "rejected") throw live.reason;
    expectSamePose(instant.value, live.value);
  });
}

test("The gallery reverses interruptions and fits 4:3.", async ({ page }) => {
  for (const no of [stagger, textWord, textChar]) {
    await page.goto(`/#/${no}`);
    await position(page, no);
    const items = page.locator("[data-deck-active] [data-step-state] [data-step-state]");
    const paused = await pauseEntry(page);
    await expect(items).toHaveCount(paused);
    const entry = await items.evaluateAll((elements) =>
      elements.map((element) => Number(getComputedStyle(element).opacity)),
    );
    expect(entry.some((opacity) => opacity > 0 && opacity < 1)).toBe(true);
    await page.keyboard.press("ArrowLeft");
    await position(page, no);
    await settled(page, no, 0);
    await expect(items).toHaveCount(paused);
    for (const element of await items.all())
      await expect(element).toHaveCSS("visibility", "hidden");
  }
  await page.setViewportSize({ width: 1024, height: 768 });
  for (const [no, click] of [
    [steps, 4],
    [stagger, 1],
    [timeline, 3],
  ] as const) {
    await page.goto(`/#/${no}?clicks=${click}`);
    await position(page, no, click);
    await settled(page, no, click);
    await expect(page.locator("#deck-frame")).toHaveCSS("--deck-scale", String(1024 / 1920));
    const boxes = await page
      .locator("[data-deck-active] > :not([data-deck-layer])")
      .evaluateAll((elements) =>
        elements.map((element) => {
          const { x, y, right, bottom } = element.getBoundingClientRect();
          return { x, y, right, bottom };
        }),
      );
    expect(boxes).not.toHaveLength(0);
    for (const [index, box] of boxes.entries()) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(1024);
      expect(box.bottom).toBeLessThanOrEqual(768);
      const previous = boxes[index - 1];
      if (previous) expect(box.y).toBeGreaterThanOrEqual(previous.bottom);
    }
  }
});
