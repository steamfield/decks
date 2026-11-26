/** The line trend's authored inputs and reversible click states. */
import { duration } from "@react-decks/motion";
import { screen } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { shownLabels } from "./axis-labels";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const x = ["Jan", "Feb", "Mar"];
const harbourFerry = { label: "Harbour ferry", values: [10, 30, 50] };
const riverFerry = { label: "River ferry", values: [0, 40, 45] };
const series = [harbourFerry, riverFerry];
const source = "Monthly boardings. Illustrative figures";
const note = { x: 1, text: "Spring timetable starts" };
const maxLabels = Array.from({ length: 24 }, (_, i) => `Day ${String(i + 1).padStart(2, "0")}`);
const maxSeries = Array.from({ length: 4 }, (_, i) => ({
  label: `Ferry service ${i + 1}!`,
  values: maxLabels.map((_, j) => i + j),
}));
beforeEach(() => installTheme(resolveTheme()));

function show(props: Partial<DataProps<"line-trend">> = {}, options?: Parameters<typeof setup>[1]) {
  return setup(
    () => <DataTemplate template="line-trend" x={x} series={series} source={source} {...props} />,
    options,
  );
}

const rows = () => screen.queryAllByRole("listitem").map((item) => item.getAttribute("aria-label"));
const clear = () => tick(duration.base + duration.slow + duration.quick);

it("waits for at, reveals one series and end label per click, and steps back to the hidden pose", async () => {
  const view = await show({ at: 2 }, { clicks: 4 });
  expect(rows()).toEqual([]);
  expect(screen.getByText(harbourFerry.label)).not.toBeVisible();
  await view.next();
  await clear();
  expect(rows()).toEqual([]);
  await view.next();
  await clear();
  expect(rows()).toEqual(["Harbour ferry: 10 to 50"]);
  expect(screen.getByText("Harbour ferry")).toBeVisible();
  expect(screen.getByText("River ferry")).not.toBeVisible();
  await view.next();
  await clear();
  expect(rows()).toEqual(["Harbour ferry: 10 to 50", "River ferry: 0 to 45"]);
  expect(screen.getByText("River ferry")).toBeVisible();
  await view.previous();
  await clear();
  expect(rows()).toEqual(["Harbour ferry: 10 to 50"]);
  expect(screen.getByText("River ferry")).not.toBeVisible();
  await view.previous();
  await clear();
  expect(rows()).toEqual([]);
  expect(screen.getByText("Harbour ferry")).not.toBeVisible();
});

it("shows the axis on the first beat and holds the end label until the wipe finishes", async () => {
  const view = await show({ at: 1 });
  const panel = screen.getByRole("figure").firstElementChild;
  expect(panel).toHaveStyle({ clipPath: "inset(0% 100% 0% 0%)" });
  await view.next();
  await tick(duration.base + duration.slow / 2);
  expect(panel).toHaveStyle({ clipPath: "inset(0% 0% 0% 0%)" });
  expect(screen.getByText("Jan")).toBeVisible();
  expect(screen.getByText("Harbour ferry")).not.toBeVisible();
  await tick(duration.slow / 2 + duration.quick);
  expect(screen.getByText("Harbour ferry")).toBeVisible();
  expect(screen.getByText("River ferry")).not.toBeVisible();
});

it("uses the theme's focus hue and step-back opacity, and reverses the value and note", async () => {
  installTheme(resolveTheme({ data: { accent: "violet", fall: "#b91c1c", "step-back": "0.25" } }));
  const view = await show({ at: 1, focus: 1, note, prefix: "€", suffix: "k" });
  await view.next();
  await clear();
  await view.next();
  await clear();
  const harbour = screen.getByRole("listitem", { name: "Harbour ferry: €10k to €50k" });
  const river = screen.getByRole("listitem", { name: "River ferry: €0k to €45k" });
  expect(river).toHaveStyle({ color: theme().data.mark });
  expect(screen.getByText("€45k")).not.toBeVisible();
  expect(screen.getByText(note.text)).not.toBeVisible();
  await view.next();
  await clear();
  expect(screen.getByRole("listitem", { current: true })).toBe(river);
  expect(river).toHaveStyle({ color: ink("violet", 3) });
  expect(Number(getComputedStyle(river).opacity || 1)).toBe(1);
  expect(harbour).toHaveStyle({ opacity: "0.25" });
  expect(screen.getByText("Harbour ferry").parentElement).toHaveStyle({
    opacity: theme().data["text-step-back"],
  });
  expect(screen.getByText("€45k")).toBeVisible();
  expect(screen.getByText(note.text)).toBeVisible();
  await view.previous();
  await clear();
  expect(screen.queryByRole("listitem", { current: true })).toBeNull();
  expect(river).toHaveStyle({ color: theme().data.mark });
  expect(harbour).toHaveStyle({ opacity: "1" });
  expect(screen.getByText("Harbour ferry").parentElement).toHaveStyle({ opacity: "1" });
  expect(screen.getByText("€45k")).not.toBeVisible();
  expect(screen.getByText(note.text)).not.toBeVisible();
});

