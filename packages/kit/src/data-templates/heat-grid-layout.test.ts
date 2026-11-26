/** Checks the heat grid's tint scale independently of its table and motion. */
import { expect, it } from "vitest";
import { heatGridLayout } from "./heat-grid-layout";

it("maps each value continuously from the smallest to the largest observed value", () => {
  expect(
    heatGridLayout([
      [72, 94, 116],
      [160, 204, 248],
    ]),
  ).toEqual([
    [6, 12.125, 18.25],
    [30.5, 42.75, 55],
  ]);
});

it("gives every cell the midpoint tint when all values are equal", () => {
  expect(
    heatGridLayout([
      [0, 0],
      [0, 0],
    ]),
  ).toEqual([
    [30.5, 30.5],
    [30.5, 30.5],
  ]);
});

it("preserves small tint differences near the minimum when one value dominates the range", () => {
  expect(
    heatGridLayout([
      [1, 2],
      [3, 101],
    ]),
  ).toEqual([
    [6, 6.49],
    [6.98, 55],
  ]);
});
