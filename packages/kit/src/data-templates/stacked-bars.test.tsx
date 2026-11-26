/** Exercises stacked bars through the dispatcher and a real deck with a controlled clock. */
import { duration, gsap, stagger } from "@react-decks/motion";
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const groups = ["East", "North", "West"];
const ferries = { label: "Ferries", values: [30, 50, 40] };
const tours = { label: "Tours", values: [10, 0, 5] };
const charters = { label: "Charters", values: [5, 15, 30] };
const fixture: DataProps<"stacked-bars"> = {
  template: "stacked-bars",
  source: "Harbour log, 2025",
  title: "Charter trips were highest in the west.",
  groups,
  segments: [ferries, tours, charters],
};
const names = [
  "Ferries: East 30, North 50, West 40",
  "Tours: East 10, North 0, West 5",
  "Charters: East 5, North 15, West 30",
];

beforeEach(() => {
  installTheme(resolveTheme());
  const previous = document.documentElement.lang;
  document.documentElement.lang = "en-US";
  onTestFinished(() => {
    document.documentElement.lang = previous;
  });
});

function show(
  props: Partial<DataProps<"stacked-bars">> = {},
  options?: Parameters<typeof setup>[1],
) {
  return setup(() => <DataTemplate {...fixture} {...props} />, { clicks: 6, ...options });
}

const settle = () => tick(duration.base * 2 + duration.slow);
const revealed = () => screen.queryAllByRole("img").map((mark) => mark.getAttribute("aria-label"));
const current = () => screen.queryAllByRole("img", { current: true });
const markElements = (segment: Element) =>
  Array.from(segment.children).flatMap((block) => block.firstElementChild ?? []);
const growth = (segment: Element) =>
  markElements(segment).map((mark) => Number(gsap.getProperty(mark, "scaleY")));
it("hides the frame before at, builds one segment per click in group order and reverses", async () => {
  const view = await show({ at: 2 });
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  await view.next();
  await settle();
  expect(revealed()).toEqual([]);
  expect(screen.getByText(ferries.label)).not.toBeVisible();
  for (const [index, { label }] of fixture.segments.entries()) {
    await view.next();
    await settle();
    expect(revealed()).toEqual(names.slice(0, index + 1));
    expect(screen.getByText(label)).toBeVisible();
  }
  expect(screen.getByRole("figure", { name: fixture.title })).toBeVisible();
  expect(screen.getByText(fixture.source)).toBeVisible();
  for (const [index, { label }] of fixture.segments.entries()) {
    await view.previous();
    await settle();
    expect(revealed()).toEqual(names.slice(0, names.length - 1 - index));
    expect(screen.getByText(fixture.segments.at(-1 - index)?.label ?? label)).not.toBeVisible();
  }
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
});

it("grows overlapping blocks from left to right after the frame and reaches each height without overshoot", async () => {
  const view = await show({ at: 1 });
  await view.next();
  const first = screen.getByRole("img", { name: names[0] });
  await tick(duration.base);
  expect(growth(first)).toEqual([0, 0, 0]);
  await tick(stagger * 3);
  const [left = 0, middle = 0, right] = growth(first);
  expect(left).toBeLessThan(1);
  expect(left).toBeGreaterThan(middle);
  expect(middle).toBeGreaterThan(0);
  expect(right).toBe(0);
  expect(screen.getByText(ferries.label)).not.toBeVisible();

  const seen = [growth(first)];
  for (let step = 0; step < 12; step++) {
    await tick(stagger);
    seen.push(growth(first));
  }
  expect(seen.at(-1)).toEqual([1, 1, 1]);
  for (const [group] of groups.entries()) {
    const heights = seen.map((pose) => pose[group]);
    expect(heights).toEqual(heights.toSorted((a, b) => (a ?? 0) - (b ?? 0)));
  }
  expect(screen.getByText(ferries.label)).toBeVisible();
});

