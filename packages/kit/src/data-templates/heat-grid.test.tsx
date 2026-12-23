/** Exercises the heat grid's table, click sequence, and input limits through DataTemplate. */
import { duration } from "@react-decks/motion";
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

type Props = DataProps<"heat-grid">;
const columns = ["Mon", "Tue"];
const harbour = { label: "Harbour", values: [0, 30] };
const river = { label: "River", values: [10, 20] };
const rows = [harbour, river];
const focus = { row: 1, column: 1 };
const source = "Ferry trips. Illustrative figures";
const maxColumns = Array.from({ length: 8 }, (_, i) => `Col00${i + 1}`);
const maxRows = Array.from({ length: 7 }, (_, row) => ({
  label: `Stop number${row + 1}`,
  values: maxColumns.map((_, column) => 100 + row * 8 + column),
}));

beforeEach(() => installTheme(resolveTheme()));

function show(props: Partial<Props> = {}, options?: Parameters<typeof setup>[1]) {
  return setup(
    () => (
      <DataTemplate
        template="heat-grid"
        columns={columns}
        rows={rows}
        focus={focus}
        source={source}
        {...props}
      />
    ),
    options,
  );
}

const clear = () => tick(4 * duration.slow);
const opacity = (part: Element) => Number(getComputedStyle(part).opacity || 1);
const current = () => screen.queryByRole("img", { current: true });
const headings = () => [
  ...screen.getAllByRole("columnheader"),
  ...screen.getAllByRole("rowheader"),
];

function cell(row: string, column: string) {
  const grid = within(screen.getByRole("table"));
  const columnHeader = grid.getByRole("columnheader", { name: column });
  const index = grid.getAllByRole("columnheader").indexOf(columnHeader);
  const tableRow = grid.getByRole("rowheader", { name: row }).closest("tr");
  const match = tableRow && within(tableRow).getAllByRole("cell")[index];
  if (!match) throw new Error(`Missing heat grid cell for ${row}, ${column}`);
  return within(match);
}

const mark = (row: string, column: string) => cell(row, column).getByRole("img");

it("hides the grid before at, reveals it on at and hides it again stepping back", async () => {
  const view = await show({ at: 2 });
  const firstValue = screen.getByText("0");
  expect(screen.queryByRole("figure")).toBeNull();
  expect(firstValue).not.toBeVisible();
  await view.next();
  await clear();
  expect(screen.queryByRole("figure")).toBeNull();
  expect(firstValue).not.toBeVisible();
  await view.next();
  await clear();
  expect(screen.getByRole("figure", { name: "Heat grid, 2 rows by 2 columns" })).toBeVisible();
  expect(screen.getByText(source)).toBeVisible();
  expect(firstValue).toBeVisible();
  await view.previous();
  await clear();
  expect(screen.queryByRole("figure")).toBeNull();
  expect(firstValue).not.toBeVisible();
});

it("renders scoped table headings, formatted values and an accessible mark in each cell", async () => {
  const lang = document.documentElement.lang;
  document.documentElement.lang = "de-DE";
  onTestFinished(() => {
    document.documentElement.lang = lang;
  });
  const title = "Harbour trips peaked on Tuesday.";
  await show(
    {
      title,
      rows: [{ ...harbour, values: [0, 1234.5] }, river],
      prefix: "€",
      suffix: "k",
    },
    { instant: true },
  );
  const table = within(screen.getByRole("figure", { name: title })).getByRole("table");
  const grid = within(table);
  expect(grid.getAllByRole("columnheader").map((heading) => heading.textContent)).toEqual(columns);
  expect(grid.getAllByRole("rowheader").map((heading) => heading.textContent)).toEqual([
    "Harbour",
    "River",
  ]);
  for (const heading of grid.getAllByRole("columnheader"))
    expect(heading).toHaveAttribute("scope", "col");
  for (const heading of grid.getAllByRole("rowheader"))
    expect(heading).toHaveAttribute("scope", "row");
  expect(grid.getAllByRole("img")).toHaveLength(4);
  const tuesday = cell("Harbour", "Tue");
  expect(tuesday.getByRole("img", { name: "€1.234,5k" })).toBeVisible();
  const value = tuesday.getByText("€1.234,5k");
  expect(value).toBeVisible();
  expect(value).toHaveAttribute("aria-hidden", "true");
});

