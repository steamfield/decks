/** Checks area scaling and label placement for nested markets. */
import { expect, it } from "vitest";
import { CIRCLE_LEFT, LABEL_LEFT, marketSizeLayout, marketSizeShift } from "./market-size-layout";

it("draws a quarter-sized market at half the diameter on the same baseline", () => {
  const circles = marketSizeLayout([100, 25]);
  const largestHeight = circles[0]?.height ?? 1;
  expect(circles.map(({ height }) => (height / largestHeight) ** 2)).toEqual([1, 0.25]);
  expect(circles.map(({ height, circleTop }) => height + circleTop)).toEqual([100, 100]);
});

it("keeps a tiny market at its actual size and its label above the baseline", () => {
  const circles = marketSizeLayout([1000, 100, 1]);
  const largestHeight = circles[0]?.height ?? 1;
  expect(circles.map(({ height }) => (height / largestHeight) ** 2)).toEqual([
    1,
    expect.closeTo(0.1, 12),
    expect.closeTo(0.001, 12),
  ]);
  expect(circles.at(-1)?.circleTop).toBeGreaterThan(97);
  expect(circles.at(-1)?.labelTop).toBeLessThan(100);
});

it("centres the outer circle and label column with equal left and right margins", () => {
  const width = 1500;
  const height = 550;
  const labelWidth = 350;
  const circleHeight = marketSizeLayout([100, 25])[0]?.height ?? 0;
  const shift = (width * marketSizeShift(width, height, labelWidth)) / 100;
  const leftMargin = (width * CIRCLE_LEFT) / 100 + shift - (height * circleHeight) / 200;
  const rightMargin = width - ((width * LABEL_LEFT) / 100 + shift + labelWidth);
  expect(leftMargin).toBeCloseTo(rightMargin, 12);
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
    const largestHeight = circles[0]?.height ?? 1;
    for (const [index, { labelTop, circleTop, height }] of circles.entries()) {
      const previous = circles[index - 1];
      const spacing = ((heights[index] ?? 0) + (heights[index - 1] ?? 0)) / 2;
      if (previous) expect(labelTop - previous.labelTop).toBeGreaterThanOrEqual(spacing);
      expect(labelTop).toBeGreaterThan(0);
      expect(labelTop).toBeLessThanOrEqual(100);
      expect((height / largestHeight) ** 2).toBeCloseTo(
        (values[index] ?? 0) / (values[0] ?? 1),
        12,
      );
      expect(height + circleTop).toBe(100);
    }
  },
);
