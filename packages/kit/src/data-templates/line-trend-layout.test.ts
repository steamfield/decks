/** Numeric checks for straight segments and the end labels beside them. */
import { expect, it } from "vitest";
import { lineTrendLayout } from "./line-trend-layout";

it("starts at the left edge and draws straight segments through the ceiling and baseline", () => {
  expect(lineTrendLayout([{ label: "Ferries", values: [10, 50, 0] }], 50)).toEqual([
    {
      path: "M0 80 L50 0 L100 100",
      points: [
        { left: 0, top: 80 },
        { left: 50, top: 0 },
        { left: 100, top: 100 },
      ],
      endTops: [100],
    },
  ]);
});

it("aligns separated end labels with their values and keeps the series order", () => {
  const lines = lineTrendLayout(
    [
      { label: "Later", values: [25, 10] },
      { label: "Earlier", values: [0, 40] },
    ],
    50,
  );
  expect(lines.map(({ endTops }) => endTops)).toEqual([[80, 80], [20]]);
});

it("spreads crowded end labels by twelve points without pushing them off the plot", () => {
  const lines = lineTrendLayout(
    [
      { label: "Baseline", values: [20, 0] },
      { label: "Peak", values: [20, 50] },
      { label: "Low", values: [20, 1] },
      { label: "Also low", values: [20, 1] },
    ],
    50,
  );
  expect(lines.map(({ endTops }) => endTops.at(-1))).toEqual([100, 0, 76, 88]);
});
