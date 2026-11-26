/** Checks area scaling and label placement for nested markets. */
import { expect, it } from "vitest";
import { marketSizeLayout } from "./market-size-layout";

it("draws a quarter-sized market at half the diameter on the same baseline", () => {
  const circles = marketSizeLayout([100, 25]);
  expect(circles.map(({ diameter }) => diameter)).toEqual([100, 50]);
  expect(circles.map(({ height, circleTop }) => height + circleTop)).toEqual([100, 100]);
});

it("keeps a tiny market at its actual size and its label above the baseline", () => {
  const circles = marketSizeLayout([1000, 100, 1]);
  expect(circles.map(({ diameter }) => diameter)).toEqual([
    100,
    100 * Math.sqrt(0.1),
    100 * Math.sqrt(0.001),
  ]);
  expect(circles.at(-1)?.circleTop).toBeGreaterThan(97);
  expect(circles.at(-1)?.labelTop).toBeLessThan(100);
});

it("keeps each label at its circle top when all the labels fit", () => {
  const circles = marketSizeLayout([900, 360, 90], [18, 18, 18]);
  expect(circles.map(({ labelTop }) => labelTop)).toEqual(
    circles.map(({ circleTop }) => circleTop),
  );
});

it.each([[[100, 96]], [[100, 98, 96]], [[1000, 2, 1]]])(
  "spreads the labels of %j within the plot without changing the circle areas",
  (values) => {
    const heights = values.map((_, index) => 14 + 8 * index);
    const circles = marketSizeLayout(values, heights);
    for (const [index, { labelTop, diameter, circleTop, height }] of circles.entries()) {
      const previous = circles[index - 1];
      const spacing = ((heights[index] ?? 0) + (heights[index - 1] ?? 0)) / 2;
      if (previous) expect(labelTop - previous.labelTop).toBeGreaterThanOrEqual(spacing);
      expect(labelTop).toBeGreaterThan(0);
      expect(labelTop).toBeLessThanOrEqual(100);
      expect((diameter / 100) ** 2).toBeCloseTo((values[index] ?? 0) / (values[0] ?? 1), 12);
      expect(height + circleTop).toBe(100);
    }
  },
);
