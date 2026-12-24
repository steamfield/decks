/** Column growth with a named comparison and a takeaway, through the public template. */
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { accessibleText, setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const data = [
  { label: "2021", value: 20 },
  { label: "2022", value: 24 },
  { label: "2023", value: 29 },
  { label: "2024", value: 41 },
  { label: "2025", value: 50 },
];
const source = "Annual harbor ferry trips";
const title = "Ferry trips grew every year.";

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

const opacity = (element: Element | null) =>
  Number((element && getComputedStyle(element).opacity) || 1);
const items = () => screen.getAllByRole("listitem", { hidden: true });
const marks = () => screen.getAllByRole("img", { hidden: true }).map(opacity);
const values = () => items().map((item) => opacity(within(item).getByText(/./)));
const periods = () => data.map(({ label }) => opacity(screen.getByText(label, { exact: true })));

it("accents the to column, keeps the from column forward and steps the rest back, then reverses", async () => {
  const view = await show({ compare: { from: "2022", to: "2024" }, accent: "violet" });
  await tick(2);
  const fromMark = screen.getByRole("img", { name: "2022: 24" });
  const toMark = screen.getByRole("img", { name: "2024: 41" });
  const full = [1, 1, 1, 1, 1];
  expect(screen.getByText("+71%")).not.toBeVisible();
  await view.next();
  await tick(1.5);
  expect(toMark).toHaveStyle({ backgroundColor: ink("violet", 3) });
  expect(fromMark).not.toHaveStyle({ backgroundColor: ink("violet", 3) });
  expect(marks()).toEqual([0.45, 1, 0.45, 1, 0.45]);
  expect(values()).toEqual([0.72, 1, 0.72, 1, 0.72]);
  expect(periods()).toEqual([0.72, 1, 0.72, 1, 0.72]);
  expect(screen.getByText("+71%")).toBeVisible();
  expect(screen.getByText("2022 to 2024")).toBeVisible();
  expect(screen.getAllByRole("img", { current: true })).toEqual([toMark]);
  await view.previous();
  await tick(1.5);
  expect(toMark).toHaveStyle({ backgroundColor: theme().data.mark });
  expect([marks(), values(), periods()]).toEqual([full, full, full]);
  expect(screen.getByText("+71%")).not.toBeVisible();
  expect(screen.queryAllByRole("img", { current: true })).toEqual([]);
});

it("states an absolute change from a zero first period", async () => {
  const columns = [{ label: "2021", value: 0 }, ...data.slice(1)];
  await show(
    { columns, suffix: "k", compare: { from: "2021", to: "2025", change: "absolute" } },
    { click: 1, instant: true },
  );
  expect(screen.getByText("+50k")).toBeVisible();
  expect(screen.getByText("2021 to 2025")).toBeVisible();
  expect(screen.getByRole("img", { name: "2025: 50k", current: true })).toBeVisible();
});

it("states a change in percentage points on a percent chart", async () => {
  const columns = [
    { label: "Q1", value: 40 },
    { label: "Q2", value: 44.2 },
  ];
  await show(
    { columns, suffix: "%", compare: { from: "Q1", to: "Q2", change: "points" } },
    { click: 1, instant: true },
  );
  expect(screen.getByText("+4.2 pts")).toBeVisible();
});

it("prints No change for a named pair with equal values", async () => {
  const columns = [
    { label: "A", value: 30 },
    { label: "B", value: 45 },
    { label: "C", value: 30 },
  ];
  await show({ columns, compare: { from: "A", to: "C" } }, { click: 1, instant: true });
  expect(screen.getByText("No change")).toBeVisible();
});

it("colours a decline between the named periods with the fall colour", async () => {
  // First to last rises here, so only the named pair makes this a decline.
  const columns = [...data.slice(0, 4), { label: "2025", value: 30 }];
  await show({ columns, compare: { from: "2024", to: "2025" } }, { click: 1, instant: true });
  expect(screen.getByText("−27%")).toHaveStyle({ color: theme().data.fall });
  expect(screen.getByText("2024 to 2025")).toBeVisible();
});

it("reads the change to assistive tech once, only from the emphasis click", async () => {
  const view = await show({ compare: { from: "2022", to: "2024" } }, { instant: true });
  const figure = screen.getByRole("figure", { name: title });
  expect(accessibleText(figure)).not.toContain("+71%");
  await view.next();
  expect(accessibleText(figure).split("+71% 2022 to 2024")).toHaveLength(2);
});

it("swaps the title for the takeaway on the emphasis click and back again", async () => {
  const takeaway = "Ferry trips rose 71% from 2022 to 2024.";
  const view = await show({ compare: { from: "2022", to: "2024" }, takeaway });
  await tick(2);
  expect(screen.getByRole("figure", { name: title })).toBeVisible();
  expect(screen.getByText(takeaway)).not.toBeVisible();
  await view.next();
  await tick(1.5);
  expect(screen.getByRole("figure", { name: takeaway })).toBeVisible();
  expect(screen.getByText(title)).not.toBeVisible();
  expect(screen.getByText(takeaway)).toBeVisible();
  await view.previous();
  await tick(1.5);
  expect(screen.getByRole("figure", { name: title })).toBeVisible();
  expect(screen.getByText(takeaway)).not.toBeVisible();
});

it("reports a relative change from a zero period through the template", async () => {
  const columns = [
    { label: "A", value: 5 },
    { label: "B", value: 0 },
    { label: "C", value: 10 },
  ];
  const { errors } = await show({ columns, compare: { from: "B", to: "C" } }, { error: true });
  expect(errors).toEqual([
    new Error(
      'column-growth compare.change must be "absolute" when the from column is 0 (relative growth from zero is undefined), got "relative"',
    ),
  ]);
});
