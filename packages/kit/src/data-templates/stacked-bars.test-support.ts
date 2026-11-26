import type { DataProps, Series } from "./data-template-props";

/** A chart with one zero and three overlapping columns for format and motion tests. */
export const stackedBarsFixture = {
  template: "stacked-bars",
  source: "Harbour log, 2025",
  title: "Charter trips were highest in the west.",
  groups: ["East", "North", "West"],
  segments: [
    { label: "Ferries", values: [30, 50, 40] },
    { label: "Tours", values: [10, 0, 5] },
    { label: "Charters", values: [5, 15, 30] },
  ] satisfies [Series, Series, Series],
} satisfies DataProps<"stacked-bars">;
