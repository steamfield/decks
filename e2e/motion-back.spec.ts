/** Seek actual CSS transitions before the browser has a chance to finish them. */
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/motion.fixture";
import { position, settled, slideNo } from "./fixtures/motion-gallery";

async function open(page: Page, name: string, click: number) {
  const no = slideNo(name);
  await page.goto(`/#/${no}${click ? `?clicks=${click}` : ""}`);
  await position(page, no, click);
  await settled(page, no, click);
  return no;
}

async function seek(page: Page, key: string, time: number) {
  const handle = await page.locator("[data-deck-active]").evaluateHandle((slide, time) => {
    const elements = Array.from(slide.querySelectorAll("[data-step-state]"));
    const pose = () => {
      const el = elements.at(-1);
      if (!el) throw new Error("Slide has no steps");
      const style = getComputedStyle(el);
      const matrix = new DOMMatrix(style.transform === "none" ? undefined : style.transform);
      const path = slide.querySelector("[data-step-state] path");
      const distance = () => {
        if (path) return parseFloat(getComputedStyle(path).strokeDashoffset);
        if (el.tagName === "MARK") return parseFloat(style.backgroundSize) / 100;
        switch (el.getAttribute("data-step-enter")) {
          case "rise":
            return matrix.f / 52;
          case "drop":
            return matrix.f / -24;
          case "scale":
            return (1 - matrix.a) / 0.08;
          case "blur":
            return parseFloat(style.filter.slice(5)) / 12 || 0;
          case "wipe":
            return parseFloat(style.clipPath.split(" ")[1] ?? "0") / 100;
          default:
            return Number(style.opacity);
        }
      };
      return {
        value: distance(),
        opacity: Number(style.opacity),
        visibility: getComputedStyle(elements[0] ?? el).visibility,
      };
    };
    const start = pose();
    const result = new Promise<{
      start: typeof start;
      initial: typeof start;
      end: typeof start;
      span: number;
      delays: number[];
    }>((resolve) => {
      const observer = new MutationObserver(() => {
        observer.disconnect();
        const animations = slide
          .getAnimations({ subtree: true })
          .filter((a) => a instanceof CSSTransition);
        for (const a of animations) {
          a.pause();
          a.currentTime = 0;
        }
        const initial = pose();
        for (const a of animations) a.currentTime = time;
        resolve({
          start,
          initial,
          end: pose(),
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
    });
    return { result };
  }, time);
  try {
    await page.keyboard.press(key);
    return await handle.evaluate((h) => h.result);
  } finally {
    await handle.dispose();
  }
}

const drawings = ["highlight", "draw", "mark-until"];
for (const click of [1, 2]) {
  const names =
    click === 1
      ? ["fade", "rise", "drop", "scale", "blur", "wipe", "stagger", "text-char"]
      : ["rise"];
  for (const name of [...names, ...drawings]) {
    test(`${name} Back from click ${click} covers 15% by 50 ms and finishes within 300 ms`, async ({
      page,
    }) => {
      await open(page, name, click);
      const { start, end, span, delays } = await seek(page, "ArrowLeft", 50);
      expect.soft(span).toBeLessThanOrEqual(300);
      expect(Math.abs(end.value - start.value)).toBeGreaterThanOrEqual(0.15);
      if (name === "stagger" || name === "text-char") {
        expect(delays.at(-1)).toBe(0);
        expect(delays[0]).toBeGreaterThan(0);
        expect(delays).toEqual([...delays].sort((a, b) => b - a));
      }
    });
  }
}

for (const key of ["ArrowLeft", "ArrowRight"]) {
  test(`${key} keeps an interrupted rise visible while it retraces`, async ({ page }) => {
    const no = await open(page, "rise", 0);
    const entry = await seek(page, "ArrowRight", 80);
    expect(entry.end).not.toEqual(entry.start);
    const back = await seek(page, key, 50);
    expect(back.initial).toEqual(entry.end);
    expect(back.end.opacity).toBeGreaterThan(0);
    expect(back.end.opacity).toBeLessThan(entry.end.opacity);
    expect(back.end.visibility).toBe("visible");
    await page.evaluate(() => {
      for (const a of document.getAnimations()) a.finish();
    });
    await settled(page, no, key === "ArrowLeft" ? 0 : 2);
    await expect(page.locator("[data-deck-active] [data-step-state]")).toHaveCSS(
      "visibility",
      "hidden",
    );
  });
}

test("An interrupted drawing stays visible while the stroke retracts", async ({ page }) => {
  await open(page, "draw", 0);
  const entry = await seek(page, "ArrowRight", 400);
  const back = await seek(page, "ArrowLeft", 210);
  expect(back.end.value).toBeGreaterThan(entry.end.value);
  expect(back.end.value).toBeLessThan(1);
  expect(back.end.visibility).toBe("visible");
});

for (const name of drawings) {
  test(`Classic restores ${name} over 600 ms after until`, async ({ page }) => {
    await open(page, name, 2);
    await page.evaluate(() => {
      document.documentElement.dataset.deckMotionStyle = "classic";
    });
    const { span } = await seek(page, "ArrowLeft", 50);
    expect(span).toBe(600);
  });
}
