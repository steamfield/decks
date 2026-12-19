/** A line trend's `compare`: the emphasis beat that shows two named points and their difference. */
import { duration } from "@react-decks/motion";
import { screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup, tick } from "../kit.test-support";
import { installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const x = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
const harbour = { label: "Harbour", values: [10, 18, 50, 50, 46, 42] };
const river = { label: "River", values: [0, 14, 21, 27, 31, 35] };
const canal = { label: "Canal", values: [5, 6, 7, 8, 9, 10] };
const source = "Monthly ferry boardings (000s). Illustrative figures";
const juneGap = { from: { series: "Harbour", x: "Jun" }, to: { series: "River", x: "Jun" } };
const harbourFall = { from: { series: "Harbour", x: "Apr" }, to: { series: "Harbour", x: "Jun" } };

beforeEach(() => installTheme(resolveTheme()));

function show(props: Partial<DataProps<"line-trend">>, options?: Parameters<typeof setup>[1]) {
  return setup(
    () => (
      <DataTemplate
        template="line-trend"
        x={x}
        series={[harbour, river]}
        suffix="k"
        source={source}
        {...props}
      />
    ),
    options,
  );
}

const clear = () => tick(duration.base + duration.slow + duration.quick);
const comparison = (name: string) => screen.queryByRole("img", { name });
const current = () => screen.queryAllByRole("img", { current: true });
const row = (name: string) => screen.getByRole("img", { name });

it("shows the gap between two series at one x on the click after the arrival, and hides it on Back", async () => {
  const view = await show({ build: "focus", compare: juneGap }, { clicks: 1 });
  await clear();
  const name = "Jun, Harbour 42k and River 35k: 7k gap";
  expect(screen.getByText("Harbour")).toBeVisible();
  expect(screen.getByText("River")).toBeVisible();
  expect(screen.getByText("7k gap")).not.toBeVisible();
  expect(comparison(name)).toBeNull();
  expect(current()).toEqual([]);
  await view.next();
  await clear();
  expect(comparison(name)).toBeVisible();
  for (const text of ["Harbour 42k", "7k gap", "River 35k"])
    expect(screen.getByText(text)).toBeVisible();
  expect(current()).toEqual([row("Harbour: 10k to 42k"), row("River: 0k to 35k")]);
  expect(row("River: 0k to 35k")).toHaveStyle({ opacity: "1" });
  await view.previous();
  await clear();
  expect(comparison(name)).toBeNull();
  expect(screen.getByText("7k gap")).not.toBeVisible();
  expect(current()).toEqual([]);
});

it("holds a change along one series back until every series is drawn in steps", async () => {
  const view = await show({ compare: harbourFall }, { clicks: 2 });
  await clear();
  const name = "Harbour, Apr 50k to Jun 42k: −8k";
  expect(screen.getByText("−8k")).not.toBeVisible();
  await view.next();
  await clear();
  expect(screen.getByText("River")).toBeVisible();
  expect(screen.getByText("−8k")).not.toBeVisible();
  expect(comparison(name)).toBeNull();
  await view.next();
  await clear();
  expect(comparison(name)).toBeVisible();
  for (const text of ["Apr 50k", "Jun 42k", "−8k"]) expect(screen.getByText(text)).toBeVisible();
  expect(current()).toEqual([row("Harbour: 10k to 42k")]);
});

it("steps back every series the change does not run along", async () => {
  await show({ compare: harbourFall }, { click: 2, clicks: 2, instant: true });
  const { data } = theme();
  expect(row("Harbour: 10k to 42k")).toHaveStyle({ opacity: "1" });
  expect(row("River: 0k to 35k")).toHaveStyle({ opacity: data["step-back"] });
  expect(screen.getByText("River").parentElement).toHaveStyle({
    opacity: data["text-step-back"],
  });
  expect(screen.getByText("Harbour").parentElement).toHaveStyle({ opacity: "1" });
  // The points carry the values, so the end label prints no value of its own.
  expect(screen.queryByText("42k")).toBeNull();
});

it("keeps both compared series forward and steps back a third", async () => {
  await show(
    { series: [harbour, canal, river], compare: juneGap, build: "focus" },
    { click: 1, clicks: 1, instant: true },
  );
  const { data } = theme();
  expect(current()).toEqual([row("Harbour: 10k to 42k"), row("River: 0k to 35k")]);
  expect(row("Canal: 5k to 10k")).toHaveStyle({ opacity: data["step-back"] });
  expect(row("River: 0k to 35k")).toHaveStyle({ opacity: "1" });
});

it("prints a tie on one series as no change and still marks both points", async () => {
  const flat = { label: "Harbour", values: [10, 30, 30, 30, 30, 30] };
  const compare = { from: { series: "Harbour", x: "Feb" }, to: { series: "Harbour", x: "Jun" } };
  await show(
    { series: [flat], compare, build: "together" },
    { click: 0, clicks: 0, instant: true },
  );
  expect(comparison("Harbour, Feb 30k to Jun 30k: No change")).toBeVisible();
  expect(screen.getByText("Feb 30k")).toBeVisible();
  expect(screen.getByText("Jun 30k")).toBeVisible();
});

it("shows the comparison and the takeaway in the print view at the emphasis click", async () => {
  const takeaway = "Harbour led River by 7,000 boardings in June.";
  await show(
    { build: "focus", compare: juneGap, title: "Harbour peaked in spring.", takeaway },
    { context: "print", click: 1, clicks: 1 },
  );
  expect(screen.getByRole("figure", { name: takeaway })).toBeInTheDocument();
  expect(screen.getByText("7k gap")).toBeVisible();
});

const diagonal = { from: { series: "Harbour", x: "Apr" }, to: { series: "River", x: "Jun" } };
const same = { from: { series: "Harbour", x: "Jun" }, to: { series: "Harbour", x: "Jun" } };

it.each<[string, Partial<DataProps<"line-trend">>, string]>([
  [
    "a build that is not a mode",
    { build: "fast" as "focus" },
    'build must be one of steps, focus, together, got "fast"',
  ],
  [
    "a compare that is not an object",
    { compare: "Harbour" as unknown as typeof juneGap },
    'compare must be an object with from and to points, got "Harbour"',
  ],
  [
    "a missing from point",
    { compare: { to: juneGap.to } as typeof juneGap },
    "compare.from must be a point with a series and an x label, got undefined",
  ],
  [
    "a missing to point",
    { compare: { from: juneGap.from } as typeof juneGap },
    "compare.to must be a point with a series and an x label, got undefined",
  ],
  [
    "an absent series",
    { compare: { ...juneGap, to: { series: "Ferry", x: "Jun" } } },
    'compare.to.series must be one of "Harbour", "River", got "Ferry"',
  ],
  [
    "an absent x label",
    { compare: { ...harbourFall, from: { series: "Harbour", x: "Dec" } } },
    'compare.from.x must be one of "Jan", "Feb", "Mar", "Apr", "May", "Jun", got "Dec"',
  ],
  [
    "a series label two series share",
    { series: [harbour, { ...river, label: "Harbour" }], compare: harbourFall },
    'compare.from.series must name one series, but "Harbour" labels 2 entries; rename one',
  ],
  [
    "an x label two categories share",
    {
      x: ["Jan", "Jan", "Mar", "Apr", "May", "Jun"],
      compare: { ...harbourFall, from: { series: "Harbour", x: "Jan" } },
    },
    'compare.from.x must name one x label, but "Jan" labels 2 entries; rename one',
  ],
  [
    "the same point twice",
    { compare: same },
    `compare must name two different points, got ${JSON.stringify(same)}`,
  ],
  [
    "two series at two x labels",
    { compare: diagonal },
    `compare must be one series at two x labels, or two series at one x label, got ${JSON.stringify(diagonal)}`,
  ],
  [
    "compare with focus",
    { compare: juneGap, focus: 1 },
    "focus must be left out when compare is set, got 1",
  ],
  [
    "compare with focus 0",
    { compare: juneGap, focus: 0 },
    "focus must be left out when compare is set, got 0",
  ],
  [
    "a takeaway over 70 characters",
    { takeaway: "t".repeat(71) },
    `takeaway must be at most 70 characters, got "${"t".repeat(71)}"`,
  ],
])("names the problem with %s", async (_, props, message) => {
  const { errors } = await show(props, { error: true });
  expect(errors).toEqual([new Error(`line-trend ${message}`)]);
});
