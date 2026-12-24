/**
 * A theme designs a chart by the parts around it: the panel, the heading, the source line and, on
 * a chart whose last beat singles something out in words, the finding.
 */
import { DATA_TEMPLATE_NAMES } from "@react-decks/core";
import { screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps, DataTemplateName, DataTemplateProps } from "./data-template-props";

const source = "Harbour log, 2025";
const fixtures: { readonly [Name in DataTemplateName]: DataProps<Name> } = {
  "line-trend": {
    template: "line-trend",
    source,
    x: ["Mon", "Tue", "Wed", "Thu"],
    series: [{ label: "Ferries", values: [12, 18, 15, 24] }],
  },
  "column-growth": {
    template: "column-growth",
    source,
    columns: [
      { label: "2023", value: 40 },
      { label: "2024", value: 55 },
      { label: "2025", value: 90 },
    ],
  },
  waterfall: {
    template: "waterfall",
    source,
    start: { label: "Open", value: 100 },
    changes: [
      { label: "Routes", value: 40 },
      { label: "Fuel", value: -25 },
    ],
    end: "Close",
  },
  "stacked-bars": {
    template: "stacked-bars",
    source,
    groups: ["Q1", "Q2"],
    segments: [
      { label: "Ferries", values: [10, 14] },
      { label: "Tours", values: [4, 9] },
    ],
  },
  "data-table": {
    template: "data-table",
    source,
    columns: ["Route", "Trips"],
    rows: [
      ["Harbour", "42"],
      ["River", "35"],
    ],
    highlight: { row: 0 },
  },
  slope: {
    template: "slope",
    source,
    from: "2024",
    to: "2025",
    rows: [
      { label: "Harbour", from: 30, to: 42 },
      { label: "River", from: 28, to: 35 },
    ],
  },
  funnel: {
    template: "funnel",
    source,
    stages: [
      { label: "Visited", value: 100 },
      { label: "Booked", value: 40 },
    ],
  },
  quadrant: {
    template: "quadrant",
    source,
    x: { low: "Cheap", high: "Costly" },
    y: { low: "Slow", high: "Fast" },
    items: [
      { label: "Ferry", x: 0.2, y: 0.8 },
      { label: "Bus", x: 0.6, y: 0.3 },
    ],
  },
  scatter: {
    template: "scatter",
    source,
    x: "Distance",
    y: "Fare",
    points: [
      { x: 1, y: 2 },
      { x: 2, y: 3, label: "Harbour" },
      { x: 3, y: 5 },
    ],
  },
  gantt: {
    template: "gantt",
    source,
    ticks: ["Jan", "Feb", "Mar"],
    tasks: [
      { label: "Dredge", start: 0, end: 1 },
      { label: "Dock", start: 1, end: 3 },
    ],
  },
  "heat-grid": {
    template: "heat-grid",
    source,
    columns: ["Mon", "Tue"],
    rows: [
      { label: "Harbour", values: [4, 9] },
      { label: "River", values: [2, 6] },
    ],
    focus: { row: 0, column: 1 },
  },
  "progress-goal": { template: "progress-goal", source, label: "Trips", value: 84, goal: 100 },
  "market-size": {
    template: "market-size",
    source,
    markets: [
      { label: "All travel", value: 900 },
      { label: "Ferries", value: 120 },
    ],
  },
  mekko: {
    template: "mekko",
    source,
    segments: ["Day", "Night"],
    columns: [
      { label: "Harbour", values: [30, 12] },
      { label: "River", values: [20, 5] },
    ],
    focus: { column: 0, segment: 1 },
  },
};

/** The templates that say their finding in words on the chart, and the words they say here. */
const findings: Partial<Record<DataTemplateName, string>> = {
  "line-trend": "Ferries24",
  "column-growth": "+125% 2023 to 2025",
};

/** Renders a chart in its finished pose and returns its figure. */
async function show(props: DataTemplateProps) {
  await setup(() => <DataTemplate {...props} />, { click: 9, clicks: 9, instant: true });
  return screen.getByRole("figure");
}

/** Each named part under `root`, with its text. */
const parts = (root: Element) =>
  Object.fromEntries(
    Array.from(root.querySelectorAll("[data-deck-part]"), (part) => [
      part.getAttribute("data-deck-part"),
      part.textContent,
    ]),
  );

beforeEach(() => installTheme(resolveTheme({ extends: "classic" })));

it.each(DATA_TEMPLATE_NAMES)("%s carries its name and names its parts", async (name) => {
  const title = "Ferries carry the week";
  const figure = await show({ ...fixtures[name], title });
  expect(figure).toHaveAttribute("data-deck-template", name);
  const finding = findings[name];
  expect(parts(figure)).toEqual({
    panel: expect.stringContaining(title),
    title,
    source,
    ...(finding === undefined ? {} : { finding }),
  });
});

it.each(DATA_TEMPLATE_NAMES)("%s has no title part when it has no title", async (name) => {
  expect(Object.keys(parts(await show(fixtures[name])))).not.toContain("title");
});

it.each(["line-trend", "column-growth"] as const)(
  "%s marks its finding as current from the click that shows it",
  async (name) => {
    const view = await setup(() => <DataTemplate {...fixtures[name]} at={1} />, {
      click: 1,
      clicks: 9,
      instant: true,
    });
    const finding = () => screen.getByRole("figure").querySelector('[data-deck-part="finding"]');
    expect(finding()).not.toHaveAttribute("data-deck-current");
    await view.next();
    expect(finding()).toHaveAttribute("data-deck-current");
  },
);