it("keeps the first label at its endpoint until another visible label needs room", async () => {
  const view = await show({
    at: 1,
    series: [
      { label: "Low ferry", values: [50, 10, 1] },
      { label: "Zero ferry", values: [20, 5, 0] },
    ],
  });
  const first = screen.getByText("Low ferry").parentElement;
  const second = screen.getByText("Zero ferry").parentElement;
  await view.next();
  await clear();
  expect(first).toHaveStyle({ top: "98%" });
  await view.next();
  await clear();
  expect(first).toHaveStyle({ top: "88%" });
  expect(second).toHaveStyle({ top: "100%" });
  await view.previous();
  await clear();
  expect(first).toHaveStyle({ top: "98%" });
});

it("draws a single series on arrival by default, then focuses it on the next click", async () => {
  const title = "The ferry carried more passengers in February.";
  const view = await show({
    title,
    x: ["January 2026", "February"],
    series: [{ label: "Only ferry", values: [0, 5] }],
  });
  await clear();
  expect(screen.getByRole("figure", { name: title })).toBeVisible();
  expect(screen.getByText(title)).toBeVisible();
  expect(screen.getByText("January 2026")).toBeVisible();
  expect(rows()).toEqual(["Only ferry: 0 to 5"]);
  expect(screen.getByText("Only ferry")).toBeVisible();
  expect(screen.queryByRole("listitem", { current: true })).toBeNull();
  await view.next();
  await clear();
  expect(screen.getByRole("listitem", { current: true })).toHaveAccessibleName(
    "Only ferry: 0 to 5",
  );
});

it("exposes a bulletless ordered list so browsers retain the series order", async () => {
  await show({}, { instant: true });
  expect(screen.getByRole("list").tagName).toBe("OL");
});

it("prints a note at the final point and formats both endpoints in the deck language", async () => {
  const lang = document.documentElement.lang;
  document.documentElement.lang = "de-DE";
  onTestFinished(() => {
    document.documentElement.lang = lang;
  });
  await show(
    {
      at: 1,
      series: [{ label: "Lines", values: [1000, 500, 1234.5] }],
      note: { ...note, x: 2 },
      prefix: "€",
    },
    { context: "print", click: 2 },
  );
  expect(screen.getByRole("listitem", { current: true })).toHaveAccessibleName(
    "Lines: €1.000 to €1.234,5",
  );
  expect(screen.getByText("€1.234,5")).toBeVisible();
  expect(screen.getByText(note.text)).toBeVisible();
  expect(screen.getByRole("figure")).toHaveTextContent(source);
});

it("accepts maximum lengths and prints the shared subset of twenty-four categories", async () => {
  const biggest = {
    x: maxLabels,
    series: maxSeries,
    focus: 3,
    note: { x: 22, text: "t".repeat(40) },
    source: "s".repeat(60),
    prefix: "p".repeat(8),
    suffix: "q".repeat(8),
  };
  await show(biggest, { click: 5, clicks: 5, instant: true });
  expect(screen.getAllByRole("listitem")).toHaveLength(4);
  expect(screen.getByRole("listitem", { current: true })).toHaveAccessibleName(
    "Ferry service 4!: pppppppp3qqqqqqqq to pppppppp26qqqqqqqq",
  );
  expect(screen.getByText(biggest.note.text)).toBeVisible();
  expect(screen.getByText(biggest.source)).toBeVisible();
  expect(screen.getAllByText(/^Day /).map((label) => label.textContent)).toEqual(
    shownLabels(maxLabels.length).map((index) => maxLabels[index]),
  );
});

