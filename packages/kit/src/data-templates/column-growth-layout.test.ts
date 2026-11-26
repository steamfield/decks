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
  });
});

it("keeps the given order and rounds a fall from first to last to a negative percent", () => {
  expect(columnGrowthLayout(columns(90, 60, 40))).toMatchObject({
    ceiling: 100,
    heights: [90, 60, 40],
    change: -56,
  });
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
