/** Exercises waterfall through the public data template and the deck's click controls. */
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const fixture: DataProps<"waterfall"> = {
  template: "waterfall",
  at: 1,
  start: { label: "Open", value: 100 },
  changes: [
    { label: "Fuel", value: -60 },
    { label: "Routes", value: 40 },
    { label: "Repair", value: -25 },
  ],
  end: "Close",
  prefix: "$",
  source: "Ferry operating margin. Illustrative figures",
};

beforeEach(() => installTheme(resolveTheme()));

function show(options?: Parameters<typeof setup>[1], props?: Partial<DataProps<"waterfall">>) {
  return setup(() => <DataTemplate {...fixture} {...props} />, options);
}

function opacity(element: Element) {
  let value = 1;
  for (let part: Element | null = element; part; part = part.parentElement)
    value *= Number(getComputedStyle(part).opacity || 1);
  return value;
}

function visibleValues() {
  return screen.queryAllByRole("listitem", { hidden: true }).flatMap((item) => {
    const value = within(item).queryByText(/./);
    return value && opacity(value) > 0 ? [value.textContent] : [];
  });
}

it("holds the opening value and credit until at and reverses their entrance", async () => {
  const view = await show({ clicks: 4 }, { at: 2 });
  const credit = screen.getByText(fixture.source);
  const creditBefore = getComputedStyle(credit).transform;
  expect(visibleValues()).toEqual([]);
  expect(screen.queryByRole("img", { name: "Open, $100" })).not.toBeInTheDocument();
  await view.next();
  await tick(1.2);
  expect(visibleValues()).toEqual([]);
  await view.next();
  await tick(0.4);
  const partial = Number(visibleValues()[0]?.replace("$", ""));
  expect(partial).toBeGreaterThan(0);
  expect(partial).toBeLessThan(100);
  await tick(1);
  expect(visibleValues()).toEqual(["$100"]);
  expect(screen.getByRole("img", { name: "Open, $100" })).toBeVisible();
  expect(getComputedStyle(credit).transform).not.toBe(creditBefore);
  await view.previous();
  await tick(1.2);
  expect(visibleValues()).toEqual([]);
  expect(getComputedStyle(credit).transform).toBe(creditBefore);
});

it("counts the changes in order with overlap and without overshoot on the second beat", async () => {
  const view = await show({ click: 1 });
  await view.next();
  await tick(0.09);
  const first = Number(visibleValues()[1]?.replace("−$", ""));
  expect(first).toBeGreaterThan(0);
  expect(first).toBeLessThan(60);
  expect(visibleValues().slice(2)).toEqual([]);
  await tick(0.12);
  const [fall, rise] = visibleValues().slice(1, 3);
  expect(Number(fall?.replace("−$", ""))).toBeLessThan(60);
  expect(Number(rise?.replace("+$", ""))).toBeGreaterThan(0);
  expect(Number(rise?.replace("+$", ""))).toBeLessThan(40);
  const samples = [[first, 0, 0]];
  for (let step = 0; step < 20; step++) {
    samples.push(
      visibleValues()
        .slice(1, 4)
        .map((value) => Number(value?.replace(/^[+−]?\$/, ""))),
    );
    await tick(0.04);
  }
  for (const [index, amount] of [60, 40, 25].entries()) {
    const seen = samples.map((sample) => sample[index] ?? 0);
    expect(seen.toSorted((a, b) => a - b)).toEqual(seen);
    expect(Math.max(...seen)).toBe(amount);
  }
  expect(visibleValues()).toEqual(["$100", "−$60", "+$40", "−$25"]);
  await view.previous();
  await tick(1.2);
  expect(visibleValues()).toEqual(["$100"]);
});

it("seeks directly to finished changes with the closing total still hidden", async () => {
  await show({ click: 2 });
  expect(visibleValues()).toEqual(["$100", "−$60", "+$40", "−$25"]);
  expect(screen.queryByRole("img", { name: "Close, $55" })).not.toBeInTheDocument();
});

it("places a loss value above its column when the remaining total is only $5 of $100", async () => {
  await show({ click: 3, instant: true }, { changes: [{ label: "Fuel", value: -95 }] });
  expect(screen.getByText("−$95")).toHaveStyle({ bottom: "100%" });
});

