/** Numeric checks for the scatter plot's independent scales and fitted line. */
import { expect, it } from "vitest";
import { scatterLayout } from "./scatter-layout";

it("rounds the four bounds outward and keeps the input order, with higher y nearer the top", () => {
  expect(
    scatterLayout(
      [
        { x: 0, y: -2 },
        { x: 8, y: -5 },
        { x: -8, y: 7 },
      ],
      false,
    ),
  ).toEqual({
    xMin: -10,
    xMax: 10,
    yMin: -6,
    yMax: 8,
    xDigits: 0,
    yDigits: 0,
    points: [
      { left: 50, top: expect.closeTo(1000 / 14, 10) },
      { left: 90, top: expect.closeTo(1300 / 14, 10) },
      { left: 10, top: expect.closeTo(100 / 14, 10) },
    ],
    trend: null,
  });
});

it("gives tight fractional axes round bounds and enough digits to print them distinctly", () => {
  const layout = scatterLayout(
    [
      { x: 1.0012, y: 0.0022 },
      { x: 1.0027, y: 0.0033 },
      { x: 1.0041, y: 0.0038 },
    ],
    false,
  );
  expect(layout).toMatchObject({
    xMin: 1.001,
    xMax: 1.0045,
    yMin: 0.002,
    yMax: 0.004,
    xDigits: 4,
    yDigits: 4,
  });
  expect(layout.points).toEqual([
    { left: expect.closeTo(40 / 7, 10), top: expect.closeTo(90, 10) },
    { left: expect.closeTo(340 / 7, 10), top: expect.closeTo(35, 10) },
    { left: expect.closeTo(620 / 7, 10), top: expect.closeTo(10, 10) },
  ]);
});

it("fits all points by least squares and extends the line to both sides of the plot", () => {
  const { trend } = scatterLayout(
    [
      { x: 0, y: 0 },
      { x: 1, y: 2 },
      { x: 2, y: 1 },
    ],
    true,
  );
  expect(trend).toEqual({ x1: 0, y1: 75, x2: 100, y2: 25 });
});

it.each([
  [[0, 0, 100, 100], 100, 0],
  [[100, 100, 0, 0], 0, 100],
] as const)("clips both ends of the fitted line for y values %j", (ys, y1, y2) => {
  const { trend } = scatterLayout(
    ys.map((y, i) => ({ x: [0, 25, 75, 100][i] ?? 0, y })),
    true,
  );
  expect(trend).toEqual({
    x1: expect.closeTo(100 / 12, 10),
    y1,
    x2: expect.closeTo(100 - 100 / 12, 10),
    y2,
  });
});

it("centres a constant x scale when no trend is requested", () => {
  const { points, trend } = scatterLayout(
    [4, 6, 8].map((y) => ({ x: -3, y })),
    false,
  );
  expect(points).toEqual([
    { left: 50, top: 100 },
    { left: 50, top: 50 },
    { left: 50, top: 0 },
  ]);
  expect(trend).toBeNull();
});

it("centres the dots and fitted line when every y is equal", () => {
  const { points, trend } = scatterLayout(
    [4, 6, 8].map((x) => ({ x, y: -3 })),
    true,
  );
  expect(points).toEqual([
    { left: 0, top: 50 },
    { left: 50, top: 50 },
    { left: 100, top: 50 },
  ]);
  expect(trend).toEqual({ x1: 0, y1: 50, x2: 100, y2: 50 });
});
