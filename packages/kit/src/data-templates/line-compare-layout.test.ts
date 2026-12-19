/** How a line trend's comparison prints its difference and places its dots, marks and labels. */
import { describe, expect, it } from "vitest";
import { shownLabels } from "./axis-labels";
import type { Series } from "./data-template-props";
import { type CompareInput, compareLayout, differenceText } from "./line-compare-layout";
import { lineTrendLayout } from "./line-trend-layout";

const x = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
// On a 50 ceiling: Harbour tops 80 64 0 0 8 16, River 100 72 58 46 38 30, lefts 0 to 100 by 20.
const ferries: Series[] = [
  { label: "Harbour", values: [10, 18, 50, 50, 46, 42] },
  { label: "River", values: [0, 14, 21, 27, 31, 35] },
];

function input(series: readonly Series[], labels = x, ceiling = 50): CompareInput {
  return {
    series,
    x: labels,
    shownX: shownLabels(labels.length),
    points: lineTrendLayout(series, ceiling).map(({ points }) => points),
    affixes: { suffix: "k" },
  };
}

describe("differenceText", () => {
  it.each<[string, Parameters<typeof differenceText>, string]>([
    ["a fall along one series, signed", ["change", 50, 42, { suffix: "k" }], "−8k"],
    ["a rise along one series, signed", ["change", 42, 50, { suffix: "k" }], "+8k"],
    ["the sign before the prefix", ["change", 50, 42, { prefix: "€", suffix: "k" }], "−€8k"],
    ["a tie along one series", ["change", 42, 42, { suffix: "k" }], "No change"],
    ["a gap between series, unsigned", ["gap", 42, 35, { suffix: "k" }], "7k gap"],
    ["a gap measured the other way", ["gap", 35, 42, { suffix: "k" }], "7k gap"],
    ["a tie between series", ["gap", 35, 35, { suffix: "k" }], "Tied"],
    ["the values' own precision", ["gap", 1.2, 1.25, { suffix: "k" }], "0.05k gap"],
    [
      "more digits for a gap that would round to zero",
      ["change", 3, 3.001, { suffix: "k" }],
      "+0.001k",
    ],
    [
      "the smallest step for one that still would",
      ["change", 3, 3.00001, { suffix: "k" }],
      "+<0.0001k",
    ],
    ["the smallest step on a gap", ["gap", 3.00001, 3, { suffix: "k" }], "<0.0001k gap"],
  ])("prints %s", (_, args, text) => {
    expect(differenceText(...args)).toBe(text);
  });

  it("prints in the deck language", () => {
    expect(differenceText("gap", 1.5, 2.75, { suffix: "k" }, "de-DE")).toBe("1,25k gap");
  });
});

describe("a change along one series", () => {
  it("marks both points, accents the path between them and prints the change beside it", () => {
    const comparison = {
      kind: "change",
      from: { series: 0, x: 3 },
      to: { series: 0, x: 5 },
    } as const;
    expect(compareLayout(comparison, input(ferries))).toEqual({
      kind: "change",
      name: "Harbour, Apr 50k to Jun 42k: −8k",
      dots: [
        { left: 60, top: 0 },
        { left: 100, top: 16 },
      ],
      segment: "M60 0 L80 8 L100 16",
      labels: [
        { text: "Apr 50k", left: 60, top: 0, side: "above", align: "middle" },
        { text: "Jun 42k", left: 100, top: 16, side: "below", align: "end" },
        { text: "−8k", left: 80, top: 8, side: "above", align: "middle" },
      ],
    });
  });

  it("draws the same segment when the later point comes first", () => {
    const comparison = {
      kind: "change",
      from: { series: 0, x: 5 },
      to: { series: 0, x: 3 },
    } as const;
    const layout = compareLayout(comparison, input(ferries));
    expect(layout).toMatchObject({ name: "Harbour, Jun 42k to Apr 50k: +8k" });
    expect(layout.kind === "change" && layout.segment).toBe("M60 0 L80 8 L100 16");
  });

  it("moves the change past the point labels to the nearer clear side", () => {
    // Apr and May both carry labels above their dots, close to the segment's middle.
    const comparison = {
      kind: "change",
      from: { series: 0, x: 3 },
      to: { series: 0, x: 4 },
    } as const;
    const layout = compareLayout(comparison, input(ferries));
    expect(layout.kind === "change" && layout.labels).toEqual([
      { text: "Apr 50k", left: 60, top: 0, side: "above", align: "middle" },
      { text: "May 46k", left: 80, top: 8, side: "above", align: "middle" },
      { text: "−4k", left: 70, top: 8, side: "below", align: "middle" },
    ]);
  });

  it("hangs a label in a dip below its dot and one at the left edge inward", () => {
    const dip: Series[] = [{ label: "Pier", values: [20, 10, 30] }];
    const comparison = {
      kind: "change",
      from: { series: 0, x: 0 },
      to: { series: 0, x: 1 },
    } as const;
    const layout = compareLayout(comparison, input(dip, ["Q1", "Q2", "Q3"], 40));
    expect(layout.kind === "change" && layout.labels.slice(0, 2)).toEqual([
      { text: "Q1 20k", left: 0, top: 50, side: "above", align: "start" },
      { text: "Q2 10k", left: 50, top: 75, side: "below", align: "middle" },
    ]);
  });
});

