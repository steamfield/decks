/** Exercises the funnel through DataTemplate and the deck's click controls. */
import { duration } from "@react-decks/motion";
import { screen } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { accessibleText, setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const stages = [
  { label: "Visited", value: 200 },
  { label: "Started", value: 136 },
  { label: "Booked", value: 60 },
] as const;
const source = "Workshop sign-ups. Illustrative figures";
const title = "Fewer than half of people who started booked.";
const names = ["Visited: 200", "Started: 136, 68% of Visited", "Booked: 60, 44% of Started"];

beforeEach(() => {
  installTheme(resolveTheme());
  const previous = document.documentElement.lang;
  document.documentElement.lang = "en-US";
  onTestFinished(() => {
    document.documentElement.lang = previous;
  });
});

function show(props?: Partial<DataProps<"funnel">>, options?: Parameters<typeof setup>[1]) {
  return setup(
    () => <DataTemplate template="funnel" stages={stages} source={source} {...props} />,
    options,
  );
}

const marks = () => screen.getAllByRole("img", { hidden: true });
const widths = () =>
  marks().map((mark) => {
    const { width } = getComputedStyle(mark);
    expect(width).toMatch(/%$/);
    return Number.parseFloat(width);
  });
const built = () => tick(duration.base * 2 + duration.slow + duration.quick);

it("holds the stages until at, builds them on at, and hides them again stepping back", async () => {
  const view = await show({ at: 2, title });
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  expect(widths()).toEqual([0, 0, 0]);
  expect(screen.getByText("Visited")).not.toBeVisible();
  await view.next();
  await built();
  expect(widths()).toEqual([0, 0, 0]);
  await view.next();
  await built();
  const figure = screen.getByRole("figure", { name: title });
  expect(figure).toBeVisible();
  expect(screen.getByText(title)).toBeVisible();
  expect(widths()).toEqual([100, 68, 30]);
  expect(screen.getAllByRole("img")).toEqual(
    names.map((name) => screen.getByRole("img", { name })),
  );
  expect(accessibleText(figure)).toBe(source);
  await view.previous();
  await built();
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  expect(widths()).toEqual([0, 0, 0]);
  expect(screen.getByText("Visited")).not.toBeVisible();
  expect(screen.getByText("68%")).not.toBeVisible();
});

it("grows and counts top to bottom in one spread and reveals each rate as its lower bar lands", async () => {
  await show({ prefix: "$" });
  expect(widths()).toEqual([0, 0, 0]);
  await tick(duration.quick / 2);
  const [first, ...waiting] = widths();
  expect(first).toBeGreaterThan(0);
  expect(first).toBeLessThan(100);
  expect(waiting).toEqual([0, 0]);
  const [firstCount] = screen.getAllByText(/^\$\d+$/);
  expect(firstCount).toBeVisible();
  expect(Number(firstCount?.textContent?.slice(1))).toBeGreaterThan(0);
  expect(Number(firstCount?.textContent?.slice(1))).toBeLessThan(200);
  await tick(duration.base);
  const [top, middle, bottom] = widths();
  expect(top).toBeLessThan(100);
  expect(middle).toBeGreaterThan(0);
  expect(bottom).toBeGreaterThan(0);
  expect(screen.getByText("68%")).not.toBeVisible();
  expect(screen.getByText("44%")).not.toBeVisible();
  await tick(duration.long - duration.base + duration.quick / 4);
  expect(widths().slice(0, 2)).toEqual([100, 68]);
  expect(screen.getByText("68%")).toBeVisible();
  expect(screen.getByText("44%")).not.toBeVisible();
  await tick(duration.quick);
  expect(widths()).toEqual([100, 68, 30]);
  expect(screen.getByText("44%")).toBeVisible();
});

it("keeps every growing bar and counter within its final value", async () => {
  await show({ prefix: "$" });
  const observations = stages.map(() => ({ widths: [0], counts: [0] }));
  for (let step = 0; step < 24; step++) {
    await tick(duration.quick / 2);
    const growing = widths();
    const counts = screen.getAllByText(/^\$\d+$/);
    for (const [index, observed] of observations.entries()) {
      observed.widths.push(growing[index] ?? Number.NaN);
      const count = Number(counts[index]?.textContent?.slice(1));
      observed.counts.push(count);
      expect(count).toBe(Math.round((growing[index] ?? Number.NaN) * 2));
    }
  }
  expect(observations.map(({ widths }) => widths.at(-1))).toEqual([100, 68, 30]);
  expect(observations.map(({ counts }) => counts.at(-1))).toEqual([200, 136, 60]);
  for (const { widths: bar, counts } of observations) {
    expect(bar).toEqual(bar.toSorted((a, b) => a - b));
    expect(counts).toEqual(counts.toSorted((a, b) => a - b));
  }
});

it("focuses the weakest middle stage, dims the stages above and below it, and reverses", async () => {
  const view = await show({
    accent: "violet",
    stages: [
      { label: "Registered", value: 2500 },
      { label: "Started", value: 1800 },
      { label: "Submitted", value: 720 },
      { label: "Approved", value: 612 },
    ],
  });
  await built();
  const bars = [
    "Registered: 2,500",
    "Started: 1,800, 72% of Registered",
    "Submitted: 720, 40% of Started",
    "Approved: 612, 85% of Submitted",
  ].map((name) => screen.getByRole("img", { name }));
  const [first, second, chosen, fourth] = bars;
  const otherText = [
    "Registered",
    "2,500",
    "Started",
    "1,800",
    "72%",
    "Approved",
    "612",
    "85%",
  ].map((text) => screen.getByText(text, { exact: true }));
  const chosenText = ["Submitted", "720", "40%"].map((text) => screen.getByText(text));
  const rate = screen.getByText("40%");
  const tokens = theme().data;
  const opacity = (element: Element) => {
    let value = 1;
    for (let part: Element | null = element; part; part = part.parentElement)
      value *= Number(getComputedStyle(part).opacity || 1);
    return value;
  };
  expect(screen.queryByRole("img", { current: true })).not.toBeInTheDocument();
  await view.next();
  await built();
  expect(screen.getByRole("img", { current: true })).toBe(chosen);
  expect(chosen).toHaveStyle({ backgroundColor: ink("violet", 3) });
  expect(rate).toHaveStyle({ color: ink("violet", 3), fontWeight: tokens["value-weight"] });
  expect(first).toHaveStyle({ opacity: tokens["step-back"] });
  expect(second).toHaveStyle({ opacity: tokens["step-back"] });
  expect(fourth).toHaveStyle({ opacity: tokens["step-back"] });
  expect(otherText.map(opacity)).toEqual(otherText.map(() => Number(tokens["text-step-back"])));
  expect(chosenText.map(opacity)).toEqual([1, 1, 1]);
  await view.previous();
  await built();
  expect(screen.queryByRole("img", { current: true })).not.toBeInTheDocument();
  expect(chosen).toHaveStyle({ backgroundColor: tokens.mark });
  expect(rate).toHaveStyle({ color: tokens.label, fontWeight: tokens["label-weight"] });
  expect([...bars, ...otherText, ...chosenText].map(opacity)).toEqual(
    [...bars, ...otherText, ...chosenText].map(() => 1),
  );
});

it("shows the focused end pose in print with localized values and affixes", async () => {
  document.documentElement.lang = "de-DE";
  await show(
    {
      stages: [
        { label: "Started", value: 1234.5 },
        { label: "Booked", value: 617.25 },
      ],
      prefix: "€",
      suffix: "k",
    },
    { click: 1, context: "print" },
  );
  expect(widths()).toEqual([100, 50]);
  expect(screen.getByRole("figure", { name: "Funnel chart, 2 stages" })).toBeVisible();
  const tokens = theme().data;
  const first = screen.getByRole("img", { name: "Started: €1.234,5k" });
  const current = screen.getByRole("img", {
    name: "Booked: €617,25k, 50% of Started",
    current: true,
  });
  expect(first).toBeVisible();
  expect(first).toHaveStyle({ opacity: tokens["step-back"] });
  expect(current).toBeVisible();
  expect(current).toHaveStyle({ backgroundColor: ink(tokens.accent, 3) });
  expect(screen.getByText("€617,25k")).toBeVisible();
  expect(screen.getByText("50%")).toBeVisible();
  expect(screen.getByText("50%")).toHaveStyle({ color: ink(tokens.accent, 3) });
});

it("applies the deck's focus color and both step-back tokens", async () => {
  installTheme(
    resolveTheme({ data: { accent: "violet", "step-back": "0.25", "text-step-back": "0.75" } }),
  );
  await show(undefined, { click: 1, instant: true });
  expect(screen.getByRole("img", { name: "Visited: 200" })).toHaveStyle({ opacity: 0.25 });
  expect(screen.getByRole("img", { current: true })).toHaveStyle({
    backgroundColor: ink("violet", 3),
  });
  expect(screen.getByText("68%")).toHaveStyle({ opacity: 0.75 });
});

const six = [10000, 8000, 5000, 2000, 1000, 40].map((value, index) => ({
  label: `Stage ${index + 1} complete`,
  value,
}));

it.each([
  [stages.slice(0, 2), "68%"],
  [six, "4%"],
] as const)("lands the last rate in the same build time for %j", async (stages, lastRate) => {
  await show({ stages });
  const rate = screen.getByText(lastRate);
  await tick(duration.long + duration.quick / 2);
  expect(rate).not.toBeVisible();
  await tick(duration.base);
  expect(rate).toBeVisible();
  expect(rate).toHaveStyle({ opacity: 1 });
});

it("accepts six stages with 16-character labels and shows the smallest stage's value", async () => {
  await show({ stages: six }, { instant: true });
  expect(marks()).toHaveLength(6);
  for (const { label } of six) expect(screen.getByText(label)).toBeVisible();
  expect(screen.getByText("40")).toBeVisible();
  expect(
    screen.getByRole("img", { name: "Stage 6 complete: 40, 4% of Stage 5 complete" }),
  ).toBeVisible();
});

it.each([
  [stages.slice(0, 1), "funnel stages must have 2 to 6 entries, got 1 entry"],
  [
    [...six, { label: "Extra", value: 20 }],
    "funnel stages must have 2 to 6 entries, got 7 entries",
  ],
  [[stages[0], { label: " ", value: 0 }], 'funnel stages[1].label must contain text, got " "'],
  [
    [stages[0], { label: "x".repeat(17), value: 1 }],
    `funnel stages[1].label must be at most 16 characters, got "${"x".repeat(17)}"`,
  ],
  ...[0, -1, Infinity, NaN].map(
    (value) =>
      [
        [stages[0], { label: "Booked", value }],
        `funnel stages[1].value ("Booked") must be a finite number above 0, got ${value}`,
      ] as const,
  ),
  [
    [...stages, { label: "Paid", value: 65 }],
    'funnel stages[3].value ("Paid") must be at most the previous stage\'s value of 60, got 65',
  ],
] as const)("reports the invalid stage for %j", async (stages, message) => {
  const { errors } = await show({ stages }, { error: true });
  expect(errors).toEqual([new Error(message)]);
  expect(screen.getByText(message, { exact: false })).toBeVisible();
});
