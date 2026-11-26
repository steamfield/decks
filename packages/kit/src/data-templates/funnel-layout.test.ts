/** Checks the percentages and focus stage the funnel draws. */
import { expect, it } from "vitest";
import { funnelLayout } from "./funnel-layout";

it("scales widths against the first stage and rounds retention against the stage above", () => {
  expect(funnelLayout([200, 136, 60, 21])).toEqual({
    widths: [100, 68, 30, 10.5],
    rates: [68, 44, 35],
    worst: 3,
  });
});

it("keeps a 40-person stage proportional to the 10,000-person first stage", () => {
  expect(funnelLayout([10000, 8000, 5000, 2000, 1000, 40]).widths.at(-1)).toBe(0.4);
});

it("rounds a retention of exactly 14.5 percent up to 15 percent", () => {
  expect(funnelLayout([200, 29]).rates).toEqual([15]);
});

it.each([
  [[100, 50, 25], 50],
  [[5, 4.5, 4.05], 90],
] as const)("picks the earlier of equal retention ratios for %j", (values, rate) => {
  expect(funnelLayout(values)).toMatchObject({ rates: [rate, rate], worst: 1 });
});

it("picks the actual loss even when both displayed rates round to 100 percent", () => {
  expect(funnelLayout([1000, 1000, 996])).toMatchObject({ rates: [100, 100], worst: 2 });
});

it("picks the first transition when every stage retains everyone", () => {
  expect(funnelLayout([20, 20, 20])).toMatchObject({ rates: [100, 100], worst: 1 });
});
