/** The axis, column heights and first-to-last change for a column-growth chart. */
import { expect, it } from "vitest";
import { columnGrowthLayout } from "./column-growth-layout";

const columns = (...values: number[]) =>
  values.map((value, index) => ({ label: String(index), value }));

it("scales the columns to a zero-based axis whose ceiling can equal the largest value", () => {
  expect(columnGrowthLayout(columns(20, 35, 50))).toMatchObject({
    ceiling: 50,
    heights: [40, 70, 100],
    change: 150,
    calloutSide: "left",
    calloutNeedsRoom: false,
  });
});

it("keeps the given order and rounds a fall from first to last to a negative percent", () => {
  expect(columnGrowthLayout(columns(90, 60, 40))).toMatchObject({
    ceiling: 100,
    heights: [90, 60, 40],
    change: -56,
    calloutSide: "right",
    calloutNeedsRoom: false,
  });
});

it.each([
  [
    "keeps an equal-endpoint callout on the left and clears a full-height first column",
    [50, 45, 50],
    { heights: [100, 90, 100], change: 0, calloutSide: "left", calloutNeedsRoom: true },
  ],
  [
    "reserves room for a tall column next to the first of eight",
    [10, 60, 60, 60, 60, 60, 60, 80],
    { calloutSide: "left", calloutNeedsRoom: true },
  ],
  [
    "reserves room for a tall column next to the last of eight",
    [100, 100, 100, 100, 100, 100, 100, 10],
    { calloutSide: "right", calloutNeedsRoom: true },
  ],
  [
    "reserves room when the rising callout reaches the fourth value",
    [10, 20, 25, 60, 60, 60, 60, 80],
    { calloutSide: "left", calloutNeedsRoom: true },
  ],
  [
    "reserves room at exactly two-thirds of the ceiling",
    [40, 50, 60],
    { ceiling: 60, calloutNeedsRoom: true },
  ],
  [
    "keeps the plot at full height just below two-thirds of the ceiling",
    [39.99, 50, 60],
    { ceiling: 60, calloutNeedsRoom: false },
  ],
] as const)("%s", (_behavior, values, expected) => {
  expect(columnGrowthLayout(columns(...values))).toMatchObject(expected);
});

it("uses the highest period for the axis and equal endpoints for zero change", () => {
  expect(columnGrowthLayout(columns(0.1, 0.11, 0.1))).toMatchObject({
    ceiling: 0.125,
    heights: [80, 88, 80],
    change: 0,
  });
});

it("gives a zero-valued last period zero height and a complete loss", () => {
  const { heights, change } = columnGrowthLayout(columns(25, 0));
  expect(heights).toEqual([100, 0]);
  expect(change).toBe(-100);
});