it.each<[Partial<DataProps<"line-trend">>, string]>([
  [{ at: -1, x: [] }, "at must be a nonnegative integer, got -1"],
  [{ at: 0.5 }, "at must be a nonnegative integer, got 0.5"],
  [
    // @ts-expect-error Exercise the error the slide shows when plain MDX supplies an unknown hue.
    { accent: "magenta" },
    'accent must be one of cyan, amber, rose, emerald, violet, slate, got "magenta"',
  ],
  [{ source: " " }, 'source must contain text, got " "'],
  [{ source: "s".repeat(61) }, `source must be at most 60 characters, got "${"s".repeat(61)}"`],
  [{ x: ["Jan"] }, 'x must have 2 to 24 entries, got ["Jan"]'],
  [
    { x: [...maxLabels, "Next"] },
    `x must have 2 to 24 entries, got ${JSON.stringify([...maxLabels, "Next"])}`,
  ],
  [{ x: ["Jan", "", "Mar"] }, 'x[1] must contain text, got ""'],
  [
    { x: ["January", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"] },
    'x[0] must be at most 5 characters, got "January"',
  ],
  [{ series: [] }, "series must have 1 to 4 entries, got []"],
  [
    { series: [...maxSeries, harbourFerry] },
    `series must have 1 to 4 entries, got ${JSON.stringify([...maxSeries, harbourFerry])}`,
  ],
  [{ series: [{ label: "", values: [1, 2, 3] }] }, 'series[0].label must contain text, got ""'],
  [
    { series: [{ label: "S".repeat(17), values: [1, 2, 3] }] },
    `series[0].label must be at most 16 characters, got "${"S".repeat(17)}"`,
  ],
  [
    { series: [{ label: "Pier", values: [1, 2] }] },
    "series[0].values must have one value per x label (3), got [1,2]",
  ],
  [
    { series: [{ label: "Pier", values: [1, 2, 3, 4] }] },
    "series[0].values must have one value per x label (3), got [1,2,3,4]",
  ],
  [
    { series: [{ label: "Pier", values: [1, -1, 3] }] },
    "series[0].values[1] must be a finite number of at least 0, got -1",
  ],
  [
    { series: [{ label: "Pier", values: [1, Number.POSITIVE_INFINITY, 3] }] },
    "series[0].values[1] must be a finite number of at least 0, got Infinity",
  ],
  [
    { series: [{ label: "Pier", values: [1, Number.NaN, 3] }] },
    "series[0].values[1] must be a finite number of at least 0, got NaN",
  ],
  [
    { series: [{ label: "Pier", values: [0, 0, 0] }] },
    "series must include a value above 0, got 0",
  ],
  [{ focus: -1 }, "focus must be an integer from 0 to 1, got -1"],
  [{ focus: 2 }, "focus must be an integer from 0 to 1, got 2"],
  [{ focus: 0.5 }, "focus must be an integer from 0 to 1, got 0.5"],
  [{ note: { ...note, x: -1 } }, "note.x must be an integer from 0 to 2, got -1"],
  [{ note: { ...note, x: 3 } }, "note.x must be an integer from 0 to 2, got 3"],
  [{ note: { ...note, x: 0.5 } }, "note.x must be an integer from 0 to 2, got 0.5"],
  [{ note: { ...note, text: "" } }, 'note.text must contain text, got ""'],
  [
    { note: { ...note, text: "t".repeat(41) } },
    `note.text must be at most 40 characters, got "${"t".repeat(41)}"`,
  ],
  [{ prefix: "p".repeat(9) }, 'prefix must be at most 8 characters, got "ppppppppp"'],
  [{ suffix: "q".repeat(9) }, 'suffix must be at most 8 characters, got "qqqqqqqqq"'],
])("names the offending value when %j is invalid", async (props, message) => {
  const { errors } = await show(props, { error: true });
  expect(errors).toEqual([new Error(`line-trend ${message}`)]);
});

const missingCategory = [...x];
delete missingCategory[1];
const missingValue = [...harbourFerry.values];
delete missingValue[1];
const missingSeries = [...series];
delete missingSeries[1];

it.each<[string, Partial<DataProps<"line-trend">>, string]>([
  ["a category slot", { x: missingCategory }, "x[1] must contain text, got undefined"],
  [
    "a series slot",
    { series: missingSeries },
    "series[1] must be a series with a label and values, got undefined",
  ],
  [
    "a value slot",
    { series: [{ ...harbourFerry, values: missingValue }] },
    "series[0].values[1] must be a finite number of at least 0, got undefined",
  ],
  [
    "a value list",
    // @ts-expect-error Plain MDX can omit a required field.
    { series: [{ label: "Ferry" }] },
    "series[0].values must have one value per x label (3), got undefined",
  ],
])("rejects missing data in %s", async (_, props, message) => {
  const { errors } = await show(props, { error: true });
  expect(errors).toEqual([new Error(`line-trend ${message}`)]);
});
