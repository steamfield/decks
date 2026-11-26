/** The axis, column heights and first-to-last change for a column-growth chart. */
import { expect, it } from "vitest";
import { columnGrowthLayout } from "./column-growth-layout";

const columns = (...values: number[]) =>
  values.map((value, index) => ({ label: String(index), value }));

it("scales the columns to a zero-based axis whose ceiling can equal the largest value", () => {
  expect(columnGrowthLayout(columns(20, 35, 50))).toEqual({
    ceiling: 50,
    ticks: [0, 10, 20, 30, 40, 50],
    digits: 0,
    heights: [40, 70, 100],
    change: 150,
  });
});

it("keeps the given order and rounds a fall from first to last to a negative percent", () => {
  expect(columnGrowthLayout(columns(90, 60, 40))).toEqual({
    ceiling: 100,
    ticks: [0, 20, 40, 60, 80, 100],
    digits: 0,
    heights: [90, 60, 40],
    change: -56,
  });
});

it("uses the highest period for the axis and equal endpoints for zero change", () => {
  const { ticks, ...layout } = columnGrowthLayout(columns(0.1, 0.11, 0.1));
  expect(layout).toEqual({
    ceiling: 0.125,
    digits: 3,
    heights: [80, 88, 80],
    change: 0,
  });
  expect(ticks.map((tick) => tick.toFixed(layout.digits))).toEqual([
    "0.000",
    "0.025",
    "0.050",
    "0.075",
    "0.100",
    "0.125",
  ]);
});

it("gives a zero-valued last period zero height and a complete loss", () => {
  const { heights, change } = columnGrowthLayout(columns(25, 0));
  expect(heights).toEqual([100, 0]);
  expect(change).toBe(-100);
});