it("alternates neutral ink and then accents the focus, dims other segments and labels, and reverses", async () => {
  installTheme(resolveTheme({ data: { neutral: "amber", accent: "violet", "step-back": "0.25" } }));
  const view = await show({ focus: 1, suffix: "k" }, { click: 2 });
  const rows = screen.getAllByRole("img");
  const opacity = (element: Element) => Number(getComputedStyle(element).opacity || 1);
  const neutral = (step: 2 | 3) => ({ backgroundColor: ink("amber", step) });
  for (const [index, row] of rows.entries()) {
    for (const mark of markElements(row))
      expect(mark).toHaveStyle(neutral(index % 2 === 0 ? 2 : 3));
  }
  const focused = screen.getByRole("img", { name: "Tours: East 10k, North 0k, West 5k" });
  const values = () => within(focused).getAllByText(/^(10|5)k$/);
  expect(current()).toEqual([]);
  for (const value of values()) expect(value).not.toBeVisible();

  await view.next();
  await settle();
  expect(current()).toEqual([focused]);
  for (const mark of markElements(focused))
    expect(mark).toHaveStyle({ backgroundColor: ink("violet", 3) });
  for (const value of values()) expect(value).toBeVisible();
  expect(rows.map((row) => markElements(row).map(opacity))).toEqual([
    [0.25, 0.25, 0.25],
    [1, 1],
    [0.25, 0.25, 0.25],
  ]);
  const labels = fixture.segments.map(({ label }) => screen.getByText(label));
  expect(labels.map(opacity)).toEqual([
    Number(theme().data["text-step-back"]),
    1,
    Number(theme().data["text-step-back"]),
  ]);

  await view.previous();
  await settle();
  expect(current()).toEqual([]);
  for (const mark of markElements(focused)) expect(mark).toHaveStyle(neutral(3));
  for (const value of values()) expect(value).not.toBeVisible();
  expect(rows.flatMap(markElements).map(opacity)).toEqual(Array(8).fill(1));
  expect(labels.map(opacity)).toEqual([1, 1, 1]);
});

it("prints normalized values as whole group percentages and keeps numeric axis ticks", async () => {
  await show({ normalize: true, focus: 1, prefix: "$", suffix: "k" }, { click: 3, instant: true });
  const focus = screen.getByRole("img", {
    current: true,
    name: "Tours: East 22%, North 0%, West 7%",
  });
  expect(within(focus).getByText("22%")).toBeVisible();
  expect(within(focus).getByText("7%")).toBeVisible();
  expect(within(focus).queryByText("0%")).not.toBeInTheDocument();
  for (const tickLabel of ["0", "25", "50", "75"])
    expect(screen.getByText(tickLabel)).toBeVisible();
  expect(screen.getAllByText("100").some((tick) => tick.style.bottom === "100%")).toBe(true);
  expect(screen.queryByText(/\$|\dk/)).not.toBeInTheDocument();
});

it("rounds exact half percentages up for integer and decimal inputs", async () => {
  await show(
    {
      normalize: true,
      segments: [
        { label: "Ferries", values: [29, 0.29, 5] },
        { label: "Tours", values: [171, 1.71, 15] },
      ],
    },
    { click: 2, instant: true },
  );
  const focus = screen.getByRole("img", {
    current: true,
    name: "Ferries: East 15%, North 15%, West 25%",
  });
  expect(within(focus).getAllByText("15%")).toHaveLength(2);
});

it("draws no block and prints no visual value for a zero while keeping it in the accessible summary", async () => {
  await show({ focus: 1 }, { click: 3, instant: true });
  const focus = screen.getByRole("img", { name: names[1] });
  const offsets = markElements(focus).map((mark) =>
    Number.parseFloat(mark.parentElement?.style.left ?? ""),
  );
  expect(offsets).toHaveLength(2);
  expect(offsets[0]).toBeCloseTo(100 / 6);
  expect(offsets[1]).toBeCloseTo(500 / 6);
  expect(within(focus).queryByText("0")).not.toBeInTheDocument();
});

it("shows the finished chart in print with the first segment focused by default", async () => {
  await show({ at: 1 }, { click: 4, context: "print" });
  expect(revealed()).toEqual(names);
  const focused = screen.getByRole("img", { name: names[0], current: true });
  expect(growth(focused)).toEqual([1, 1, 1]);
  for (const amount of ["30", "50", "40"]) expect(within(focused).getByText(amount)).toBeVisible();
});

