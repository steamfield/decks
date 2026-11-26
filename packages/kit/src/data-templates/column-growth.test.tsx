/** Column growth through the public template, with real deck clicks and a controlled clock. */
import { duration } from "@react-decks/motion";
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const data = [
  { label: "2023", value: 20 },
  { label: "2024", value: 35 },
  { label: "2025", value: 50 },
] as const;
const source = "Harbor ferry trips. Illustrative figures";
const title = "Ferry trips more than doubled in two years.";
const summary = "+150%";

beforeEach(() => {
  installTheme(resolveTheme());
  const previous = document.documentElement.lang;
  document.documentElement.lang = "en-US";
  onTestFinished(() => {
    document.documentElement.lang = previous;
  });
});

function show(props?: Partial<DataProps<"column-growth">>, options?: Parameters<typeof setup>[1]) {
  return setup(
    () => (
      <DataTemplate
        template="column-growth"
        columns={data}
        source={source}
        title={title}
        {...props}
      />
    ),
    options,
  );
}

const items = () => screen.getAllByRole("listitem", { hidden: true });
const values = () => items().map((item) => within(item).getByText(/./));
const heights = () => items().map((item) => Number.parseFloat(getComputedStyle(item).height));
const current = () => screen.queryAllByRole("listitem", { current: true });

it("hides the chart before at, builds it on at and hides it again stepping back", async () => {
  const view = await show({ at: 2 }, { clicks: 4 });
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  expect(heights()).toEqual([0, 0, 0]);
  for (const value of values()) expect(value).not.toBeVisible();
  await view.next();
  await tick(1.5);
  expect(heights()).toEqual([0, 0, 0]);
  await view.next();
  await tick(1.5);
  expect(heights()).toEqual([40, 70, 100]);
  expect(values().map((value) => value.textContent)).toEqual(["20", "35", "50"]);
  for (const value of values()) expect(value).toBeVisible();
  expect(screen.getByRole("figure", { name: title })).toHaveTextContent(title);
  expect(screen.getByText(source)).toBeVisible();
  expect(screen.queryByText("30", { exact: true })).not.toBeInTheDocument();
  await view.previous();
  await tick(1.5);
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  expect(heights()).toEqual([0, 0, 0]);
  for (const value of values()) expect(value).not.toBeVisible();
});

it("grows and counts from left to right after the frame while columns overlap", async () => {
  const columns = Array.from({ length: 8 }, (_, index) => ({ label: `202${index}`, value: 50 }));
  await show({ columns });
  await tick(duration.base);
  expect(heights()).toEqual(columns.map(() => 0));
  await tick(duration.quick / 4);
  const [first, ...waiting] = heights();
  expect(first).toBeGreaterThan(0);
  expect(first).toBeLessThan(100);
  expect(waiting).toEqual(columns.slice(1).map(() => 0));
  const firstCount = Number(values()[0]?.textContent);
  expect(firstCount).toBeGreaterThan(0);
  expect(firstCount).toBeLessThan(50);
  await tick(duration.base);
  const growing = heights();
  expect(growing[0]).toBeLessThan(100);
  expect(growing.at(-1)).toBeGreaterThan(0);
  for (const [index, height] of growing.slice(1).entries()) {
    expect(height).toBeLessThan(growing[index] ?? 0);
  }
});

it("grows each column and counts to its value without overshooting", async () => {
  await show({
    columns: data.map((column) => ({
      ...column,
      value: column.value * 100,
    })),
  });
  const seen = data.map(() => ({ heights: [0], values: [0] }));
  for (let step = 0; step < 26; step++) {
    await tick(0.05);
    const pose = heights();
    const counts = values();
    seen.forEach((column, index) => {
      column.heights.push(pose[index] ?? Number.NaN);
      column.values.push(Number(counts[index]?.textContent?.replaceAll(",", "")));
    });
  }
  expect(seen.map((column) => column.heights.at(-1))).toEqual([40, 70, 100]);
  expect(seen.map((column) => column.values.at(-1))).toEqual([2000, 3500, 5000]);
  for (const column of seen) {
    expect(column.heights).toEqual(column.heights.toSorted((a, b) => a - b));
    expect(column.values).toEqual(column.values.toSorted((a, b) => a - b));
  }
});

