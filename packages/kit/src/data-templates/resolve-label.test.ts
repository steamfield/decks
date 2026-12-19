import { expect, it } from "vitest";
import { resolveLabel } from "./resolve-label";

const routes = ["Harbour", "River", "Bay"];

it("returns the index of the entry the name labels", () => {
  expect(resolveLabel("line-trend", "compare.to.series", "River", routes, "series")).toBe(1);
});

it("matches labels exactly, so case and spacing count", () => {
  expect(() => resolveLabel("line-trend", "compare.to.series", "river", routes, "series")).toThrow(
    'line-trend compare.to.series must be one of "Harbour", "River", "Bay", got "river"',
  );
});

it("lists each valid label once when a name is absent", () => {
  expect(() =>
    resolveLabel("bar-board", "highlight", "Eastgate", ["N4", "N4", "S2"], "row"),
  ).toThrow('bar-board highlight must be one of "N4", "S2", got "Eastgate"');
});

it("refuses a name that labels more than one entry", () => {
  expect(() => resolveLabel("bar-board", "highlight", "N4", ["N4", "S2", "N4"], "row")).toThrow(
    'bar-board highlight must name one row, but "N4" labels 2 entries; rename one',
  );
});

it("refuses a name that is not a string", () => {
  expect(() => resolveLabel("column-growth", "compare.from", 2023, ["2023"], "column")).toThrow(
    'column-growth compare.from must be one of "2023", got 2023',
  );
});
