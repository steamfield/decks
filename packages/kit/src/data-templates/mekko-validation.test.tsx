/** Checks Mekko prop errors and focus boundaries through the public dispatcher. */
import { screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps, Series } from "./data-template-props";

const harbor = { label: "Harbor", values: [17, 33] };
const river = { label: "River", values: [10, 15] };
const fixture: DataProps<"mekko"> = {
  template: "mekko",
  source: "Harbor ferry trips. Illustrative figures",
  segments: ["Day", "Night"],
  columns: [harbor, river],
  focus: { column: 0, segment: 0 },
};

beforeEach(() => installTheme(resolveTheme()));

function show(props?: Partial<DataProps<"mekko">>, options?: Parameters<typeof setup>[1]) {
  return setup(() => <DataTemplate {...fixture} {...props} />, options);
}

const noFocus = { ...fixture };
Reflect.deleteProperty(noFocus, "focus");

it.each<[string, Partial<DataProps<"mekko">>, string]>([
  ["too few segments", { segments: ["Day"] }, "segments must have 2 to 4 entries, got 1 entry"],
  [
    "too many segments",
    { segments: ["A", "B", "C", "D", "E"] },
    "segments must have 2 to 4 entries, got 5 entries",
  ],
  ["a blank segment", { segments: [" ", "Night"] }, 'segments[0] must contain text, got " "'],
  [
    "a long segment",
    { segments: ["Overnight North", "Day"] },
    'segments[0] must be at most 14 characters, got "Overnight North"',
  ],
  ["too few columns", { columns: [harbor] }, "columns must have 2 to 5 entries, got 1 entry"],
  [
    "too many columns",
    { columns: Array.from({ length: 6 }, () => harbor) },
    "columns must have 2 to 5 entries, got 6 entries",
  ],
  [
    "a missing column",
    { columns: Array<Series>(2) },
    "columns[0] must be a column with a label and values, got undefined",
  ],
  [
    "a blank column label",
    { columns: [harbor, { ...river, label: "" }] },
    'columns[1].label must contain text, got ""',
  ],
  [
    "a long column label",
    { columns: [harbor, { ...river, label: "River North" }] },
    'columns[1].label must be at most 10 characters, got "River North"',
  ],
  [
    "too few cell values",
    { columns: [harbor, { ...river, values: [1] }] },
    "columns[1].values must have one value per segment (2), got [1]",
  ],
  [
    "too many cell values",
    { columns: [harbor, { ...river, values: [1, 2, 3] }] },
    "columns[1].values must have one value per segment (2), got [1,2,3]",
  ],
  [
    "a negative value",
    { columns: [harbor, { ...river, values: [2, -1] }] },
    "columns[1].values[1] must be a finite number of at least 0, got -1",
  ],
  [
    "a nonfinite value",
    { columns: [harbor, { ...river, values: [2, Infinity] }] },
    "columns[1].values[1] must be a finite number of at least 0, got Infinity",
  ],
  [
    "a zero column total",
    { columns: [harbor, { ...river, values: [0, 0] }] },
    "columns[1].values must have a total above 0, got [0,0]",
  ],
  [
    "a column index below the first",
    { focus: { column: -1, segment: 5 } },
    "focus.column must be an integer from 0 to 1, got -1",
  ],
  [
    "a column index past the last",
    { focus: { column: 2, segment: 0 } },
    "focus.column must be an integer from 0 to 1, got 2",
  ],
  [
    "a segment index below the first",
    { focus: { column: 0, segment: -1 } },
    "focus.segment must be an integer from 0 to 1, got -1",
  ],
  [
    "a segment index past the last",
    { focus: { column: 0, segment: 2 } },
    "focus.segment must be an integer from 0 to 1, got 2",
  ],
  [
    "a zero focus cell",
    { columns: [{ ...harbor, values: [0, 50] }, river] },
    'focus must point to a cell above 0, got {"column":0,"segment":0}',
  ],
  [
    "a focus share that rounds to 0%",
    { columns: [{ ...harbor, values: [1, 200] }, river] },
    'focus must point to a cell that rounds to at least 1% of its column, got {"column":0,"segment":0}',
  ],
])("names the offending value for %s", async (_, props, message) => {
  const { errors } = await show(props, { error: true });
  expect(errors).toEqual([new Error(`mekko ${message}`)]);
});

it("names a missing focus", async () => {
  const { errors } = await setup(() => <DataTemplate {...noFocus} />, { error: true });
  expect(errors).toEqual([new Error("mekko focus must name a column and segment, got undefined")]);
});

it("accepts a positive focus share that rounds up to 1%", async () => {
  await show({ columns: [{ ...harbor, values: [1, 199] }, river] }, { click: 1, instant: true });
  expect(screen.getByText("1%")).toBeVisible();
});