it("reveals the headings during the frame entrance and fills the cells left to right and row by row", async () => {
  const view = await show({ at: 1 });
  await view.next();
  const fills = screen.getAllByRole("img");
  const values = rows.flatMap((row) => row.values.map((value) => screen.getByText(String(value))));
  const labels = headings();
  const panel = screen.getByRole("table").parentElement;
  if (!panel) throw new Error("Heat grid has no frame panel");
  const read = () => ({
    panel: opacity(panel),
    headings: labels.map(opacity),
    fills: fills.map(opacity),
    values: values.map(opacity),
  });
  const interval = duration.quick / 10;
  const frames = [read()];
  for (let time = 0; time < 2 * duration.slow; time += interval) {
    await tick(interval);
    frames.push(read());
  }
  expect(frames.map((frame) => frame.values)).toEqual(frames.map((frame) => frame.fills));
  expect(frames[0]?.panel).not.toBe(frames.at(-1)?.panel);
  expect(frames.find((frame) => frame.headings.some((alpha) => alpha > 0))?.panel).toBeLessThan(
    frames.at(-1)?.panel ?? 0,
  );
  expect(frames.find((frame) => frame.fills.some((alpha) => alpha > 0))?.headings).toEqual([
    1, 1, 1, 1,
  ]);
  let previousStart = 0;
  for (const [index] of fills.entries()) {
    const fade = frames.map((frame) => frame.fills[index] ?? Number.NaN);
    expect(fade[0]).toBe(0);
    expect(fade.at(-1)).toBe(1);
    expect(fade).toEqual(fade.toSorted((a, b) => a - b));
    expect(fade.some((alpha) => alpha > 0 && alpha < 1)).toBe(true);
    const start = fade.findIndex((alpha) => alpha > 0);
    expect(start).toBeGreaterThan(previousStart);
    previousStart = start;
  }
});

it("keeps the focus and its headings forward, dims the rest and reverses the focus beat", async () => {
  const view = await show({ at: 1 });
  await view.next();
  await clear();
  const focusMark = mark("River", "Tue");
  const focusTint = getComputedStyle(focusMark).backgroundColor;
  const others = screen.getAllByRole("img").filter((fill) => fill !== focusMark);
  const focusValue = cell("River", "Tue").getByText("20");
  const otherValues = ["0", "10", "30"].map((value) => screen.getByText(value));
  const { data } = theme();
  const dim = Number(data["text-step-back"]);
  expect(current()).toBeNull();
  await view.next();
  await clear();
  expect(current()).toBe(focusMark);
  expect(opacity(focusMark)).toBe(1);
  expect(getComputedStyle(focusMark).backgroundColor).toBe(focusTint);
  expect(opacity(focusValue)).toBe(1);
  expect(getComputedStyle(focusValue).fontWeight).toBe(data["title-weight"]);
  expect(others.map(opacity)).toEqual(Array(3).fill(Number(data["step-back"])));
  expect(otherValues.map(opacity)).toEqual(Array(3).fill(dim));
  expect(headings().map(opacity)).toEqual([dim, 1, dim, 1]);
  await view.previous();
  await clear();
  expect(current()).toBeNull();
  expect([...others, focusMark, ...otherValues, focusValue, ...headings()].map(opacity)).toEqual(
    Array(12).fill(1),
  );
  expect(getComputedStyle(focusValue).fontWeight).toBe(data["value-weight"]);
});

it("keeps the heavier value weight when the title weight is lighter", async () => {
  installTheme(resolveTheme({ data: { "title-weight": "500", "value-weight": "750" } }));
  await show({}, { click: 1, instant: true });
  expect(getComputedStyle(cell("River", "Tue").getByText("20")).fontWeight).toBe("750");
});

it("takes the default accent and the focus step-back from the installed theme", async () => {
  installTheme(resolveTheme({ data: { accent: "violet", "step-back": "0.25" } }));
  await show(
    {
      rows: [
        { ...harbour, values: [100, 200] },
        { ...river, values: [125, 150] },
      ],
    },
    { click: 1, instant: true },
  );
  const focusMark = mark("River", "Tue");
  expect(current()).toBe(focusMark);
  const expected = document.createElement("span");
  document.body.append(expected);
  onTestFinished(() => expected.remove());
  const tints = [
    { row: "Harbour", column: "Mon", tint: 6 },
    { row: "River", column: "Mon", tint: 18.25 },
    { row: "River", column: "Tue", tint: 30.5 },
    { row: "Harbour", column: "Tue", tint: 55 },
  ];
  for (const { row, column, tint } of tints) {
    expected.style.backgroundColor = `color(from ${ink("violet", 3)} srgb r g b / ${tint}%)`;
    expect(getComputedStyle(mark(row, column)).backgroundColor).toBe(
      getComputedStyle(expected).backgroundColor,
    );
  }
  expect(opacity(mark("Harbour", "Tue"))).toBe(0.25);
});

