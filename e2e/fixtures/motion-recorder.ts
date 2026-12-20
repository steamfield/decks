import { expect, type Locator, type Page } from "@playwright/test";
import { settled } from "./deck-driver";

export async function record<T>(
  locator: Locator,
  read: (element: Element) => T,
  settle = () => settled(locator.page()),
) {
  const reader = await locator
    .page()
    .evaluateHandle<(element: Element) => T>(`(${read.toString()})`);
  const recording = await locator.evaluateHandle((element, read) => {
    const values = [read(element)];
    let frame = 0;
    const sample = () => {
      values.push(read(element));
      frame = requestAnimationFrame(sample);
    };
    const observer = new MutationObserver(() => values.push(read(element)));
    observer.observe(element, {
      attributes: true,
      subtree: true,
      childList: true,
      characterData: true,
    });
    frame = requestAnimationFrame(sample);
    return {
      values,
      stop() {
        cancelAnimationFrame(frame);
        observer.disconnect();
        values.push(read(element));
      },
    };
  }, reader);
  await reader.dispose();
  return {
    async log() {
      await settle();
      await recording.evaluate((recording) => recording.stop());
      const values = await recording.evaluate((recording) => recording.values);
      await recording.dispose();
      return values;
    },
  };
}

export function expectMonotone(values: number[], start: number, end: number) {
  expect(values[0], "motion starts at its initial pose").toBe(start);
  expect(values.at(-1), "motion ends at its destination").toBe(end);
  expect(
    values.some((value) => value > Math.min(start, end) && value < Math.max(start, end)),
    "motion includes an intermediate pose",
  ).toBe(true);
  const sign = Math.sign(end - start);
  for (const [index, value] of values.entries()) {
    expect(
      (value - (values[index - 1] ?? start)) * sign,
      `motion at sample ${index}`,
    ).toBeGreaterThanOrEqual(0);
  }
}

export async function noBlankFrame(page: Page, from: number, to: number, key: string) {
  const recording = await page.evaluateHandle(
    ({ from, to }) => {
      const values: boolean[] = [];
      let frame = 0;
      const sample = () => {
        values.push(
          [from, to].some((slide) =>
            Array.from(
              document.querySelectorAll(`[data-deck-slide="${slide}"] > :not([data-deck-layer])`),
            ).some((content) => content.checkVisibility({ checkOpacity: true })),
          ),
        );
        frame = requestAnimationFrame(sample);
      };
      sample();
      return {
        values,
        stop() {
          cancelAnimationFrame(frame);
        },
      };
    },
    { from, to },
  );
  try {
    await page.keyboard.press(key);
    await settled(page);
    await recording.evaluate((recording) => recording.stop());
    const values = await recording.evaluate((recording) => recording.values);
    expect(values, `${key} keeps slide content visible on every frame`).not.toContain(false);
  } finally {
    await recording.dispose();
  }
}

/**
 * Compare every painted pose after a reload with the same slide reached by advancing live.
 * @throws {Error} If no labels were supplied or the live slide is missing their content.
 */
export async function expectStableReload(page: Page, labels: string[]) {
  const [witness] = labels;
  if (!witness) throw new Error("Missing template label");
  function observe(words: string[]) {
    const poses = new Set<string>();
    Reflect.set(window, "templatePoses", poses);
    function sample() {
      requestAnimationFrame(sample);
      const slide = document.querySelector("[data-deck-active]");
      if (!slide || !words.every((word) => slide.textContent?.includes(word))) return;
      const parts = Array.from(slide.querySelectorAll("*")).filter(
        (part) => !part.closest("[data-deck-layer]"),
      );
      if (parts.some((part) => part instanceof HTMLImageElement && !part.naturalWidth)) return;
      const styles = parts.map((part) => {
        const {
          left,
          opacity,
          visibility,
          transform,
          clipPath,
          backgroundSize,
          strokeDasharray,
          strokeDashoffset,
        } = getComputedStyle(part);
        return [
          left,
          opacity,
          visibility,
          transform,
          clipPath,
          backgroundSize,
          strokeDasharray,
          strokeDashoffset,
        ];
      });
      const pose = JSON.stringify([slide.textContent, styles]);
      poses.add(pose);
      return pose;
    }
    return sample();
  }
  const expected = await page.evaluate(observe, labels);
  if (!expected) throw new Error(`Missing live template content: ${labels.join(", ")}`);
  await page.addInitScript(observe, labels);
  await page.reload();
  await expect(page.locator("[data-deck-active]")).toContainText(witness);
  await settled(page);
  expect(await page.evaluate(() => Array.from(Reflect.get(window, "templatePoses")))).toEqual([
    expected,
  ]);
}
