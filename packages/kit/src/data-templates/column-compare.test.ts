/** The column pair a column-growth chart compares, the change between them and how it prints. */
import { describe, expect, it } from "vitest";
import { calloutSide, formatChange, resolveColumnCompare } from "./column-compare";

const years = [
  { label: "2021", value: 0 },
  { label: "2022", value: 24 },
  { label: "2023", value: 29 },
  { label: "2024", value: 41 },
  { label: "2025", value: 50 },
];
const plain = { prefix: "", suffix: "" };

describe("formatChange", () => {
  it.each([
    ["a relative rise in whole percent", 20, 50, "relative", plain, "+150%"],
    ["a relative fall with a minus sign", 90, 40, "relative", plain, "−56%"],
    ["a relative change under 1% with one more digit", 1000, 1001, "relative", plain, "+0.1%"],
    [
      "a relative change under 0.01% as below the finest step",
      100000,
      100001,
      "relative",
      plain,
      "+<0.01%",
    ],
    [
      "an absolute change with the chart's affixes",
      0,
      12,
      "absolute",
      { prefix: "", suffix: "k" },
      "+12k",
    ],
    [
      "an absolute fall with the sign before the prefix",
      5,
      2,
      "absolute",
      { prefix: "$", suffix: "m" },
      "−$3m",
    ],
    ["an absolute change at the values' precision", 0.1, 0.11, "absolute", plain, "+0.01"],
    [
      "an absolute change finer than the values with more digits",
      1,
      1.001,
      "absolute",
      plain,
      "+0.001",
    ],
    [
      "percentage points with one digit and no chart suffix",
      40,
      44.2,
      "points",
      { prefix: "", suffix: "%" },
      "+4.2 pts",
    ],
    ["percentage points finer than one digit", 40, 40.04, "points", plain, "+0.04 pts"],
    ["percentage points below the finest step", 40, 40.0001, "points", plain, "+<0.001 pts"],
  ] as const)("prints %s", (_case, from, to, kind, affixes, expected) => {
    expect(formatChange(from, to, kind, "en-US", affixes)).toBe(expected);
  });

  it.each(["relative", "absolute", "points"] as const)(
    "prints No change for equal values as a %s change",
    (kind) => {
      expect(formatChange(36, 36, kind, "en-US", plain)).toBe("No change");
    },
  );

  it("uses the deck locale for the digits", () => {
    expect(formatChange(1, 1.5, "absolute", "de-DE", plain)).toBe("+0,5");
  });
});

describe("resolveColumnCompare", () => {
  it("compares the first and last column relatively by default", () => {
    expect(resolveColumnCompare(years.slice(1), undefined, "")).toEqual({
      from: 0,
      to: 3,
      kind: "relative",
      named: false,
    });
  });

  it("resolves a named pair by label and defaults the change to relative", () => {
    expect(resolveColumnCompare(years, { from: "2022", to: "2024" }, "")).toEqual({
      from: 1,
      to: 3,
      kind: "relative",
      named: true,
    });
  });

  it("allows a zero first column when the change is absolute", () => {
    expect(
      resolveColumnCompare(years, { from: "2021", to: "2025", change: "absolute" }, "k"),
    ).toEqual({ from: 0, to: 4, kind: "absolute", named: true });
  });

  it("allows percentage points on a percent chart", () => {
    expect(
      resolveColumnCompare(years, { from: "2022", to: "2025", change: "points" }, "%"),
    ).toMatchObject({ kind: "points" });
  });

  const repeated = [...years.slice(0, 3), { label: "2023", value: 35 }];

  it.each([
    [
      "a change kind it does not know",
      years,
      { from: "2022", to: "2024", change: "percent" },
      "",
      'column-growth compare.change must be one of relative, absolute, points, got "percent"',
    ],
    [
      "a from label no column has",
      years,
      { from: "2019", to: "2024" },
      "",
      'column-growth compare.from must be one of "2021", "2022", "2023", "2024", "2025", got "2019"',
    ],
    [
      "a to label two columns share",
      repeated,
      { from: "2022", to: "2023" },
      "",
      'column-growth compare.to must name one column, but "2023" labels 2 columns; rename one',
    ],
    [
      "from after to",
      years,
      { from: "2025", to: "2022" },
      "",
      'column-growth compare.to must name a column after compare.from "2025", got "2022"',
    ],
    [
      "from equal to to",
      years,
      { from: "2023", to: "2023" },
      "",
      'column-growth compare.to must name a column after compare.from "2023", got "2023"',
    ],
    [
      "a relative change from a zero column",
      [
        { label: "A", value: 5 },
        { label: "B", value: 0 },
        { label: "C", value: 10 },
      ],
      { from: "B", to: "C" },
      "",
      'column-growth compare.change must be "absolute" when the from column is 0 (relative growth from zero is undefined), got "relative"',
    ],
    [
      "percentage points on a chart without a percent suffix",
      years,
      { from: "2022", to: "2024", change: "points" },
      "k",
      'column-growth suffix must be "%" when compare.change is "points", got "k"',
    ],
    [
      "every column at zero",
      [
        { label: "A", value: 0 },
        { label: "B", value: 0 },
      ],
      { from: "A", to: "B", change: "absolute" },
      "",
      "column-growth columns must include a value above 0, got [0,0]",
    ],
    [
      "a compare that is not an object",
      years,
      "2022",
      "",
      'column-growth compare must be an object with from and to column labels, got "2022"',
    ],
  ] as const)("rejects %s", (_case, columns, compare, suffix, message) => {
    expect(() => resolveColumnCompare(columns, compare, suffix)).toThrow(new Error(message));
  });
});

describe("calloutSide", () => {
  it("puts a rise or a tie on the left and a decline on the right", () => {
    expect([calloutSide(20, 50), calloutSide(50, 50), calloutSide(50, 20)]).toEqual([
      "left",
      "left",
      "right",
    ]);
  });
});