describe("a gap between two series", () => {
  it("brackets the gap and lists the labels beside it, towards the middle of the plot", () => {
    const comparison = {
      kind: "gap",
      from: { series: 0, x: 5 },
      to: { series: 1, x: 5 },
    } as const;
    expect(compareLayout(comparison, input(ferries))).toEqual({
      kind: "gap",
      name: "Jun, Harbour 42k and River 35k: 7k gap",
      dots: [
        { left: 100, top: 16 },
        { left: 100, top: 30 },
      ],
      left: 100,
      inward: "left",
      bracket: { top: 16, bottom: 30 },
      labels: [
        { text: "Harbour 42k", top: 10, anchor: 16, leader: false },
        { text: "7k gap", top: 23, anchor: 23, leader: false },
        { text: "River 35k", top: 36, anchor: 30, leader: false },
      ],
    });
  });

  it("drops the bracket for a gap shorter than a label and leads every label to its point", () => {
    const comparison = {
      kind: "gap",
      from: { series: 1, x: 1 },
      to: { series: 0, x: 1 },
    } as const;
    expect(compareLayout(comparison, input(ferries))).toMatchObject({
      name: "Feb, River 14k and Harbour 18k: 4k gap",
      inward: "right",
      bracket: undefined,
      labels: [
        { text: "Harbour 18k", top: 56, anchor: 64, leader: true },
        { text: "4k gap", top: 68, anchor: 68, leader: true },
        { text: "River 14k", top: 80, anchor: 72, leader: true },
      ],
    });
  });

  it("prints a tie and still draws both dots", () => {
    const meeting: Series[] = [
      { label: "Harbour", values: [10, 20] },
      { label: "River", values: [5, 20] },
    ];
    const comparison = {
      kind: "gap",
      from: { series: 0, x: 1 },
      to: { series: 1, x: 1 },
    } as const;
    expect(compareLayout(comparison, input(meeting, ["Q1", "Q2"], 40))).toMatchObject({
      name: "Q2, Harbour 20k and River 20k: Tied",
      dots: [
        { left: 100, top: 50 },
        { left: 100, top: 50 },
      ],
      bracket: undefined,
      labels: [{ text: "Harbour 20k" }, { text: "Tied" }, { text: "River 20k" }],
    });
  });

  it("names an x label the axis skips in both point labels", () => {
    const days = Array.from({ length: 24 }, (_, i) => `Day ${i + 1}`);
    const series: Series[] = [
      { label: "Harbour", values: days.map(() => 40) },
      { label: "River", values: days.map(() => 10) },
    ];
    // A 24-point axis prints every fourth label, so Day 14 has no label of its own.
    expect(shownLabels(days.length)).not.toContain(13);
    const comparison = {
      kind: "gap",
      from: { series: 0, x: 13 },
      to: { series: 1, x: 13 },
    } as const;
    expect(compareLayout(comparison, input(series, days))).toMatchObject({
      name: "Day 14, Harbour 40k and River 10k: 30k gap",
      labels: [{ text: "Harbour, Day 14 40k" }, { text: "30k gap" }, { text: "River, Day 14 10k" }],
    });
  });

  it("shifts the labels down to stay inside the plot when the upper point is at the ceiling", () => {
    const peak: Series[] = [
      { label: "Harbour", values: [10, 50] },
      { label: "River", values: [10, 30] },
    ];
    const comparison = {
      kind: "gap",
      from: { series: 0, x: 1 },
      to: { series: 1, x: 1 },
    } as const;
    expect(compareLayout(comparison, input(peak, ["Q1", "Q2"]))).toMatchObject({
      bracket: { top: 0, bottom: 40 },
      labels: [
        { text: "Harbour 50k", top: 0, anchor: 0, leader: true },
        { text: "20k gap", top: 26, anchor: 20, leader: false },
        { text: "River 30k", top: 52, anchor: 40, leader: true },
      ],
    });
  });
});