it("prints the focus pose with every value already visible", async () => {
  await show({ at: 1 }, { click: 2, context: "print" });
  expect(current()).toBe(cell("River", "Tue").getByRole("img", { name: "20" }));
  for (const value of ["0", "10", "20", "30"]) expect(screen.getByText(value)).toBeVisible();
  expect(opacity(mark("Harbour", "Mon"))).toBe(Number(theme().data["step-back"]));
});

it("accepts eight six-character headings and seven twelve-character rows", async () => {
  await show(
    { columns: maxColumns, rows: maxRows, focus: { row: 6, column: 7 } },
    { click: 1, instant: true },
  );
  expect(screen.getAllByRole("columnheader")).toHaveLength(8);
  expect(screen.getAllByRole("rowheader")).toHaveLength(7);
  expect(screen.getAllByRole("img")).toHaveLength(56);
  expect(current()).toBe(cell("Stop number7", "Col008").getByRole("img", { name: "155" }));
});

const missingHeading = [...columns];
Reflect.deleteProperty(missingHeading, "1");
const missingRow = [...rows];
Reflect.deleteProperty(missingRow, "1");
const missingValues = [...harbour.values];
Reflect.deleteProperty(missingValues, "1");

it.each<[Partial<Props> | { focus: number }, string]>([
  [{ columns: ["Mon"] }, "columns must have 2 to 8 entries, got 1 entry"],
  [{ columns: [...maxColumns, "Next"] }, "columns must have 2 to 8 entries, got 9 entries"],
  [{ columns: ["Mon", " "] }, 'columns[1] must contain text, got " "'],
  [{ columns: ["Mon", "Tuesday"] }, 'columns[1] must be at most 6 characters, got "Tuesday"'],
  [{ columns: missingHeading }, "columns[1] must contain text, got undefined"],
  [{ rows: rows.slice(0, 1) }, "rows must have 2 to 7 entries, got 1 entry"],
  [{ rows: [...maxRows, harbour] }, "rows must have 2 to 7 entries, got 8 entries"],
  [{ rows: missingRow }, "rows[1] must be a row with a label and values, got undefined"],
  [{ rows: [{ ...harbour, label: "" }, river] }, 'rows[0].label must contain text, got ""'],
  [
    { rows: [{ ...harbour, label: "Long row name" }, river] },
    'rows[0].label must be at most 12 characters, got "Long row name"',
  ],
  [
    { rows: [{ ...harbour, values: [0] }, river] },
    "rows[0].values must have one value per column (2), got [0]",
  ],
  [
    { rows: [{ ...harbour, values: [0, 10, 20] }, river] },
    "rows[0].values must have one value per column (2), got [0,10,20]",
  ],
  [
    { rows: [{ ...harbour, values: missingValues }, river] },
    "rows[0].values[1] must be a finite number of at least 0, got undefined",
  ],
  [
    { rows: [harbour, { ...river, values: [-1, 20] }] },
    "rows[1].values[0] must be a finite number of at least 0, got -1",
  ],
  [
    { rows: [harbour, { ...river, values: [10, Infinity] }] },
    "rows[1].values[1] must be a finite number of at least 0, got Infinity",
  ],
  [{ focus: 4 }, "focus must be a cell { row, column }, got 4"],
  [{ focus: { row: -1, column: -1 } }, "focus.row must be an integer from 0 to 1, got -1"],
  [{ focus: { row: 2, column: 0 } }, "focus.row must be an integer from 0 to 1, got 2"],
  [{ focus: { row: 0, column: -1 } }, "focus.column must be an integer from 0 to 1, got -1"],
  [{ focus: { row: 0, column: 2 } }, "focus.column must be an integer from 0 to 1, got 2"],
  [{ focus: { row: 0, column: 0.5 } }, "focus.column must be an integer from 0 to 1, got 0.5"],
])("names the offending prop for invalid input %j", async (props, message) => {
  const input: Partial<Props> = {};
  // MDX authors can pass values outside the component's TypeScript props.
  Object.assign(input, props);
  const { errors } = await show(input, { error: true });
  expect(errors).toEqual([new Error(`heat-grid ${message}`)]);
});
