/** The words of a line trend's comparison: the resolved points, the difference and the labels. */
import { describe, expect, it } from "vitest";
import {
  changePointText,
  differenceText,
  gapPointText,
  resolveComparison,
} from "./line-compare-text";

const k = { affixes: { suffix: "k" } };
const x = ["Jan", "Feb", "Mar"];
const series = [
  { label: "Harbour", values: [10, 18, 50] },
  { label: "River", values: [0, 14, 21] },
];

describe("resolveComparison", () => {
  it("reads one series at two x labels as a change, by exact label", () => {
    const compare = { from: { series: "River", x: "Jan" }, to: { series: "River", x: "Mar" } };
    expect(resolveComparison(compare, undefined, series, x)).toEqual({
      kind: "change",
      from: { series: 1, x: 0 },
      to: { series: 1, x: 2 },
    });
  });

  it("reads two series at one x label as a gap", () => {
    const compare = { from: { series: "Harbour", x: "Feb" }, to: { series: "River", x: "Feb" } };
    expect(resolveComparison(compare, undefined, series, x)).toEqual({
      kind: "gap",
      from: { series: 0, x: 1 },
      to: { series: 1, x: 1 },
    });
  });
});

describe("differenceText", () => {
  it.each<[string, Parameters<typeof differenceText>, string]>([
    ["a fall along one series, signed", ["change", 50, 42, k], "−8k"],
    ["a rise along one series, signed", ["change", 42, 50, k], "+8k"],
    [
      "the sign before the prefix",
      ["change", 50, 42, { affixes: { prefix: "€", suffix: "k" } }],
      "−€8k",
    ],
    ["a tie along one series", ["change", 42, 42, k], "No change"],
    ["a gap between series, unsigned", ["gap", 42, 35, k], "7k gap"],
    ["a gap measured the other way", ["gap", 35, 42, k], "7k gap"],
    ["a tie between series", ["gap", 35, 35, k], "Tied"],
    ["the values' own precision", ["gap", 1.2, 1.25, k], "0.05k gap"],
    ["more digits for a gap that would round to zero", ["change", 3, 3.001, k], "+0.001k"],
    ["the smallest step for one that still would", ["change", 3, 3.00001, k], "+<0.0001k"],
    ["the smallest step on a gap", ["gap", 3.00001, 3, k], "<0.0001k gap"],
  ])("prints %s", (_, args, text) => {
    expect(differenceText(...args)).toBe(text);
  });

  it("prints in the deck language", () => {
    expect(differenceText("gap", 1.5, 2.75, { ...k, locale: "de-DE" })).toBe("1,25k gap");
  });
});

describe("point labels", () => {
  it("names a change's point by its x label", () => {
    expect(changePointText("Apr", 50, k)).toBe("Apr 50k");
  });

  it.each<[string, Parameters<typeof gapPointText>[2], string]>([
    [
      "by series where the axis prints the x",
      { xLabel: "Feb", shown: true, last: false },
      "Harbour 18k",
    ],
    [
      "by series and x where the axis skips the x",
      { xLabel: "Day 14", shown: false, last: false },
      "Harbour, Day 14 18k",
    ],
    ["by value alone at the last x", { xLabel: "Jun", shown: true, last: true }, "18k"],
  ])("names a gap's point %s", (_, place, text) => {
    expect(gapPointText("Harbour", 18, place, k)).toBe(text);
  });
});
