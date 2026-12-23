/** Progress to a goal through the public template and real deck clicks. */
import { duration } from "@react-decks/motion";
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { accessibleText, setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const fixture: DataProps<"progress-goal"> = {
  template: "progress-goal",
  label: "Trips",
  source: "Harbour log. Illustrative figures",
  value: 84,
  goal: 100,
};

beforeEach(() => {
  installTheme(resolveTheme());
  const locale = document.documentElement.lang;
  document.documentElement.lang = "en-US";
  onTestFinished(() => {
    document.documentElement.lang = locale;
  });
});

function show(props?: Partial<DataProps<"progress-goal">>, options?: Parameters<typeof setup>[1]) {
  return setup(() => <DataTemplate {...fixture} {...props} />, options);
}

function fill() {
  const segment = screen.getByRole("img", { hidden: true }).firstElementChild;
  if (!segment) throw new Error("The track has no fill");
  return segment;
}

function fillPercent() {
  return Number.parseFloat(getComputedStyle(fill()).width);
}

function goalTick() {
  const line = screen.getByTitle("Chart lines").parentElement?.getElementsByTagName("line").item(0);
  if (!line) throw new Error("The track has no goal tick");
  return line;
}

it("builds on the specified click, reverses to the hidden pose and builds again", async () => {
  const title = "Ferries reached 84% of their trip target.";
  const view = await show({ at: 2, title });
  const expectHidden = () => {
    expect(screen.queryByRole("figure")).not.toBeInTheDocument();
    expect(screen.getByText("Goal 100")).not.toBeVisible();
    expect(screen.getByText("0% of goal")).not.toBeVisible();
    expect(fillPercent()).toBe(0);
  };
  expectHidden();
  await view.next();
  expectHidden();
  await view.next();
  await tick(duration.base + 2 * duration.slow);
  expect(screen.getByRole("figure", { name: title })).toBeVisible();
  expect(screen.getByText(fixture.source)).toBeVisible();
  expect(screen.getByText("Goal 100")).toBeVisible();
  expect(screen.getByText("84% of goal")).toBeVisible();
  await view.previous();
  await tick(duration.base / 2);
  expect(fillPercent()).toBeGreaterThan(0);
  expect(fillPercent()).toBeLessThan(84);
  await tick(duration.base + 2 * duration.slow);
  expectHidden();
  await view.next();
  await tick(duration.base + 2 * duration.slow);
  expect(fillPercent()).toBe(84);
  expect(screen.getByText("84% of goal")).toBeVisible();
});

it("reveals the goal before the fill and counts up with it without overshooting", async () => {
  await show();
  const caption = screen.getByText("Goal 100");
  const marker = goalTick();
  await tick(duration.quick);
  expect(caption).toBeVisible();
  expect(marker).toBeVisible();
  expect(fillPercent()).toBe(0);
  const amounts = [];
  const widths = [];
  for (let i = 0; i < 9; i++) {
    await tick(duration.slow / 5);
    const amount = Number(screen.getByText(/^\d+$/).textContent);
    const percent = Number(screen.getByText(/% of goal$/).textContent?.split("%")[0]);
    const width = fillPercent();
    expect(percent).toBe(amount);
    expect(Math.round(width)).toBe(amount);
    amounts.push(amount);
    widths.push(width);
  }
  expect(amounts.some((amount) => amount > 0 && amount < 84)).toBe(true);
  expect(amounts).toEqual(amounts.toSorted((a, b) => a - b));
  expect(widths).toEqual(widths.toSorted((a, b) => a - b));
  expect(amounts.at(-1)).toBe(84);
  expect(widths.at(-1)).toBe(84);
});

it("keeps the readout below 100% until the fill reaches the goal", async () => {
  await show({ value: 100 });
  const widths = [];
  for (let i = 0; i < 40; i++) {
    await tick(duration.base / 10);
    const width = fillPercent();
    widths.push(width);
    expect(width).toBeLessThanOrEqual(100);
    if (width < 100) {
      expect(screen.queryByText("100% of goal")).toBeNull();
      expect(screen.queryByText("100")).toBeNull();
    }
  }
  expect(widths.some((width) => width >= 99.5 && width < 100)).toBe(true);
  expect(screen.getByText("100% of goal")).toBeVisible();
});

it.each([
  [0, 0, "100%", "0%"],
  [84, 84, "100%", "84%"],
  [100, 100, "100%", "100%"],
  [125, 100, "80%", "125%"],
] as const)(
  "aligns the fill and goal marker for %s of 100",
  async (value, width, marker, percent) => {
    await show({ value }, { instant: true });
    expect(fillPercent()).toBe(width);
    expect(screen.getByText("Goal 100")).toHaveStyle({ left: marker });
    expect(goalTick()).toHaveAttribute("x1", marker.slice(0, -1));
    expect(goalTick()).toHaveAttribute("x2", marker.slice(0, -1));
    expect(screen.getByText(`${percent} of goal`)).toBeVisible();
    expect(
      screen.getByRole("img", { name: `Trips: ${value} of 100 goal, ${percent}` }),
    ).toBeVisible();
  },
);

it("uses the deck's accent for the fill on both sides of the goal", async () => {
  installTheme(resolveTheme({ data: { accent: "violet" } }));
  const view = await show({ value: 112 });
  await tick(duration.quick * 2 + duration.slow / 10);
  expect(fillPercent()).toBeGreaterThan(0);
  expect(fillPercent()).toBeLessThan((100 / 112) * 100);
  const namedResult = () => screen.getByRole("img", { name: "Trips: 112 of 100 goal, 112%" });
  expect(namedResult()).toBeVisible();
  expect(fill()).toHaveStyle({ backgroundColor: ink("violet", 3) });
  await tick(duration.long);
  expect(namedResult()).toHaveStyle({ opacity: 1 });
  expect(fill()).toHaveStyle({ backgroundColor: ink("violet", 3) });
  expect(fillPercent()).toBe(100);
  expect(screen.getByText("112% of goal")).toBeVisible();
  await view.next();
  expect(screen.getByText("112% of goal")).toBeVisible();
});

it("seeks to the finished mark when opened directly at its click", async () => {
  await show({ at: 1 }, { click: 1 });
  expect(fillPercent()).toBe(84);
  expect(screen.getByText("84% of goal")).toBeVisible();
});

it("shows the exact decimal value and whole percent immediately in print", async () => {
  await show({ at: 1, value: 84.25 }, { click: 1, context: "print" });
  expect(screen.getByText("84.25")).toBeVisible();
  expect(screen.getByText("84% of goal")).toBeVisible();
  expect(fillPercent()).toBe(84.25);
});

it.each([
  [1.15, 2, "58%"],
  [0.15, 0.4, "38%"],
] as const)("rounds the half percentage point up for %s of %s", async (value, goal, percent) => {
  await show({ value, goal }, { instant: true });
  expect(screen.getByText(`${percent} of goal`)).toBeVisible();
  expect(
    screen.getByRole("img", { name: `Trips: ${value} of ${goal} goal, ${percent}` }),
  ).toBeVisible();
});

it.each([
  [99.6, "99%"],
  [0.4, "1%"],
] as const)(
  "keeps the percentage away from false endpoints for %s of 100",
  async (value, percent) => {
    await show({ value }, { instant: true });
    expect(screen.getByText(`${percent} of goal`)).toBeVisible();
    expect(
      screen.getByRole("img", { name: `Trips: ${value} of 100 goal, ${percent}` }),
    ).toBeVisible();
  },
);

it("shares the locale and affixes between the value, target and single accessible mark", async () => {
  document.documentElement.lang = "de-DE";
  await show(
    { value: 1_680_000.5, goal: 2_000_000, prefix: "$", suffix: " USD" },
    { instant: true },
  );
  expect(screen.getByText("$1.680.000,5 USD")).toBeVisible();
  expect(screen.getByText("Goal $2.000.000 USD")).toBeVisible();
  expect(screen.getByText("84 % of goal")).toBeVisible();
  const figure = screen.getByRole("figure", { name: "Progress toward a goal" });
  const mark = within(figure).getByRole("img", {
    name: "Trips: $1.680.000,5 USD of $2.000.000 USD goal, 84\u00a0%",
  });
  expect(within(figure).getAllByRole("img")).toEqual([mark]);
  expect(accessibleText(figure)).toBe(fixture.source);
  expect(within(figure).queryByRole("list")).not.toBeInTheDocument();
});

it.each([
  [{ label: " " }, 'progress-goal label must contain text, got " "'],
  [
    { label: "x".repeat(25), value: -1, goal: 0 },
    `progress-goal label must be at most 24 characters, got "${"x".repeat(25)}"`,
  ],
  [{ value: -1, goal: 0 }, "progress-goal value must be a finite number of at least 0, got -1"],
  [{ value: Number.NaN }, "progress-goal value must be a finite number of at least 0, got NaN"],
  [
    { value: Number.POSITIVE_INFINITY },
    "progress-goal value must be a finite number of at least 0, got Infinity",
  ],
  [{ goal: 0 }, "progress-goal goal must be a finite number above 0, got 0"],
  [{ goal: -1 }, "progress-goal goal must be a finite number above 0, got -1"],
  [
    { goal: Number.POSITIVE_INFINITY },
    "progress-goal goal must be a finite number above 0, got Infinity",
  ],
] as const)("names the invalid progress-goal prop for %j", async (props, message) => {
  const { errors } = await show(props, { error: true });
  expect(errors).toEqual([new Error(message)]);
});

it("accepts a 24-character label and a positive fractional goal", async () => {
  const label = "Gross ticket revenue USD";
  await show({ label, value: 0, goal: 0.01 }, { instant: true });
  expect(screen.getByRole("img", { name: `${label}: 0 of 0.01 goal, 0%` })).toBeVisible();
});
