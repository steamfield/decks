/** Exercises a native data table through the public template and the deck's click controls. */
import { duration, gsap } from "@react-decks/motion";
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { accessibleText, setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const fixture: DataProps<"data-table"> = {
  template: "data-table",
  source: "Ferry log. Illustrative figures",
  columns: ["Route", "Trips", "Revenue"],
  rows: [
    ["Harbour", "042", "€1.234,50"],
    ["River", "35", "€920,00"],
  ],
  highlight: { row: 1, column: 2 },
};
const wide = "W".repeat(14);
const columns = Array.from({ length: 6 }, () => wide);
const rows = Array.from({ length: 7 }, () => columns);
const settle = () => tick(1.5);

function opacity(element: Element): number {
  const own = Number(getComputedStyle(element).opacity || 1);
  return element.parentElement ? own * opacity(element.parentElement) : own;
}

beforeEach(() => installTheme(resolveTheme()));

function show(props?: Partial<DataProps<"data-table">>, options?: Parameters<typeof setup>[1]) {
  return setup(() => <DataTemplate {...fixture} {...props} />, options);
}

it("uses native column and row headings and keeps the author's values in order", async () => {
  const title = "The harbour route brought in more revenue.";
  await show({ title }, { instant: true });
  const table = within(screen.getByRole("figure", { name: title })).getByRole("table");
  const headings = within(table).getAllByRole("columnheader");
  expect(headings.map((heading) => heading.textContent)).toEqual(fixture.columns);
  for (const heading of headings) expect(heading).toHaveAttribute("scope", "col");
  const rowHeadings = within(table).getAllByRole("rowheader");
  expect(rowHeadings.map((heading) => heading.textContent)).toEqual(["Harbour", "River"]);
  for (const heading of rowHeadings) expect(heading).toHaveAttribute("scope", "row");
  expect(within(table).getAllByRole("cell").map(accessibleText)).toEqual([
    "042",
    "€1.234,50",
    "35",
    "€920,00",
  ]);
  expect(screen.getByText(fixture.source)).toBeVisible();
});

it("hides the table before at, builds it on at, and hides it again stepping back", async () => {
  const view = await show({ at: 2 });
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(screen.getByText("042")).not.toBeVisible();
  await view.next();
  await settle();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  await view.next();
  await settle();
  const figure = screen.getByRole("figure", { name: "Data table, 2 rows, 3 columns" });
  expect(within(figure).getByRole("table")).toBeVisible();
  expect(within(figure).getByRole("cell", { name: "042" })).toBeVisible();
  await view.previous();
  await settle();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(screen.getByText("042")).not.toBeVisible();
});

it("rules in seven rows in order with overlapping rises at full strength", async () => {
  await show({ columns, rows });
  const tableRows = screen.getAllByRole("row", { hidden: true });
  const positions = () =>
    tableRows.map((row) => {
      const text = row.firstElementChild?.firstElementChild;
      if (!text) throw new Error("Missing first cell");
      return Number(gsap.getProperty(text, "yPercent"));
    });
  const start = positions();
  expect(start.every((value) => value > 0)).toBe(true);
  await tick(duration.quick / 2);
  expect(positions()[0]).toBeLessThan(start[0] ?? 0);
  expect(positions().slice(1)).toEqual(start.slice(1));
  await tick(duration.base);
  const middle = positions();
  expect(middle).toEqual(middle.toSorted((a, b) => a - b));
  expect(middle[1]).toBeGreaterThan(0);
  expect(middle[2]).toBeLessThan(start[2] ?? 0);
  for (const row of tableRows) expect(Number(getComputedStyle(row).opacity || 1)).toBe(1);
  await tick(1);
  expect(positions()).toEqual(tableRows.map(() => 0));
  expect(tableRows.map(opacity)).toEqual(tableRows.map(() => 1));
});

it("accents one cell, keeps its row strong, and restores the built table on reverse", async () => {
  const view = await show({ accent: "violet" });
  await settle();
  const table = screen.getByRole("table");
  const focus = within(table).getByRole("cell", { name: "€920,00" });
  const competing = ["Harbour", "042", "€1.234,50"].map((text) => within(table).getByText(text));
  const forward = [
    ...within(table).getAllByRole("columnheader"),
    ...["River", "35", "€920,00"].map((text) => within(table).getByText(text)),
  ];
  const value = within(table).getByText("€920,00");
  const label = within(table).getByText("River");
  const otherLabel = within(table).getByText("Harbour");
  const otherLabelColor = getComputedStyle(otherLabel).color;
  expect(within(table).queryByRole("cell", { current: true })).toBeNull();
  expect(competing.map(opacity)).toEqual([1, 1, 1]);
  await view.next();
  await settle();
  expect(within(table).getByRole("cell", { current: true })).toBe(focus);
  expect(value).toHaveStyle({ color: ink("violet", 3), fontWeight: theme().data["value-weight"] });
  expect(forward.map(opacity)).toEqual([1, 1, 1, 1, 1, 1]);
  expect(label).toHaveStyle({ color: theme().data.value });
  expect(getComputedStyle(otherLabel).color).toBe(otherLabelColor);
  expect(competing.map(opacity)).toEqual(
    Array(competing.length).fill(Number(theme().data["text-step-back"])),
  );
  await view.previous();
  await settle();
  expect(within(table).queryByRole("cell", { current: true })).toBeNull();
  expect(value).toHaveStyle({
    color: theme().data.value,
    fontWeight: theme().data["value-weight"],
  });
  expect(label).toHaveStyle({ color: theme().data.label });
  expect(getComputedStyle(otherLabel).color).toBe(otherLabelColor);
  expect(competing.map(opacity)).toEqual([1, 1, 1]);
});

it("accents the entire current row and dims other rows with the text step-back token", async () => {
  installTheme(resolveTheme({ data: { accent: "violet", "text-step-back": "0.7" } }));
  const view = await show({ highlight: { row: 0 } });
  await settle();
  const otherLabel = screen.getByText("River");
  const otherLabelColor = getComputedStyle(otherLabel).color;
  await view.next();
  await settle();
  const current = screen.getByRole("row", { name: "Harbour 042 €1.234,50", current: true });
  const other = screen.getByText("35");
  const header = screen.getByRole("columnheader", { name: "Trips" });
  expect([current, other, header].map(opacity)).toEqual([1, 0.7, 1]);
  for (const text of ["Harbour", "042", "€1.234,50"])
    expect(within(current).getByText(text)).toHaveStyle({ color: ink("violet", 3) });
  expect(getComputedStyle(otherLabel).color).toBe(otherLabelColor);
  await view.previous();
  await settle();
  expect(screen.queryByRole("row", { current: true })).toBeNull();
  expect(opacity(other)).toBe(1);
});

it.each<["slide" | "print"]>([["slide"], ["print"]])(
  "seeks the finished table on mount in %s",
  async (context) => {
    await show({ at: 1 }, { click: 2, context });
    expect(screen.getAllByRole("row").map(opacity)).toEqual([1, 1, 1]);
    const cell = screen.getByRole("cell", { name: "€920,00", current: true });
    expect(cell).toBeVisible();
    expect(within(cell).getByText("€920,00")).toHaveStyle({ color: ink(theme().data.accent, 3) });
    expect(opacity(screen.getByText("042"))).toBe(Number(theme().data["text-step-back"]));
  },
);

it("accepts two columns and two rows at the minimum", async () => {
  await show(
    {
      columns: ["A", "B"],
      rows: [
        ["C", "D"],
        ["E", "F"],
      ],
      highlight: { row: 0, column: 1 },
    },
    { click: 1, instant: true },
  );
  expect(screen.getAllByRole("columnheader")).toHaveLength(2);
  expect(screen.getAllByRole("rowheader")).toHaveLength(2);
  expect(screen.getAllByRole("cell")).toHaveLength(2);
  expect(screen.getByRole("cell", { name: "D", current: true })).toBeVisible();
});

it("accepts six headings and seven rows of 14-character cells with the last cell current", async () => {
  await show({ columns, rows, highlight: { row: 6, column: 5 } }, { click: 1, instant: true });
  expect(screen.getAllByRole("columnheader", { name: wide })).toHaveLength(6);
  expect(screen.getAllByRole("rowheader", { name: wide })).toHaveLength(7);
  expect(screen.getAllByRole("cell", { name: wide })).toHaveLength(35);
  expect(screen.getAllByRole("cell").at(-1)).toBe(screen.getByRole("cell", { current: true }));
});

const long = `${wide}W`;
const validRow = ["A", "0", "0"];
const missingRow = [...fixture.rows];
delete missingRow[1];
const columnRule =
  "highlight.column must be an integer from 1 to 2; leave it out to highlight the row";
it.each<[string, Partial<DataProps<"data-table">>, string]>([
  ["one column", { columns: ["A"] }, "columns must have 2 to 6 entries, got 1 entry"],
  [
    "seven columns",
    { columns: [...columns, wide] },
    "columns must have 2 to 6 entries, got 7 entries",
  ],
  ["a blank heading", { columns: ["A", " "] }, 'columns[1] must contain text, got " "'],
  [
    "a long heading",
    { columns: ["A", long] },
    `columns[1] must be at most 14 characters, got "${long}"`,
  ],
  ["one row", { rows: [columns] }, "rows must have 2 to 7 entries, got 1 entry"],
  ["eight rows", { rows: [...rows, columns] }, "rows must have 2 to 7 entries, got 8 entries"],
  [
    "a missing row",
    { rows: missingRow },
    "rows[1] must have one cell per column (3), got undefined",
  ],
  [
    "a short row",
    { rows: [validRow, ["B", "1"]] },
    'rows[1] must have one cell per column (3), got ["B","1"]',
  ],
  [
    "a long row",
    { rows: [validRow, ["B", "1", "2", "3"]] },
    'rows[1] must have one cell per column (3), got ["B","1","2","3"]',
  ],
  [
    "a blank cell",
    {
      rows: [
        ["A", "0", ""],
        ["B", "1", "2"],
      ],
    },
    'rows[0][2] must contain text, got ""',
  ],
  [
    "a long cell",
    { rows: [validRow, ["B", "1", long]] },
    `rows[1][2] must be at most 14 characters, got "${long}"`,
  ],
  [
    "a negative row index",
    { highlight: { row: -1 } },
    "highlight.row must be an integer from 0 to 1, got -1",
  ],
  [
    "a row index past the end",
    { highlight: { row: 2 } },
    "highlight.row must be an integer from 0 to 1, got 2",
  ],
  [
    "a missing highlight",
    { highlight: undefined },
    "highlight.row must be an integer from 0 to 1, got undefined",
  ],
  ["the row label column", { highlight: { row: 0, column: 0 } }, `${columnRule}, got 0`],
  ["a negative column index", { highlight: { row: 1, column: -1 } }, `${columnRule}, got -1`],
  ["a column index past the end", { highlight: { row: 1, column: 3 } }, `${columnRule}, got 3`],
  ["a fractional column index", { highlight: { row: 1, column: 0.5 } }, `${columnRule}, got 0.5`],
])("names the offending value for %s", async (_, props, message) => {
  await show(props, { error: true });
  expect(
    screen.getByText(`Slide s1 (1.mdx) failed to render: data-table ${message}`),
  ).toBeVisible();
});