it("keeps each sign colour and dims competing marks more than their text", async () => {
  const view = await show({ click: 2 });
  const current = () => screen.queryByRole("listitem", { current: true });
  const names = ["Open, $100", "Fuel, −$60", "Routes, +$40", "Repair, −$25", "Close, $55"];
  const parts = () => ({
    values: screen.getAllByRole("listitem").map((item) => within(item).getByText(/./)),
    marks: names.flatMap((name) => screen.queryByRole("img", { name }) ?? []),
    labels: fixture.changes.map(({ label }) => screen.getByText(label)),
  });
  const strengths = (elements: Element[]) => elements.map(opacity);
  const tokens = theme().data;
  const markBack = Number(tokens["step-back"]);
  const textBack = Number(tokens["text-step-back"]);
  const colours = [tokens.fall, ink(tokens.accent, 3), tokens.fall];
  const expectColours = () => {
    for (const [index, color] of colours.entries())
      expect(parts().marks[index + 1]).toHaveStyle({ backgroundColor: color });
  };
  expect(current()).toBeNull();
  expectColours();
  expect(strengths(parts().values)).toEqual([1, 1, 1, 1]);
  await view.next();
  await tick(0.08);
  const closing = Number(visibleValues().at(-1)?.replace("$", ""));
  expect(closing).toBeGreaterThan(0);
  expect(closing).toBeLessThan(55);
  await tick(1.12);
  expect(
    within(screen.getByRole("listitem", { current: true })).getByRole("img", {
      name: "Fuel, −$60",
    }),
  ).toBeVisible();
  expectColours();
  const { marks, values, labels } = parts();
  expect(strengths(marks)).toEqual([1, 1, markBack, markBack, 1]);
  expect(strengths(values)).toEqual([1, 1, textBack, textBack, 1]);
  expect(strengths(labels)).toEqual([1, textBack, textBack]);
  expect(visibleValues()).toEqual(["$100", "−$60", "+$40", "−$25", "$55"]);
  await view.previous();
  await tick(1.2);
  expect(current()).toBeNull();
  expectColours();
  expect(strengths(parts().values)).toEqual([1, 1, 1, 1]);
  expect(strengths(parts().marks)).toEqual([1, 1, 1, 1]);
  expect(strengths(parts().labels)).toEqual([1, 1, 1]);
  expect(visibleValues()).toEqual(["$100", "−$60", "+$40", "−$25"]);
});

it("uses the deck's accent, fall colour and step-back opacity on the focus beat", async () => {
  installTheme(resolveTheme({ data: { accent: "violet", fall: "#b91c1c", "step-back": "0.25" } }));
  const changes = [
    { label: "Fuel", value: -25 },
    { label: "Routes", value: 60 },
  ];
  const view = await show({ click: 2 }, { changes });
  await view.next();
  await tick(1.2);
  const driver = screen.getByRole("listitem", { current: true });
  expect(within(driver).getByRole("img", { name: "Routes, +$60" })).toHaveStyle({
    backgroundColor: ink("violet", 3),
    opacity: "1",
  });
  expect(screen.getByRole("img", { name: "Fuel, −$25" })).toHaveStyle({
    backgroundColor: "#b91c1c",
    opacity: "0.25",
  });
});

it("prints the finished board with localized signs before the prefix and the suffix last", async () => {
  const previous = document.documentElement.lang;
  document.documentElement.lang = "de-DE";
  onTestFinished(() => {
    document.documentElement.lang = previous;
  });
  await show(
    { click: 3, context: "print" },
    {
      start: { label: "Open", value: 1234.5 },
      changes: [
        { label: "Routes", value: 40 },
        { label: "Fuel", value: -25 },
      ],
      suffix: "k",
    },
  );
  expect(visibleValues()).toEqual(["$1.234,5k", "+$40k", "−$25k", "$1.249,5k"]);
  const driver = screen.getByRole("listitem", { current: true });
  expect(within(driver).getByRole("img", { name: "Routes, +$40k" })).toBeVisible();
  expect(screen.getByRole("img", { name: "Fuel, −$25k" })).toBeVisible();
});

