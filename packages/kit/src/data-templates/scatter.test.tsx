/** Scatter through the public dispatcher, with real deck navigation and a controlled clock. */
import { duration } from "@react-decks/motion";
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { accessibleText, setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const points = [
  { x: 16, y: 9, label: "Harbour" },
  { x: 2, y: 4, label: "Creek" },
  { x: 9, y: 7, label: "River" },
] as const;
const noLabels = points.map(({ x, y }) => ({ x, y }));
const oneLabel = [points[0], ...noLabels.slice(1)];
const source = "Ferry fares. Illustrative figures";
const figureName = "Scatter chart, 3 points, Distance and Fare";
const maxPoints = Array.from({ length: 40 }, (_, index) => ({
  x: index + 1,
  y: index * 2 + 3,
  label: index < 5 ? `Route ${index}`.padEnd(14, "x") : undefined,
}));

beforeEach(() => {
  installTheme(resolveTheme());
  const previous = document.documentElement.lang;
  document.documentElement.lang = "en-US";
  onTestFinished(() => {
    document.documentElement.lang = previous;
  });
});

function show(props: Partial<DataProps<"scatter">> = {}, options?: Parameters<typeof setup>[1]) {
  return setup(
    () => (
      <DataTemplate
        template="scatter"
        x="Distance"
        y="Fare"
        points={points}
        source={source}
        {...props}
      />
    ),
    options,
  );
}

const settled = () => tick(duration.base * 2 + duration.slow);
const dots = () =>
  screen
    .getAllByRole("img", { hidden: true })
    .filter((dot) => !/^Trend (rising|falling|flat)$/.test(dot.getAttribute("aria-label") ?? ""));
const opacities = () => dots().map((dot) => Number(getComputedStyle(dot).opacity || 1));
const sizes = () =>
  dots().map((dot) => Number(getComputedStyle(dot).transform.match(/scale\(([\d.]+)/)?.[1] ?? 1));
it("hides the chart before at, builds it on at and hides it again stepping back", async () => {
  const view = await show({ at: 2 }, { clicks: 4 });
  const distance = screen.getByText("Distance");
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  expect(distance).not.toBeVisible();
  await view.next();
  await settled();
  expect(distance).not.toBeVisible();
  await view.next();
  await settled();
  expect(screen.getByRole("figure", { name: figureName })).toBeVisible();
  expect(distance).toBeVisible();
  expect(opacities()).toEqual([1, 1, 1]);
  await view.previous();
  await settled();
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  expect(distance).not.toBeVisible();
  expect(sizes()).toEqual([0, 0, 0]);
});

it("builds the muted dots from left to right after the axes without overshooting", async () => {
  await show();
  await tick(duration.quick);
  expect(screen.getByText("Distance")).toBeVisible();
  expect(screen.getByText("Fare")).toBeVisible();
  expect(sizes()).toEqual([0, 0, 0]);
  const seen = [sizes()];
  for (let step = 0; step < 10; step++) {
    await tick(duration.quick / 2);
    seen.push(sizes());
  }
  expect(seen[1]?.filter((size) => size > 0)).toHaveLength(1);
  expect(seen[1]?.[1]).toBeGreaterThan(0);
  expect(seen[1]?.[1]).toBeLessThan(1);
  for (const [right, left, middle] of seen) {
    expect(left).toBeGreaterThanOrEqual(middle ?? Number.NaN);
    expect(middle).toBeGreaterThanOrEqual(right ?? Number.NaN);
  }
  for (const index of points.keys()) {
    const values = seen.map((pose) => pose[index] ?? Number.NaN);
    expect(values).toEqual(values.toSorted((a, b) => a - b));
  }
  expect(seen.at(-1)).toEqual([1, 1, 1]);
  for (const dot of screen.getAllByRole("img"))
    expect(dot).toHaveStyle({ backgroundColor: theme().data.mark });
});

it("names the one labelled point and dims the other two on the second beat, then reverses", async () => {
  const view = await show({ points: oneLabel, at: 1 });
  await view.next();
  await settled();
  const name = screen.getByText("Harbour");
  const dot = screen.getByRole("img", { name: "Harbour: Distance 16, Fare 9" });
  expect(screen.getAllByRole("img")).toEqual([dot]);
  expect(dot).toHaveStyle({ backgroundColor: theme().data.mark });
  expect(dot).not.toHaveAttribute("aria-current");
  expect(name).not.toBeVisible();
  expect(screen.queryByTitle("Chart lines")).not.toBeInTheDocument();
  await view.next();
  await settled();
  expect(opacities()).toEqual([1, 0.45, 0.45]);
  expect(screen.getAllByRole("img", { current: true })).toEqual([dot]);
  expect(dot).toHaveStyle({ backgroundColor: ink(theme().data.accent, 3) });
  expect(name).toBeVisible();
  expect(accessibleText(screen.getByRole("figure"))).not.toContain("Harbour");
  await view.previous();
  await settled();
  expect(opacities()).toEqual([1, 1, 1]);
  expect(dot).toHaveStyle({ backgroundColor: theme().data.mark });
  expect(dot).not.toHaveAttribute("aria-current");
  expect(name).not.toBeVisible();
});

it.each([
  ["rising", noLabels],
  ["falling", noLabels.map(({ x, y }) => ({ x, y: -y }))],
  ["flat", noLabels.map(({ x }) => ({ x, y: x === 9 ? 1 : 2 }))],
] as const)("reveals and announces a %s trend on the focus beat", async (direction, samples) => {
  const view = await show({ points: samples, trend: true });
  await settled();
  const name = `Trend ${direction}`;
  expect(screen.queryByRole("img", { name })).not.toBeInTheDocument();
  const svg = screen.getByTitle("Chart lines").closest("svg");
  const layer = svg?.parentElement;
  if (!layer) throw new Error("Missing trend wipe layer");
  const wipe = () => Number(getComputedStyle(layer).getPropertyValue("--line-wipe"));
  expect(wipe()).toBe(0);
  await view.next();
  await tick(duration.slow / 2);
  expect(wipe()).toBeGreaterThan(0);
  expect(wipe()).toBeLessThan(1);
  await tick(duration.slow / 2);
  expect(wipe()).toBe(1);
  expect(screen.getByRole("img", { name })).toBeVisible();
  expect(svg?.querySelector("line")).toHaveStyle({ stroke: ink(theme().data.accent, 3) });
  expect(opacities()).toEqual([0.45, 0.45, 0.45]);
  await view.previous();
  await settled();
  expect(wipe()).toBe(0);
  expect(screen.queryByRole("img", { name })).not.toBeInTheDocument();
  expect(opacities()).toEqual([1, 1, 1]);
});

it("accents the named point, keeps the trend neutral and dims other dots using the theme", async () => {
  const value = "#cfcac4";
  installTheme(resolveTheme({ data: { accent: "violet", value, "step-back": "0.25" } }));
  await show({ points: oneLabel, trend: true }, { click: 1, instant: true });
  expect(screen.getByRole("img", { current: true })).toHaveStyle({
    backgroundColor: ink("violet", 3),
  });
  expect(screen.getByText("Harbour")).toHaveStyle({ color: ink("violet", 3) });
  const trend = screen.getByTitle("Chart lines").closest("svg")?.querySelector("line");
  expect(trend).toHaveStyle({ stroke: value });
  expect(opacities()).toEqual([1, 0.25, 0.25]);
});

it("shows the finished plot in print with the finding as the figure's name", async () => {
  const title = "Longer ferry routes usually cost more.";
  await show({ at: 1, title, points: oneLabel, trend: true }, { context: "print", click: 2 });
  const figure = screen.getByRole("figure", { name: title });
  expect(within(figure).getByText(title)).toBeVisible();
  expect(within(figure).getByText(source)).toBeVisible();
  expect(within(figure).getByText("Harbour")).toBeVisible();
  expect(within(figure).getByRole("img", { current: true })).toHaveAccessibleName(
    "Harbour: Distance 16, Fare 9",
  );
  const layer = within(figure).getByTitle("Chart lines").closest("svg")?.parentElement;
  if (!layer) throw new Error("Missing trend wipe layer in print");
  expect(getComputedStyle(layer).getPropertyValue("--line-wipe")).toBe("1");
});

it("localises signed axis bounds and names each measure at the point's own precision", async () => {
  document.documentElement.lang = "de-DE";
  const negative = [
    { x: -1234.5, y: -52.1 },
    { x: -1234.23, y: -52.04, label: "Creek" },
    { x: -1234.1, y: -51.9 },
  ];
  await show({ points: negative }, { click: 1, instant: true });
  for (const tick of ["−1.234,5", "−52,1", "−1.234,1", "−51,9"])
    expect(screen.getByText(tick)).toBeVisible();
  expect(screen.queryByText("−1.234,2")).not.toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Creek: Distance −1.234,23, Fare −52,04" })).toBeVisible();
});

it("prints distinct bounds for tight fractional axes", async () => {
  const fractions = [
    { x: 1.0012, y: 0.0022 },
    { x: 1.0027, y: 0.0033, label: "Middle" },
    { x: 1.0041, y: 0.0038 },
  ];
  await show({ points: fractions }, { click: 1, instant: true });
  for (const tick of ["1.001", "1.0045", "0.002", "0.004"])
    expect(screen.getByText(tick)).toBeVisible();
  expect(screen.getByRole("img", { name: "Middle: Distance 1, Fare 3.3E-3" })).toBeVisible();
});

it("builds 40 points in one bounded spread and focuses the five longest valid names", async () => {
  const x = "Route distance in meters";
  const y = "Passenger fare in pounds";
  const view = await show({ x, y, points: maxPoints, trend: true });
  await settled();
  expect(sizes()).toEqual(maxPoints.map(() => 1));
  expect(opacities()).toEqual(maxPoints.map(() => 1));
  await view.next();
  await settled();
  expect(
    screen.getByRole("figure", { name: `Scatter chart, 40 points, ${x} and ${y}` }),
  ).toBeVisible();
  expect(screen.getAllByRole("img", { current: true })).toHaveLength(5);
  expect(opacities()).toHaveLength(40);
  for (const point of maxPoints.slice(0, 5)) {
    expect(
      screen.getByRole("img", { name: `${point.label}: ${x} ${point.x}, ${y} ${point.y}` }),
    ).toBeVisible();
  }
});

const longAxis = "x".repeat(25);
const longLabel = "x".repeat(15);
const missingPoint = [...points];
delete missingPoint[1];
const nullPoint = Object.defineProperty([...points], "1", { value: null });
const pointError = "points[1] must be a point with finite x and y, got";
const constantX = points.map((point) => ({ ...point, x: -2 }));
const constantY = points.map((point) => ({ ...point, y: -3 }));
const invalidTrend = Object.defineProperty({ trend: true }, "trend", { value: "yes" });

it.each<[string, Partial<DataProps<"scatter">>, string]>([
  ["a blank x title", { x: " " }, 'x must contain text, got " "'],
  ["a long x title", { x: longAxis }, `x must be at most 24 characters, got "${longAxis}"`],
  ["a blank y title", { y: "" }, 'y must contain text, got ""'],
  ["a long y title", { y: longAxis }, `y must be at most 24 characters, got "${longAxis}"`],
  ["two points", { points: points.slice(0, 2) }, "points must have 3 to 40 entries, got 2 entries"],
  [
    "41 points",
    { points: [...maxPoints, points[0]] },
    "points must have 3 to 40 entries, got 41 entries",
  ],
  ["a missing point", { points: missingPoint }, `${pointError} undefined`],
  ["a null point", { points: nullPoint }, `${pointError} null`],
  [
    "a nonfinite x",
    { points: [{ ...points[0], x: NaN }, ...points.slice(1)] },
    "points[0].x must be a finite number, got NaN",
  ],
  [
    "a nonfinite y",
    { points: [{ ...points[0], y: Infinity }, ...points.slice(1)] },
    "points[0].y must be a finite number, got Infinity",
  ],
  [
    "a blank point label",
    { points: [{ ...points[0], label: "" }, ...points.slice(1)] },
    'points[0].label must contain text, got ""',
  ],
  [
    "a long point label",
    { points: [{ ...points[0], label: longLabel }, ...points.slice(1)] },
    `points[0].label must be at most 14 characters, got "${longLabel}"`,
  ],
  [
    "six labels",
    { points: [...maxPoints.slice(0, 5), points[0]] },
    "points must have at most 5 labels, got 6",
  ],
  ["a nonboolean trend", invalidTrend, 'trend must be a boolean, got "yes"'],
  ["constant x", { points: constantX }, "points must have at least two distinct x values, got -2"],
  [
    "constant y",
    { points: constantY, trend: true },
    "points must have at least two distinct y values, got -3",
  ],
  [
    "neither a trend nor a label",
    { points: noLabels },
    "trend must be true or a point must have a label (otherwise beat 2 would show nothing), got false",
  ],
])("names the invalid input for %s", async (_case, props, message) => {
  const { errors } = await show(props, { error: true });
  expect(errors).toEqual([new Error(`scatter ${message}`)]);
});