it("formats the focused values and the accessible summaries in the deck locale", async () => {
  document.documentElement.lang = "de-DE";
  await show(
    {
      groups: ["2024", "2025"],
      segments: [
        { label: "Ferries", values: [1234.5, 900] },
        { label: "Tours", values: [40, 50] },
      ],
      prefix: "€",
      suffix: "k",
    },
    { click: 2, instant: true },
  );
  const focused = screen.getByRole("img", {
    name: "Ferries: 2024 €1.234,5k, 2025 €900k",
    current: true,
  });
  expect(within(focused).getByText("€1.234,5k")).toBeVisible();
});

it.each([
  [{ groups: ["Only"] }, "groups must have 2 to 6 entries, got 1 entry"],
  [{ groups: Array(7).fill("More") }, "groups must have 2 to 6 entries, got 7 entries"],
  [{ groups: ["East", " "] }, 'groups[1] must contain text, got " "'],
  [
    { groups: ["EAST123456789", "West"] },
    'groups[0] must be at most 12 characters, got "EAST123456789"',
  ],
  [
    { groups: ["Harbour", "West", "A", "B", "C", "D"] },
    'groups[0] must be at most 6 characters, got "Harbour"',
  ],
  [{ segments: [ferries] }, "segments must have 2 to 5 entries, got 1 entry"],
  [{ segments: Array(6).fill(ferries) }, "segments must have 2 to 5 entries, got 6 entries"],
  [{ segments: [ferries, { ...tours, label: "" }] }, 'segments[1].label must contain text, got ""'],
  [
    { segments: [ferries, { ...tours, label: "Daytime charters!" }] },
    'segments[1].label must be at most 16 characters, got "Daytime charters!"',
  ],
  [
    { segments: [ferries, { ...tours, values: [1, 2] }] },
    "segments[1].values must have one value per group (3), got [1,2]",
  ],
  [
    { segments: [ferries, { ...tours, values: [1, 2, 3, 4] }] },
    "segments[1].values must have one value per group (3), got [1,2,3,4]",
  ],
  [
    { segments: [ferries, { ...tours, values: [1, -1, 3] }] },
    "segments[1].values[1] must be a finite number of at least 0, got -1",
  ],
  [
    { segments: [ferries, { ...tours, values: [1, Infinity, 3] }] },
    "segments[1].values[1] must be a finite number of at least 0, got Infinity",
  ],
  [
    { segments: [tours, { ...ferries, values: [1, 0, 1] }] },
    "groups[1] (North) total must be above 0, got 0",
  ],
  [{ normalize: "yes" }, 'normalize must be a boolean, got "yes"'],
  [{ focus: -1 }, "focus must be an integer from 0 to 2, got -1"],
  [{ focus: 1.5 }, "focus must be an integer from 0 to 2, got 1.5"],
  [{ focus: 3 }, "focus must be an integer from 0 to 2, got 3"],
  [
    { segments: [ferries, { ...tours, values: [0, 0, 0] }], focus: 1 },
    'focus must point to a segment with a value above 0, got "Tours"',
  ],
])("reports an invalid prop for %j", async (props, message) => {
  const invalid = { ...fixture };
  for (const [key, value] of Object.entries(props)) Reflect.set(invalid, key, value);
  const { errors } = await show(invalid, { error: true });
  expect(errors).toEqual([new Error(`stacked-bars ${message}`)]);
});

it("accepts two groups with twelve-character labels and two segments", async () => {
  await show(
    {
      groups: ["EAST12345678", "WEST12345678"],
      segments: [
        { label: "Ferries", values: [1, 2] },
        { label: "Tours", values: [3, 4] },
      ],
    },
    { click: 2, instant: true },
  );
  expect(
    screen.getByRole("img", { name: "Ferries: EAST12345678 1, WEST12345678 2", current: true }),
  ).toBeVisible();
});

it("accepts six six-character groups, five sixteen-character segment labels and the last focus index", async () => {
  const six = Array.from({ length: 6 }, (_, index) => `Group${index}`);
  const five = Array.from({ length: 5 }, (_, index) => ({
    label: `Segment ${index}`.padEnd(16, "x"),
    values: [1, 2, 3, 4, 5, 6],
  }));
  await show({ groups: six, segments: five, focus: 4 }, { click: 5, instant: true });
  expect(revealed()).toHaveLength(5);
  expect(current()).toEqual([
    screen.getByRole("img", {
      name: "Segment 4xxxxxxx: Group0 1, Group1 2, Group2 3, Group3 4, Group4 5, Group5 6",
    }),
  ]);
});
