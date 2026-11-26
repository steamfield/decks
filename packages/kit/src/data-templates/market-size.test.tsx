/** Nested markets exercised through the public data template and a real deck. */
import { duration } from "@react-decks/motion";
import { isInaccessible, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const markets = [
  { label: "All travel", value: 800 },
  { label: "Water travel", value: 200 },
  { label: "Ferries", value: 20 },
] as const;
const source = "Annual travel survey. Illustrative figures";

beforeEach(() => {
  installTheme(resolveTheme());
  const lang = document.documentElement.lang;
  document.documentElement.lang = "en-US";
  onTestFinished(() => {
    document.documentElement.lang = lang;
  });
});

function show(props?: Partial<DataProps<"market-size">>, options?: Parameters<typeof setup>[1]) {
  return setup(
    () => (
      <DataTemplate template="market-size" at={1} markets={markets} source={source} {...props} />
    ),
    options,
  );
}

const marks = () => screen.queryAllByRole("img");
const current = () => screen.queryAllByRole("img", { current: true });
function opacity(element: Element) {
  let result = 1;
  for (let part: Element | null = element; part; part = part.parentElement)
    result *= Number(getComputedStyle(part).opacity || 1);
  return result;
}

function diameter(mark: Element) {
  const circle = mark.parentElement;
  if (!circle) throw new Error(`No circle for ${mark.getAttribute("aria-label")}`);
  // jsdom reports the declared height. The square aspect ratio makes it the diameter.
  return Number.parseFloat(getComputedStyle(circle).height);
}

it("hides the chart until at and reveals one market per click in both directions", async () => {
  const title = "Ferries are a small share of all travel.";
  const view = await show({ title, at: 2 }, { clicks: 4, instant: true });
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  await view.next();
  expect(marks()).toEqual([]);
  await view.next();
  const figure = screen.getByRole("figure", { name: title });
  expect(within(figure).getByText(source)).toBeVisible();
  const firstValue = within(figure).getByText("800");
  expect(firstValue).toBeVisible();
  expect(marks()).toEqual([screen.getByRole("img", { name: "All travel: 800" })]);
  await view.next();
  expect(marks()).toHaveLength(2);
  expect(screen.getByRole("img", { name: "Water travel: 200" })).toBeVisible();
  await view.next();
  expect(marks()).toHaveLength(3);
  expect(screen.getByRole("img", { name: "Ferries: 20", current: true })).toBeVisible();
  await view.previous();
  expect(screen.queryByRole("img", { name: "Ferries: 20" })).not.toBeInTheDocument();
  await view.previous();
  expect(marks()).toEqual([screen.getByRole("img", { name: "All travel: 800" })]);
  await view.previous();
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  expect(firstValue).not.toBeVisible();
});

it("starts after the frame and counts in step with the growing area without overshoot", async () => {
  const view = await show({ at: 0 });
  const visibleMarkValue = () => {
    const list = screen.getByRole("list");
    const item = within(list).getAllByRole("listitem").at(-1);
    if (!item) throw new Error("No market for the active click");
    return within(item).getByText(/^\d+$/);
  };
  await tick(duration.base);
  expect(visibleMarkValue()).not.toBeVisible();

  for (const [index, { label, value }] of markets.entries()) {
    if (index > 0) await view.next();
    const mark = screen.getByRole("img", { name: `${label}: ${value}` });
    const counter = visibleMarkValue();
    await tick(duration.base / 10);
    expect(counter).toBeVisible();
    expect(screen.getByText(label)).not.toBeVisible();
    const first = Number(counter.textContent);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(value);
    const counts = [first];
    const diameters = [diameter(mark)];
    for (let frame = 0; frame < 10; frame++) {
      await tick(duration.base / 10);
      counts.push(Number(counter.textContent));
      diameters.push(diameter(mark));
    }
    const finalDiameter = diameter(mark);
    expect(finalDiameter).toBeGreaterThan(0);
    expect(counts).toEqual(counts.toSorted((a, b) => a - b));
    expect(counts.at(-1)).toBe(value);
    expect(diameters.map((width) => Math.round(value * (width / finalDiameter) ** 2))).toEqual(
      counts,
    );
    await tick(duration.slow);
    expect(screen.getByText(label)).toBeVisible();
  }
});

it("lands the accent and current state with the last market and restores earlier text on reverse", async () => {
  const view = await show({ accent: "violet" }, { click: 2 });
  const first = screen.getByRole("img", { name: "All travel: 800" });
  const earlierText = screen.getByText("All travel");
  expect(first).toHaveStyle({ backgroundColor: theme().data.mark, opacity: 0.4 });
  expect(earlierText).toBeVisible();
  expect(opacity(earlierText)).toBe(1);
  expect(current()).toEqual([]);
  await view.next();
  await tick(duration.base / 10);
  expect(current()).toEqual([]);
  await tick(1.2);
  const focus = screen.getByRole("img", { name: "Ferries: 20", current: true });
  expect(focus).toHaveStyle({ backgroundColor: ink("violet", 3), opacity: 1 });
  expect(earlierText).toBeVisible();
  expect(opacity(earlierText)).toBe(0.6);
  await view.previous();
  await tick(1.2);
  expect(current()).toEqual([]);
  expect(opacity(earlierText)).toBe(1);
  expect(screen.getByText("Ferries")).not.toBeVisible();
});

it("uses the installed accent and step-back opacity on a two-market chart", async () => {
  installTheme(resolveTheme({ data: { accent: "violet", "step-back": "0.25" } }));
  await show({ markets: markets.slice(0, 2) }, { click: 2, instant: true });
  const figure = screen.getByRole("figure", { name: "Market size chart, 2 nested markets" });
  const earlier = within(figure).getByRole("img", { name: "All travel: 800" });
  const last = within(figure).getByRole("img", { name: "Water travel: 200", current: true });
  expect(marks()).toEqual([earlier, last]);
  expect(opacity(earlier)).toBe(0.25);
  expect(last).toHaveStyle({ backgroundColor: ink("violet", 3), opacity: 1 });
});

it("seeks to the first market on reload without showing the later markets or the accent", async () => {
  await show(undefined, { click: 1 });
  const first = screen.getByRole("img", { name: "All travel: 800" });
  expect(marks()).toEqual([first]);
  expect(first).toHaveStyle({ backgroundColor: theme().data.mark });
  expect(screen.getByText("800")).toBeVisible();
  expect(screen.getByText("Water travel")).not.toBeVisible();
  expect(current()).toEqual([]);
});

it("keeps a positive focus diameter even when its top rounds to the baseline", async () => {
  await show(
    {
      markets: [
        { label: "All", value: 1 },
        { label: "Small", value: 1e-34 },
      ],
    },
    { click: 2, instant: true },
  );
  expect(
    diameter(screen.getByRole("img", { name: "Small: 1E-34", current: true })),
  ).toBeGreaterThan(0);
});

it("prints all markets and names them with the localized affixed values", async () => {
  document.documentElement.lang = "de-DE";
  await show(
    {
      markets: [{ label: "All travel", value: 1234.5 }, ...markets.slice(1)],
      prefix: "€",
      suffix: "k",
    },
    { click: 3, context: "print" },
  );
  expect(marks()).toEqual([
    screen.getByRole("img", { name: "All travel: €1.234,5k" }),
    screen.getByRole("img", { name: "Water travel: €200k" }),
    screen.getByRole("img", { name: "Ferries: €20k", current: true }),
  ]);
  for (const text of ["€1.234,5k", "€200k", "€20k", ...markets.map(({ label }) => label)]) {
    const duplicate = screen.getByText(text);
    expect(duplicate).toBeVisible();
    expect(isInaccessible(duplicate)).toBe(true);
  }
});

it("accepts three markets with twenty-character labels", async () => {
  const longest = markets.map(({ value }, index) => ({
    value,
    label: String(index).padEnd(20, "W"),
  }));
  await show({ markets: longest }, { click: 3, instant: true });
  expect(marks()).toHaveLength(3);
  for (const { label } of longest) expect(screen.getByText(label)).toBeVisible();
});

it.each([
  [markets.slice(0, 1), "market-size markets must have 2 to 3 entries, got 1 entry"],
  [
    [...markets, { label: "Extras", value: 1 }],
    "market-size markets must have 2 to 3 entries, got 4 entries",
  ],
  [
    [markets[0], { label: " ", value: 50 }],
    'market-size markets[1].label must contain text, got " "',
  ],
  [
    [markets[0], { label: "x".repeat(21), value: 50 }],
    `market-size markets[1].label must be at most 20 characters, got "${"x".repeat(21)}"`,
  ],
  [
    [markets[0], { label: "Ferries", value: 0 }],
    "market-size markets[1].value must be a finite number above 0, got 0",
  ],
  [
    [markets[0], { label: "Ferries", value: -1 }],
    "market-size markets[1].value must be a finite number above 0, got -1",
  ],
  [
    [markets[0], { label: "Ferries", value: Infinity }],
    "market-size markets[1].value must be a finite number above 0, got Infinity",
  ],
  [
    [markets[0], { label: "Ferries", value: NaN }],
    "market-size markets[1].value must be a finite number above 0, got NaN",
  ],
  [
    [markets[0], { label: "Ferries", value: 800 }],
    'market-size markets[1].value for "Ferries" must be smaller than the previous market, got 800',
  ],
  [
    [markets[0], markets[1], { label: "Ferries", value: 201 }],
    'market-size markets[2].value for "Ferries" must be smaller than the previous market, got 201',
  ],
] as const)("names the validation failure for %j", async (invalid, message) => {
  const { errors } = await show({ markets: invalid }, { error: true });
  expect(errors).toEqual([new Error(message)]);
});
