/** Seek actual CSS transitions before the browser has a chance to finish them. */
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/motion.fixture";
import { position, settled, slideNo } from "./fixtures/motion-gallery";

async function seek(page: Page, key: string, time: number) {
  const handle = await page.locator("[data-deck-active]").evaluateHandle((slide, time) => {
    const pose = (el: Element) => {
      const style = getComputedStyle(el);
      return [style.opacity, style.transform, style.filter, style.clipPath].join("/");
    };
    const elements = Array.from(slide.querySelectorAll("[data-step-state]"));
    const start = elements.map(pose);
    const result = new Promise<{ start: string[]; end: string[]; span: number; delays: number[] }>(
      (resolve) => {
        const observer = new MutationObserver(() => {
          observer.disconnect();
          const animations = slide
            .getAnimations({ subtree: true })
            .filter((a) => a instanceof CSSTransition);
          for (const a of animations) {
            a.pause();
            a.currentTime = time;
          }
          resolve({
            start,
            end: elements.map(pose),
            span: Math.max(
              ...animations.map((a) => Number(a.effect?.getComputedTiming().endTime ?? 0)),
            ),
            delays: elements.flatMap((el) =>
              el
                .getAnimations()
                .filter((a) => a instanceof CSSTransition && a.transitionProperty === "opacity")
                .map((a) => a.effect?.getTiming().delay ?? 0),
            ),
          });
        });
        observer.observe(slide, {
          subtree: true,
          attributes: true,
          attributeFilter: ["data-step-state"],
        });
      },
    );
    return { result };
  }, time);
  try {
    await page.keyboard.press(key);
    return await handle.evaluate((h) => h.result);
  } finally {
    await handle.dispose();
  }
}

for (const name of ["fade", "rise", "drop", "scale", "blur", "wipe", "stagger", "text-char"]) {
  test(`${name} moves within 50 ms on Back and finishes within 300 ms`, async ({ page }) => {
    const no = slideNo(name);
    await page.goto(`/#/${no}?clicks=1`);
    await position(page, no, 1);
    await settled(page, no, 1);
    const { start, end, span, delays } = await seek(page, "ArrowLeft", 50);
    expect(end).not.toEqual(start);
    expect(span).toBeLessThanOrEqual(300);
    if (name === "stagger" || name === "text-char") {
      expect(delays.at(-1)).toBe(0);
      expect(delays[0]).toBeGreaterThan(0);
      expect(delays).toEqual([...delays].sort((a, b) => b - a));
    }
  });
}

test("Back reverses an interrupted rise from its current pose", async ({ page }) => {
  const no = slideNo("rise");
  await page.goto(`/#/${no}`);
  await position(page, no);
  await settled(page, no, 0);
  const entry = await seek(page, "ArrowRight", 80);
  expect(entry.end).not.toEqual(entry.start);
  const back = await seek(page, "ArrowLeft", 0);
  expect(back.end).toEqual(entry.end);
  await page.evaluate(() => {
    for (const a of document.getAnimations()) a.finish();
  });
  await settled(page, no, 0);
  await expect(page.locator("[data-deck-active] [data-step-state]")).toHaveCSS(
    "visibility",
    "hidden",
  );
});

test("Back restores an exited card within 300 ms", async ({ page }) => {
  const no = slideNo("rise");
  await page.goto(`/#/${no}?clicks=2`);
  await position(page, no, 2);
  await settled(page, no, 2);
  const { start, end, span } = await seek(page, "ArrowLeft", 50);
  expect(end).not.toEqual(start);
  expect(span).toBeLessThanOrEqual(300);
});