it("accents the last column and value, dims the others and reveals the change, then reverses", async () => {
  const view = await show({ at: 1, accent: "violet" });
  await view.next();
  await tick(1.5);
  const last = screen.getByRole("listitem", { name: "2025: 50" });
  const lastMark = last.firstElementChild;
  const lastValue = within(last).getByText("50");
  const opacity = (element: Element | null) =>
    Number((element && getComputedStyle(element).opacity) || 1);
  const marks = () => items().map((item) => opacity(item.firstElementChild));
  const periods = () => data.map(({ label }) => opacity(screen.getByText(label, { exact: true })));
  const text = () => values().map(opacity);
  const full = [1, 1, 1];
  expect(lastMark).toHaveStyle({ backgroundColor: theme().data.mark });
  expect(lastValue).toHaveStyle({ color: theme().data.value });
  expect([marks(), text(), periods()]).toEqual([full, full, full]);
  expect(screen.getByText(summary)).not.toBeVisible();
  expect(current()).toEqual([]);
  await view.next();
  await tick(1.5);
  expect(lastMark).toHaveStyle({ backgroundColor: ink("violet", 3) });
  expect(lastValue).toHaveStyle({ color: ink("violet", 3) });
  expect(items().map(opacity)).toEqual(full);
  expect(marks()).toEqual([0.4, 0.4, 1]);
  expect(text()).toEqual([0.6, 0.6, 1]);
  expect(periods()).toEqual([0.6, 0.6, 1]);
  expect(screen.getByText(summary)).toBeVisible();
  expect(screen.getByText("2023 to 2025")).toBeVisible();
  expect(current()).toEqual([last]);
  await view.previous();
  await tick(1.5);
  expect(lastMark).toHaveStyle({ backgroundColor: theme().data.mark });
  expect(lastValue).toHaveStyle({ color: theme().data.value });
  expect([marks(), text(), periods()]).toEqual([full, full, full]);
  expect(screen.getByText(summary)).not.toBeVisible();
  expect(current()).toEqual([]);
});

it("uses the deck's accent, step-back and fall colors on the focus beat", async () => {
  const fall = "#b91c1c";
  installTheme(resolveTheme({ data: { accent: "violet", fall, "step-back": "0.25" } }));
  const columns = [
    { label: "Early", value: 90 },
    { label: "Late", value: 40 },
  ];
  await show({ columns }, { click: 1, instant: true });
  const earlier = screen.getByRole("listitem", { name: "Early: 90" });
  const last = screen.getByRole("listitem", { name: "Late: 40", current: true });
  expect(earlier.firstElementChild).toHaveStyle({ opacity: 0.25 });
  expect(last.firstElementChild).toHaveStyle({ backgroundColor: ink("violet", 3) });
  expect(screen.getByText("-56%")).toHaveStyle({ color: fall });
});

it.each([
  [40, "-56%"],
  [90, "0%"],
] as const)(
  "prints the first-to-last change with the right sign when the last value is %s",
  async (last, change) => {
    await show(
      {
        columns: [
          { label: "2023", value: 90 },
          { label: "2025", value: last },
        ],
      },
      { click: 1, instant: true },
    );
    expect(screen.getByText(change)).toBeVisible();
    expect(screen.getByRole("listitem", { name: `2025: ${last}`, current: true })).toBeVisible();
    expect(values().map((value) => value.textContent)).toEqual(["90", String(last)]);
  },
);

it("uses the deck locale and affixes for accessible values and the locale for the change", async () => {
  document.documentElement.lang = "de-DE";
  await show(
    {
      columns: [
        { label: "A", value: 25 },
        { label: "B", value: 1234.5 },
      ],
      prefix: "€",
      suffix: "k",
    },
    { click: 1, instant: true },
  );
  expect(items()).toEqual([
    screen.getByRole("listitem", { name: "A: €25k" }),
    screen.getByRole("listitem", { name: "B: €1.234,5k", current: true }),
  ]);
  expect(values().map((value) => value.textContent)).toEqual(["€25k", "€1.234,5k"]);
  expect(screen.getByText("+4.838%")).toBeVisible();
  expect(screen.getByText("A to B")).toBeVisible();
});

