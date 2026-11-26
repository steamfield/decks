/** Checks stacked-bar values, accessible summaries and validation through the dispatcher. */
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { setup } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";
import { stackedBarsFixture as fixture } from "./stacked-bars.test-support";

const [ferries, tours] = fixture.segments;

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

it("prints normalized values and nonzero axis ticks as whole percentages", async () => {
  await show({ normalize: true, focus: 1, prefix: "$", suffix: "k" }, { click: 3, instant: true });
  const focus = screen.getByRole("img", {
    current: true,
    name: "Tours: East 22%, North 0, West 7%",
  });
  expect(within(focus).getByText("22%")).toBeVisible();
  expect(within(focus).getByText("7%")).toBeVisible();
  expect(within(focus).queryByText("0")).not.toBeInTheDocument();
  for (const tickLabel of ["0", "25%", "50%", "75%"])
    expect(screen.getByText(tickLabel)).toBeVisible();
  expect(screen.queryAllByText("100%")).not.toHaveLength(0);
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
  const focus = screen.getByRole("img", { name: "Tours: East 10, North 0, West 5" });
  const offsets = Array.from(focus.children, (block) =>
    Number.parseFloat(getComputedStyle(block).left),
  );
  expect(offsets).toHaveLength(2);
  expect(offsets[0]).toBeCloseTo(100 / 6);
  expect(offsets[1]).toBeCloseTo(500 / 6);
  expect(within(focus).queryByText("0")).not.toBeInTheDocument();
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
  expect(screen.getAllByRole("img")).toHaveLength(5);
  expect(screen.getAllByRole("img", { current: true })).toEqual([
    screen.getByRole("img", {
      name: "Segment 4xxxxxxx: Group0 1, Group1 2, Group2 3, Group3 4, Group4 5, Group5 6",
    }),
  ]);
});
