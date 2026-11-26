/**
 * The click counter in `node` reads `DATA_TEMPLATE_BEATS` from `core` to know how many clicks
 * each data template takes. These tests render every template and check its last beat lands on
 * the click that table predicts, so the table and the templates cannot drift apart.
 */
import { DATA_TEMPLATE_BEATS, DATA_TEMPLATE_NAMES } from "@react-decks/core";
import { screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps, DataTemplateName } from "./data-template-props";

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

/** How many clicks the table says a template's beats take, for the fixture's props. */
function predictedBeats(name: DataTemplateName): number {
  const rule = DATA_TEMPLATE_BEATS[name];
  if (rule.kind === "fixed") return rule.beats;
  const list = Object.entries(fixtures[name]).find(([prop]) => prop === rule.prop)?.[1];
  if (!Array.isArray(list)) throw new Error(`${name} fixture has no ${rule.prop} list`);
  return list.length + rule.extra;
}

/** What a viewer sees of the template: each text with its effective opacity. */
function pose(): string[] {
  const region = screen.getByRole("region", { name: "Template" });
  return Array.from(region.querySelectorAll("*")).flatMap((element) => {
    const text = Array.from(element.childNodes)
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.nodeValue ?? "")
      .join("")
      .trim();
    if (!text) return [];
    let opacity = 1;
    let hidden = false;
    for (let part: Element | null = element; part && part !== region; part = part.parentElement) {
      const style = getComputedStyle(part);
      opacity *= Number(style.opacity || 1);
      hidden ||= style.visibility === "hidden" || style.display === "none";
    }
    return [`${text}: ${hidden ? 0 : opacity}`];
  });
}

beforeEach(() => installTheme(resolveTheme()));

it("the beat table names exactly the templates DataTemplate renders", () => {
  expect([...DATA_TEMPLATE_NAMES].sort()).toEqual(Object.keys(fixtures).sort());
});

it.each(DATA_TEMPLATE_NAMES)(
  "%s plays its last beat on the click the beat table predicts",
  async (name) => {
    // Start on click 1, so the last beat has a click before it and one after on the slide.
    const beats = predictedBeats(name);
    const at = 1;
    const view = await setup(
      () => (
        <section aria-label="Template">
          <DataTemplate {...fixtures[name]} at={at} />
        </section>
      ),
      { click: beats - 1, instant: true, clicks: beats + 1 },
    );
    const before = pose();
    await view.next();
    const last = pose();
    await view.next();
    expect(last).not.toEqual(before);
    expect(pose()).toEqual(last);
  },
);
