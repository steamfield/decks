/** Exercises the task schedule through DataTemplate and the real deck click controls. */
import { duration, gsap, stagger } from "@react-decks/motion";
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { accessibleText, setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const ticks = ["Jan", "Feb", "Mar", "Apr"];
const dock = { label: "Dock work", start: 0, end: 2.5 };
const trials = { label: "Sea trials", start: 2.5, end: 3 };
const launch = { label: "Launch", start: 3, end: 4 };
const tasks = [dock, trials, launch];
const source = "Ferry schedule. Illustrative figures";
const maxTicks = Array.from(
  { length: 12 },
  (_, index) => `Day ${String(index + 1).padStart(2, "0")}`,
);
const maxTasks = Array.from({ length: 7 }, (_, index) => ({
  label: `Maintenance task ${index + 1}`,
  start: index,
  end: maxTicks.length,
}));

beforeEach(() => installTheme(resolveTheme()));

function show(props: Partial<DataProps<"gantt">> = {}, options?: Parameters<typeof setup>[1]) {
  return setup(
    () => <DataTemplate template="gantt" source={source} ticks={ticks} tasks={tasks} {...props} />,
    options,
  );
}

const clear = () => tick(duration.base * 2 + duration.slow * 2);

it("waits for the authored click, builds the time grid alongside the rows, and reverses to hidden", async () => {
  const view = await show({ at: 2 }, { clicks: 4 });
  expect(screen.queryByRole("figure")).toBeNull();
  expect(screen.getByText("Jan")).not.toBeVisible();
  await view.next();
  await clear();
  expect(screen.queryByRole("figure")).toBeNull();
  await view.next();
  await tick(duration.quick);
  expect(screen.getByText("Jan")).toBeVisible();
  expect(screen.getByText(dock.label)).toBeVisible();
  expect(screen.getByText(launch.label)).not.toBeVisible();
  await clear();
  expect(screen.getByRole("figure", { name: "Gantt chart, 3 tasks, Jan to Apr" })).toBeVisible();
  expect(screen.getByText(dock.label)).toBeVisible();
  expect(screen.getByText(launch.label)).toBeVisible();
  await view.previous();
  await clear();
  expect(screen.queryByRole("figure")).toBeNull();
  expect(screen.getByText("Jan")).not.toBeVisible();
  expect(screen.getByText(dock.label)).not.toBeVisible();
});

it("grows bars from their start in calendar order and never past their end", async () => {
  const view = await show({ at: 1 });
  await view.next();
  const dockBar = screen.getByRole("img", { name: "Dock work: Jan to Mar" });
  const trialsBar = screen.getByRole("img", { name: "Sea trials: Mar to Mar" });
  const scale = (bar: HTMLElement) => Number(gsap.getProperty(bar, "scaleX"));
  expect(scale(dockBar)).toBe(0);
  expect(scale(trialsBar)).toBe(0);
  await tick(duration.quick);
  expect(scale(dockBar)).toBeGreaterThan(0);
  expect(scale(dockBar)).toBeLessThan(1);
  expect(scale(trialsBar)).toBe(0);
  await tick(stagger * 2);
  expect(scale(trialsBar)).toBeGreaterThan(0);
  expect(scale(trialsBar)).toBeLessThan(scale(dockBar));
  expect(trialsBar.style.transformOrigin).toBe("0% 50%");
  await tick(duration.slow / 2);
  expect(scale(dockBar)).toBeLessThan(1);
  expect(scale(trialsBar)).toBeLessThan(1);
  await clear();
  expect(scale(dockBar)).toBe(1);
  expect(scale(trialsBar)).toBe(1);
});

it("finishes a full seven-task schedule within the beat", async () => {
  await show({ ticks: maxTicks, tasks: maxTasks });
  await tick(duration.long + duration.base);
  for (const bar of screen.getAllByRole("img")) expect(gsap.getProperty(bar, "scaleX")).toBe(1);
});

it("announces every covered tick range in row order, including fractional and shared edges", async () => {
  await show({}, { instant: true });
  const figure = screen.getByRole("figure");
  expect(within(figure).getAllByRole("img")).toEqual([
    within(figure).getByRole("img", { name: "Dock work: Jan to Mar" }),
    within(figure).getByRole("img", { name: "Sea trials: Mar to Mar" }),
    within(figure).getByRole("img", { name: "Launch: Apr to Apr" }),
  ]);
  expect(accessibleText(figure)).toBe(source);
});

it("draws Today down from the top on beat two and retracts it when stepping back", async () => {
  const view = await show({ at: 1, today: 2.5 });
  const caption = screen.getByText("Today");
  const marker = screen
    .getAllByTitle("Chart lines")
    .map((title) => title.parentElement?.lastElementChild)
    .find((shape) => shape?.localName === "line");
  const line = marker?.parentElement?.parentElement;
  if (!line) throw new Error("Missing line for Today");
  expect(marker).toHaveAttribute("x1", "62.5");
  expect(marker).toHaveAttribute("x2", "62.5");
  const scale = () => Number(gsap.getProperty(line, "scaleY"));
  await view.next();
  await clear();
  expect(caption).not.toBeVisible();
  expect(screen.queryByRole("note")).toBeNull();
  expect(scale()).toBe(0);
  await view.next();
  await tick(duration.base / 2);
  expect(scale()).toBeGreaterThan(0);
  expect(scale()).toBeLessThan(1);
  expect(line.style.transformOrigin).toBe("50% 0%");
  await clear();
  expect(scale()).toBe(1);
  expect(caption).toBeVisible();
  expect(screen.getByRole("note", { name: "Today: during Mar" })).toBeVisible();
  await view.previous();
  await clear();
  expect(scale()).toBe(0);
  expect(caption).not.toBeVisible();
  expect(screen.queryByRole("note")).toBeNull();
});

it("accents only the focused task and steps marks and text back by their own theme tokens", async () => {
  installTheme(resolveTheme({ data: { accent: "violet", "step-back": "0.25" } }));
  const view = await show({ focus: 1 });
  await clear();
  const focused = screen.getByRole("img", { name: "Sea trials: Mar to Mar" });
  const other = screen.getByRole("img", { name: "Dock work: Jan to Mar" });
  const focusedLabel = screen.getByText(trials.label);
  const otherLabel = screen.getByText(dock.label);
  expect(screen.queryByRole("img", { current: true })).toBeNull();
  expect(focused).toHaveStyle({ backgroundColor: theme().data.mark });
  await view.next();
  await clear();
  expect(screen.getByRole("img", { current: true })).toBe(focused);
  expect(focused).toHaveStyle({ backgroundColor: ink("violet", 3) });
  expect(focusedLabel).toHaveStyle({ color: ink("violet", 3) });
  expect(other).toHaveStyle({ opacity: "0.25" });
  expect(otherLabel).toHaveStyle({ opacity: theme().data["text-step-back"] });
  await view.previous();
  await clear();
  expect(screen.queryByRole("img", { current: true })).toBeNull();
  expect(focused).toHaveStyle({ backgroundColor: theme().data.mark });
  expect(focusedLabel).toHaveStyle({ color: theme().data.label });
  expect(other).toHaveStyle({ opacity: "1" });
  expect(otherLabel).toHaveStyle({ opacity: "1" });
});

it("focuses the first task by default without adding a Today marker", async () => {
  const view = await show({}, { instant: true });
  await view.next();
  expect(screen.getByRole("img", { current: true })).toHaveAccessibleName("Dock work: Jan to Mar");
  expect(screen.queryByText("Today")).toBeNull();
});

it("prints the built chart without Today or a focused task at the build click", async () => {
  await show({ at: 1, today: 2.5 }, { click: 1, context: "print" });
  const chart = within(screen.getByRole("figure"));
  const bars = chart.getAllByRole("img");
  expect(bars.map((bar) => Number(gsap.getProperty(bar, "scaleX")))).toEqual([1, 1, 1]);
  expect(chart.getByText("Today")).not.toBeVisible();
  expect(chart.queryByRole("note")).toBeNull();
  expect(chart.queryByRole("img", { current: true })).toBeNull();
  expect(chart.getByRole("img", { name: "Dock work: Jan to Mar" })).toHaveStyle({
    backgroundColor: theme().data.mark,
  });
});

it.each(["print", "slide"] as const)(
  "shows the final pose when opened at the last click in %s",
  async (context) => {
    const title = "Sea trials are the next task to start.";
    await show({ at: 1, today: 2.5, focus: 1, title, accent: "violet" }, { click: 2, context });
    const figure = screen.getByRole("figure", { name: title });
    expect(within(figure).getByRole("img", { current: true })).toHaveStyle({
      backgroundColor: ink("violet", 3),
    });
    expect(within(figure).getByText("Today")).toBeVisible();
    expect(within(figure).getByText(launch.label)).toBeVisible();
  },
);

it.each([
  [0, "Today: start of Jan"],
  [2, "Today: end of Feb"],
])("accepts two ticks and two tasks with Today at outer edge %s", async (today, name) => {
  await show(
    {
      ticks: ["Jan", "Feb"],
      tasks: [
        { label: "A", start: 0, end: 1 },
        { label: "B", start: 1, end: 2 },
      ],
      today,
    },
    { click: 1, instant: true },
  );
  expect(screen.getAllByRole("img")).toEqual([
    screen.getByRole("img", { name: "A: Jan to Jan", current: true }),
    screen.getByRole("img", { name: "B: Feb to Feb" }),
  ]);
  expect(screen.getByRole("note", { name })).toBeVisible();
});

it("accepts twelve six-character ticks and seven 18-character task labels", async () => {
  await show({ ticks: maxTicks, tasks: maxTasks, focus: 6 }, { click: 1, instant: true });
  expect(screen.getAllByRole("img")).toHaveLength(7);
  expect(screen.getByRole("img", { current: true })).toHaveAccessibleName(
    "Maintenance task 7: Day 07 to Day 12",
  );
  expect(screen.getAllByText(/^Day /).map((tickLabel) => tickLabel.textContent)).toEqual([
    "Day 01",
    "Day 03",
    "Day 05",
    "Day 07",
    "Day 09",
    "Day 12",
  ]);
});

const missingTask = [...tasks];
delete missingTask[1];

it.each<[Partial<DataProps<"gantt">>, string]>([
  [{ ticks: ["Jan"] }, "ticks must have 2 to 12 entries, got 1 entry"],
  [{ ticks: [...maxTicks, "Next"] }, "ticks must have 2 to 12 entries, got 13 entries"],
  [{ ticks: ["Jan", ""] }, 'ticks[1] must contain text, got ""'],
  [{ ticks: ["January", "Feb"] }, 'ticks[0] must be at most 6 characters, got "January"'],
  [{ tasks: [dock] }, "tasks must have 2 to 7 entries, got 1 entry"],
  [{ tasks: [...maxTasks, dock] }, "tasks must have 2 to 7 entries, got 8 entries"],
  [{ tasks: missingTask }, "tasks[1] must be a task with a label, start and end, got undefined"],
  [{ tasks: [dock, { ...trials, label: "" }] }, 'tasks[1].label must contain text, got ""'],
  [
    { tasks: [dock, { ...trials, label: "x".repeat(19) }] },
    `tasks[1].label must be at most 18 characters, got "${"x".repeat(19)}"`,
  ],
  [
    { tasks: [dock, { ...trials, start: -1 }] },
    "tasks[1].start must be a finite number of at least 0, got -1",
  ],
  [
    { tasks: [dock, { ...trials, start: Number.NaN }] },
    "tasks[1].start must be a finite number of at least 0, got NaN",
  ],
  [{ tasks: [dock, { ...trials, start: 4 }] }, "tasks[1].start must be below 4, got 4"],
  [
    { tasks: [dock, { ...trials, end: trials.start }] },
    "tasks[1].end must be a finite number above 2.5 and at most 4, got 2.5",
  ],
  [
    { tasks: [dock, { ...trials, end: 5 }] },
    "tasks[1].end must be a finite number above 2.5 and at most 4, got 5",
  ],
  [
    { tasks: [dock, { ...trials, end: Number.POSITIVE_INFINITY }] },
    "tasks[1].end must be a finite number above 2.5 and at most 4, got Infinity",
  ],
  [{ today: -1 }, "today must be a finite number of at least 0, got -1"],
  [{ today: Number.NaN }, "today must be a finite number of at least 0, got NaN"],
  [{ today: 4.5 }, "today must be at most 4, got 4.5"],
  [{ focus: -1 }, "focus must be an integer from 0 to 2, got -1"],
  [{ focus: 3 }, "focus must be an integer from 0 to 2, got 3"],
  [{ focus: 0.5 }, "focus must be an integer from 0 to 2, got 0.5"],
])("names the offending value when %j is invalid", async (props, message) => {
  const { errors } = await show(props, { error: true });
  expect(errors).toEqual([new Error(`gantt ${message}`)]);
});