it("shows a small nonzero amount in the chart as well as in its accessible label", async () => {
  await show(
    { click: 3, instant: true },
    {
      start: { label: "Open", value: 0.0000002 },
      changes: [{ label: "Fuel", value: -0.0000001 }],
      prefix: "",
    },
  );
  expect(visibleValues()).toEqual(["2E-7", "−1E-7", "1E-7"]);
  const driver = screen.getByRole("listitem", { current: true });
  expect(within(driver).getByRole("img", { name: "Fuel, −1E-7" })).toBeVisible();
});

const long = "x".repeat(9);
const seven = Array.from({ length: 7 }, () => ({ label: "Fuel", value: -1 }));

it.each<[Partial<DataProps<"waterfall">>, string]>([
  [{ at: -1, source: "" }, "waterfall at must be a nonnegative integer, got -1"],
  [{ source: "", start: { label: "", value: 0 } }, 'waterfall source must contain text, got ""'],
  [
    { source: "s".repeat(61) },
    `waterfall source must be at most 60 characters, got "${"s".repeat(61)}"`,
  ],
  [{ start: { label: " ", value: 100 } }, 'waterfall start.label must contain text, got " "'],
  [
    { start: { label: long, value: 100 } },
    `waterfall start.label must be at most 8 characters, got "${long}"`,
  ],
  ...[0, NaN].map<[Partial<DataProps<"waterfall">>, string]>((value) => [
    { start: { label: "Open", value } },
    `waterfall start.value must be a finite number above 0, got ${value}`,
  ]),
  [{ changes: [] }, "waterfall changes must have 1 to 6 entries, got []"],
  [{ changes: seven }, `waterfall changes must have 1 to 6 entries, got ${JSON.stringify(seven)}`],
  [{ changes: [{ label: "", value: 1 }] }, 'waterfall changes[0].label must contain text, got ""'],
  [
    { changes: [{ label: long, value: 1 }, ...fixture.changes.slice(1)] },
    `waterfall changes[0].label must be at most 8 characters, got "${long}"`,
  ],
  ...[0, NaN].map<[Partial<DataProps<"waterfall">>, string]>((value) => [
    { changes: [{ label: "Fuel", value }] },
    `waterfall changes[0].value must be a finite nonzero number, got ${value}`,
  ]),
  [
    { start: { label: "Open", value: 50 }, changes: [{ label: "Fuel", value: -80 }] },
    "waterfall changes[0].value must keep the running total at least 0, got -80",
  ],
  [{ end: "" }, 'waterfall end must contain text, got ""'],
  [{ end: long }, `waterfall end must be at most 8 characters, got "${long}"`],
  [{ prefix: "123456789" }, 'waterfall prefix must be at most 8 characters, got "123456789"'],
  [{ suffix: "123456789" }, 'waterfall suffix must be at most 8 characters, got "123456789"'],
])("reports the invalid prop and offending value for %j", async (props, message) => {
  const { errors } = await show({ error: true }, props);
  expect(errors).toEqual([new Error(message)]);
});

it("accepts six changes, 5-character labels, a 60-character source and 8-character affixes", async () => {
  const label = "x".repeat(5);
  const source = "s".repeat(60);
  const prefix = "p".repeat(8);
  const suffix = "s".repeat(8);
  await show(
    { click: 2, instant: true },
    {
      at: 0,
      start: { label, value: 0.5 },
      changes: Array.from({ length: 6 }, () => ({ label, value: 0.5 })),
      end: label,
      source,
      prefix,
      suffix,
    },
  );
  expect(screen.getByText(source)).toBeVisible();
  expect(screen.getAllByRole("img", { name: `${label}, +${prefix}0.5${suffix}` })).toHaveLength(6);
  expect(visibleValues().at(-1)).toBe(`${prefix}3.5${suffix}`);
});

it("accepts 10-character labels for four bands and shows the finding above the plot", async () => {
  const title = "Fuel used half the float.";
  await show(
    { click: 2, instant: true },
    {
      title,
      start: { label: "First cash", value: 100 },
      changes: [
        { label: "Fuel costs", value: -50 },
        { label: "New routes", value: 40 },
      ],
      end: "Final cash",
    },
  );
  const figure = screen.getByRole("figure", { name: title });
  expect(within(figure).getByText(title)).toBeVisible();
  expect(within(figure).getByRole("img", { name: "Fuel costs, −$50" })).toBeVisible();
  expect(screen.queryByText("20")).not.toBeInTheDocument();
});
