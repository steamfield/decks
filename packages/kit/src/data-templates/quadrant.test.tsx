/** Exercises the quadrant through the public data template and the deck's click controls. */
import { isInaccessible, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const fixture: DataProps<"quadrant"> = {
  template: "quadrant",
  at: 1,
  x: { low: "Low cost", high: "High cost" },
  y: { low: "Slow", high: "Fast" },
  items: [
    { label: "Ferry", x: 0.2, y: 0.8 },
    { label: "Bus", x: 0.6, y: 0.3 },
    { label: "Rail", x: 0.95, y: 0.82 },
  ],
  focus: 2,
  quadrants: ["Bargains", "Premium", "Local", "Express"],
  source: "Harbour routes. Illustrative figures",
};
const names: readonly [string, string, string] = [
  "Ferry: Low cost, Fast (Bargains)",
  "Bus: High cost, Slow (Express)",
  "Rail: High cost, Fast (Premium)",
];

beforeEach(() => installTheme(resolveTheme()));

function show(options?: Parameters<typeof setup>[1], props?: Partial<DataProps<"quadrant">>) {
  return setup(() => <DataTemplate {...fixture} {...props} />, options);
}

function opacity(element: Element) {
  let value = 1;
  for (let part: Element | null = element; part; part = part.parentElement)
    value *= Number(getComputedStyle(part).opacity || 1);
  return value;
}

const labelOpacity = (label: string) => opacity(screen.getByText(label));
const mark = (name: string) => screen.getByRole("img", { name });

function distance(dot: Element) {
  const item = dot.parentElement;
  if (!item) throw new Error("Missing point");
  return Number(getComputedStyle(item).getPropertyValue("--flight"));
}

it("holds the figure and its labels until at and hides them going back", async () => {
  const view = await show({ clicks: 4 }, { at: 2, title: "Rail is the fastest route." });
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  expect(labelOpacity("Ferry")).toBe(0);
  await view.next();
  await tick(1.5);
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  expect(labelOpacity("Ferry")).toBe(0);
  await view.next();
  await tick(1.5);
  expect(screen.getByRole("figure", { name: "Rail is the fastest route." })).toBeVisible();
  expect(labelOpacity("Ferry")).toBe(1);
  await view.previous();
  await tick(1.5);
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  expect(labelOpacity("Ferry")).toBe(0);
});

it("throws the points out of the crossing and withholds their names until they land", async () => {
  const view = await show();
  await view.next();
  const dots = names.slice(0, 2).map(mark);
  const frames = [dots.map(distance)];
  for (let i = 0; i < 30; i++) {
    await tick(0.04);
    frames.push(dots.map(distance));
    for (const dot of dots) if (distance(dot) > 0) expect(dot.nextElementSibling).not.toBeVisible();
  }
  expect(frames[0]).toEqual([1, 1]);
  expect(frames.at(-1)).toEqual([0, 0]);
  for (const i of dots.keys()) {
    const remaining = frames.map((frame) => frame[i] ?? Number.NaN);
    expect(remaining).toEqual(remaining.toSorted((a, b) => b - a));
    expect(remaining.some((value) => value > 0 && value < 1)).toBe(true);
  }
  expect(screen.getByText("Ferry")).toBeVisible();
  expect(screen.getByText("Bus")).toBeVisible();
  expect(["Low cost", "High cost", "Slow", "Fast"].map(labelOpacity)).toEqual([1, 1, 1, 1]);
  expect(["Bargains", "Express", "Local", "Premium"].map(labelOpacity)).toEqual([1, 1, 1, 1]);
  for (const corner of ["Bargains", "Express", "Local", "Premium"])
    expect(isInaccessible(screen.getByText(corner))).toBe(true);
  expect(screen.getAllByRole("img")).toEqual(names.slice(0, 2).map(mark));
  expect(screen.getAllByRole("img").map(opacity)).toEqual([1, 1]);
  expect(screen.getByText("Rail")).not.toBeVisible();
});

it("lands only the focus at a larger size, steps the other items back, and reverses both changes", async () => {
  const view = await show({ click: 1 });
  expect(screen.queryByRole("img", { current: true })).not.toBeInTheDocument();
  expect(screen.getByText("Rail")).not.toBeVisible();
  await view.next();
  const lead = screen.getByRole("img", { name: names[2], current: true });
  expect(distance(lead)).toBe(1);
  await tick(0.15);
  expect(distance(lead)).toBeGreaterThan(0);
  expect(distance(lead)).toBeLessThan(1);
  expect(screen.getByText("Rail")).not.toBeVisible();
  await tick(0.6);
  expect(distance(lead)).toBe(0);
  expect(getComputedStyle(lead).transform).toMatch(/scale\(1\.3(?:,\s*1\.3)?\)/);
  expect(lead).toHaveStyle({ backgroundColor: ink(theme().data.accent, 3) });
  expect(screen.getByText("Rail")).toHaveStyle({ fontWeight: theme().data["title-weight"] });
  expect(names.map(mark).map(opacity)).toEqual([0.45, 0.45, 1]);
  expect(["Ferry", "Bus", "Rail"].map(labelOpacity)).toEqual([0.72, 0.72, 1]);
  await view.previous();
  await tick(1);
  expect(screen.queryByRole("img", { current: true })).not.toBeInTheDocument();
  expect(screen.queryByRole("img", { name: names[2] })).not.toBeInTheDocument();
  expect(["Ferry", "Bus"].map(labelOpacity)).toEqual([1, 1]);
  expect(screen.getByText("Rail")).not.toBeVisible();
  expect(names.slice(0, 2).map(mark).map(opacity)).toEqual([1, 1]);
});

it("uses the theme's default accent and its step-back opacity", async () => {
  installTheme(resolveTheme({ data: { accent: "violet", "step-back": "0.25" } }));
  await show({ click: 2, instant: true });
  expect(mark(names[2])).toHaveStyle({ backgroundColor: ink("violet", 3) });
  expect(opacity(mark(names[1]))).toBe(0.25);
  expect(labelOpacity("Bus")).toBe(0.6);
});

it("uses an explicit accent on the focus dot and label in instant mode", async () => {
  installTheme(resolveTheme({ data: { accent: "amber" } }));
  await show({ click: 2, instant: true }, { accent: "violet" });
  const violet = ink("violet", 3);
  expect(mark(names[2])).toHaveStyle({ backgroundColor: violet });
  expect(screen.getByText("Rail")).toHaveStyle({ color: violet });
});

it("prints the build beat with full-strength axes and comparisons and no focus", async () => {
  await show({ click: 1, context: "print" });
  expect(["Low cost", "High cost", "Slow", "Fast", "Ferry", "Bus"].map(labelOpacity)).toEqual([
    1, 1, 1, 1, 1, 1,
  ]);
  expect(names.slice(0, 2).map(mark).map(opacity)).toEqual([1, 1]);
  expect(screen.getByText("Rail")).not.toBeVisible();
  expect(screen.queryByRole("img", { name: names[2] })).not.toBeInTheDocument();
  expect(screen.queryByRole("img", { current: true })).not.toBeInTheDocument();
});

it("shows the finished picture at the last click in print", async () => {
  await show({ click: 2, context: "print" });
  expect(screen.getByRole("figure", { name: "Quadrant chart, 3 items" })).toBeVisible();
  expect(screen.getByRole("img", { name: names[2], current: true })).toBeVisible();
  expect(names.map(mark).map(opacity)).toEqual([0.45, 0.45, 1]);
});

it("announces the midpoint as high on both axes, defaults to the first focus, and leaves unnamed corners empty", async () => {
  await show(
    { click: 2, instant: true },
    {
      items: [
        { label: "Midpoint", x: 0.5, y: 0.5 },
        { label: "Edge", x: 0, y: 0 },
      ],
      focus: undefined,
      quadrants: undefined,
    },
  );
  expect(
    screen.getByRole("img", { name: "Midpoint: High cost, Fast", current: true }),
  ).toBeVisible();
  expect(mark("Edge: Low cost, Slow")).toBeVisible();
  expect(isInaccessible(screen.getByText("Midpoint"))).toBe(true);
  for (const name of fixture.quadrants ?? [])
    expect(screen.queryByText(name)).not.toBeInTheDocument();
});

it("draws both items when their positions and labels match", async () => {
  const twin = { label: "Ferry", x: 0.2, y: 0.8 };
  await show({ click: 2, instant: true }, { items: [twin, twin], focus: 1 });
  expect(screen.getAllByRole("img", { name: names[0] }).map(opacity)).toEqual([0.45, 1]);
});

it("accepts eight items, both coordinate endpoints, and the longest axis, item, and quadrant labels", async () => {
  const x = { low: "a".repeat(14), high: "b".repeat(14) };
  const y = { low: "c".repeat(14), high: "d".repeat(14) };
  const items = Array.from({ length: 8 }, (_, index) => ({
    label: String(index).padEnd(14, "x"),
    x: index === 7 ? 1 : 0,
    y: index === 7 ? 1 : 0,
  }));
  const quadrants = ["p", "q", "r", "s"].map((name) => name.repeat(16));
  await show({ click: 2, instant: true }, { x, y, items, focus: 7, quadrants });
  const marks = items.map(({ label }, index) =>
    mark(
      index === 7
        ? `${label}: ${x.high}, ${y.high} (${quadrants[1]})`
        : `${label}: ${x.low}, ${y.low} (${quadrants[2]})`,
    ),
  );
  expect(screen.getAllByRole("img")).toEqual(marks);
  expect(marks.at(-1)).toHaveAttribute("aria-current", "true");
  expect([x.low, x.high, y.low, y.high, ...quadrants].map(labelOpacity)).toEqual(Array(8).fill(1));
});

const long = "x".repeat(15);
const longName = "x".repeat(17);
const item = { label: "Ferry", x: 0.2, y: 0.8 };
const other = { label: "Bus", x: 0.6, y: 0.3 };

it.each<[Record<string, unknown>, string]>([
  [{ x: undefined }, "x must be { low, high }, got undefined"],
  [{ x: "cost" }, 'x must be { low, high }, got "cost"'],
  [{ x: { ...fixture.x, low: " " } }, 'x.low must contain text, got " "'],
  [{ x: { ...fixture.x, low: long } }, `x.low must be at most 14 characters, got "${long}"`],
  [{ x: { ...fixture.x, high: long } }, `x.high must be at most 14 characters, got "${long}"`],
  [{ y: { ...fixture.y, low: long } }, `y.low must be at most 14 characters, got "${long}"`],
  [{ y: { ...fixture.y, high: long } }, `y.high must be at most 14 characters, got "${long}"`],
  [{ items: [item] }, "items must have 2 to 8 entries, got 1 entry"],
  [{ items: "not an array" }, 'items must have 2 to 8 entries, got "not an array"'],
  [{ items: Array(9).fill(item) }, "items must have 2 to 8 entries, got 9 entries"],
  [{ items: [item, null] }, "items[1] must be an item with a label, x and y, got null"],
  [{ items: [item, { ...other, label: " " }] }, 'items[1].label must contain text, got " "'],
  [
    { items: [item, { ...other, label: long }] },
    `items[1].label must be at most 14 characters, got "${long}"`,
  ],
  [{ items: [item, { ...other, x: -0.01 }] }, "items[1].x must be a number from 0 to 1, got -0.01"],
  [{ items: [item, { ...other, x: 1.01 }] }, "items[1].x must be a number from 0 to 1, got 1.01"],
  [
    { items: [item, { ...other, y: Number.NaN }] },
    "items[1].y must be a number from 0 to 1, got NaN",
  ],
  [{ items: [item, { ...other, y: 1.01 }] }, "items[1].y must be a number from 0 to 1, got 1.01"],
  [{ focus: -1 }, "focus must be an integer from 0 to 2, got -1"],
  [{ focus: 3 }, "focus must be an integer from 0 to 2, got 3"],
  [{ focus: 0.5 }, "focus must be an integer from 0 to 2, got 0.5"],
  [
    { quadrants: ["A", "B", "C"] },
    'quadrants must be four names: top left, top right, bottom left, bottom right, got ["A","B","C"]',
  ],
  [
    { quadrants: null },
    "quadrants must be four names: top left, top right, bottom left, bottom right, got null",
  ],
  [
    { quadrants: ["A", "B", "C", "D", "E"] },
    'quadrants must be four names: top left, top right, bottom left, bottom right, got ["A","B","C","D","E"]',
  ],
  [{ quadrants: ["A", "B", " ", "D"] }, 'quadrants[2] must contain text, got " "'],
  [
    { quadrants: ["A", "B", "C", longName] },
    `quadrants[3] must be at most 16 characters, got "${longName}"`,
  ],
])("names the invalid prop and value when %j is supplied", async (props, message) => {
  // MDX can pass values outside the TypeScript props.
  const { errors } = await setup(() => <DataTemplate {...fixture} {...props} />, { error: true });
  expect(errors).toEqual([new Error(`quadrant ${message}`)]);
});