it("shows the finished chart in print without advancing the clock", async () => {
  await show({ at: 1 }, { click: 2, context: "print" });
  expect(heights()).toEqual([40, 70, 100]);
  expect(values().map((value) => value.textContent)).toEqual(["20", "35", "50"]);
  for (const value of values()) expect(value).toBeVisible();
  expect(screen.getByRole("listitem", { name: "2025: 50", current: true })).toBeVisible();
  expect(screen.getByText(summary)).toBeVisible();
});

const tooMany = Array.from({ length: 9 }, () => ({ label: "2024", value: 1 }));
const eight = Array.from({ length: 8 }, (_, index) => ({
  label: `FY20${index}`,
  value: index + 1,
}));
const tooLongSource = "s".repeat(61);
const tooLongAffix = "x".repeat(9);

it.each([
  [{ at: -1, columns: [], source: "" }, "column-growth at must be a nonnegative integer, got -1"],
  [{ at: 0.5 }, "column-growth at must be a nonnegative integer, got 0.5"],
  [{ source: " ", columns: [] }, 'column-growth source must contain text, got " "'],
  [
    { source: tooLongSource },
    `column-growth source must be at most 60 characters, got "${tooLongSource}"`,
  ],
  [
    { columns: [{ label: "Only", value: 1 }] },
    'column-growth columns must have 2 to 8 entries, got [{"label":"Only","value":1}]',
  ],
  [
    { columns: tooMany },
    `column-growth columns must have 2 to 8 entries, got ${JSON.stringify(tooMany)}`,
  ],
  [
    { columns: [data[0], { label: " ", value: 0 }] },
    'column-growth columns[1].label must contain text, got " "',
  ],
  [
    { columns: [{ label: "FY2020", value: 1 }, ...eight.slice(1)] },
    'column-growth columns[0].label must be at most 5 characters, got "FY2020"',
  ],
  [
    { columns: [{ label: "1234567890123", value: 1 }, ...data.slice(1)] },
    'column-growth columns[0].label must be at most 12 characters, got "1234567890123"',
  ],
  [
    { columns: [{ label: "A", value: 0 }, data[1]] },
    "column-growth columns[0].value must be above 0, got 0",
  ],
  [
    { columns: [{ label: "A", value: -1 }, data[1]] },
    "column-growth columns[0].value must be a finite number of at least 0, got -1",
  ],
  [
    { columns: [data[0], { label: "B", value: -1 }] },
    "column-growth columns[1].value must be a finite number of at least 0, got -1",
  ],
  [
    { columns: [data[0], { label: "B", value: Number.POSITIVE_INFINITY }] },
    "column-growth columns[1].value must be a finite number of at least 0, got Infinity",
  ],
  [
    { prefix: tooLongAffix },
    `column-growth prefix must be at most 8 characters, got "${tooLongAffix}"`,
  ],
  [
    { suffix: tooLongAffix },
    `column-growth suffix must be at most 8 characters, got "${tooLongAffix}"`,
  ],
] as const)("reports the offending column-growth prop for %j", async (props, message) => {
  const { errors } = await show(props, { error: true });
  expect(errors).toEqual([new Error(message)]);
});

it("accepts eight columns with five-character labels, a 60-character source and eight-character affixes", async () => {
  const longestSource = "s".repeat(60);
  await show(
    { columns: eight, source: longestSource, prefix: "p".repeat(8), suffix: "s".repeat(8) },
    { instant: true },
  );
  expect(values().map((value) => value.textContent)).toEqual(
    eight.map(({ value }) => `pppppppp${value}ssssssss`),
  );
  for (const { label } of eight) expect(screen.getByText(label)).toBeVisible();
  expect(screen.getByText(longestSource)).toBeVisible();
});
