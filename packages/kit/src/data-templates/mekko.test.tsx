/** A Mekko chart through the dispatcher, with deck clicks and a controlled GSAP clock. */
import { duration } from "@react-decks/motion";
import { screen } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const harbor = { label: "Harbor", values: [17, 33] };
const river = { label: "River", values: [10, 15] };
const fixture: DataProps<"mekko"> = {
  template: "mekko",
  source: "Harbor ferry trips. Illustrative figures",
  segments: ["Day", "Night"],
  columns: [harbor, river],
  focus: { column: 0, segment: 0 },
};

beforeEach(() => {
  installTheme(resolveTheme());
  const previous = document.documentElement.lang;
  document.documentElement.lang = "en-US";
  onTestFinished(() => {
    document.documentElement.lang = previous;
  });
});

function show(props?: Partial<DataProps<"mekko">>, options?: Parameters<typeof setup>[1]) {
  return setup(() => <DataTemplate {...fixture} {...props} />, options);
}

const columns = () => screen.getAllByRole("listitem", { hidden: true });
const widths = () => columns().map((column) => Number.parseFloat(getComputedStyle(column).width));
// Each accessible column describes its entire mix. Its painted cells have no separate names.
const cells = (mark: HTMLElement) =>
  Array.from(mark.querySelectorAll("*")).filter(
    (element) => getComputedStyle(element).backgroundColor !== "rgba(0, 0, 0, 0)",
  );
function opacity(element: Element) {
  let effective = 1;
  for (let part: Element | null = element; part; part = part.parentElement) {
    effective *= Number(getComputedStyle(part).opacity || 1);
  }
  return Number(effective.toFixed(3));
}

it("hides the chart before at, builds it on at and hides it again stepping back", async () => {
  const view = await show({ at: 2 }, { clicks: 4 });
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  expect(widths()).toEqual([0, 0]);
  await view.next();
  await tick(1.5);
  expect(widths()).toEqual([0, 0]);
  await view.next();
  await tick(1.5);
  expect(screen.getByRole("figure", { name: "Mekko chart, 2 columns, 2 segments" })).toBeVisible();
  expect(widths()[0]).toBeCloseTo(200 / 3);
  expect(widths()[1]).toBeCloseTo(100 / 3);
  expect(screen.getByText(fixture.source)).toBeVisible();
  await view.previous();
  await tick(1.5);
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
  expect(widths()).toEqual([0, 0]);
});

it("opens outlines and captions left to right, then fills from the bottom without overshooting", async () => {
  const view = await show({ at: 1 });
  await view.next();
  await tick(duration.quick / 2);
  const [first, second] = widths();
  expect(first).toBeGreaterThan(0);
  expect(first).toBeLessThan(200 / 3);
  expect(second).toBe(0);
  expect(screen.getByText("50")).not.toBeVisible();
  await tick(duration.base + duration.quick / 4);
  expect(screen.getByText("50")).toBeVisible();
  expect(screen.getByText("25")).not.toBeVisible();
  const mark = screen.getByRole("img", { name: /^Harbor:/ });
  const fill = () => {
    for (
      let part = cells(mark)[0]?.parentElement;
      part && part !== mark;
      part = part.parentElement
    ) {
      const clip = getComputedStyle(part).clipPath;
      if (clip.startsWith("inset(")) return Number.parseFloat(clip.slice(6));
    }
    return Number.NaN;
  };
  expect(fill()).toBe(100);
  expect(screen.getByText("Day")).not.toBeVisible();
  await tick(duration.base);
  expect(widths()[0]).toBeCloseTo(200 / 3);
  expect(widths()[1]).toBeCloseTo(100 / 3);
  expect(fill()).toBeGreaterThan(0);
  expect(fill()).toBeLessThan(100);
  const seen = [fill()];
  for (let step = 0; step < 5; step++) {
    await tick(duration.quick);
    seen.push(fill());
  }
  expect(seen.at(-1)).toBe(0);
  expect(seen).toEqual(seen.toSorted((a, b) => b - a));
  expect(screen.getByText("Day")).toBeVisible();
  expect(screen.getByText("Night")).toBeVisible();
});

it("accents only the focus cell, shows its share and reverses the step-back", async () => {
  const view = await show({ at: 1 });
  await view.next();
  await tick(1.5);
  const focusColumn = screen.getByRole("img", { name: "Harbor: 50; Day 34%, Night 66%" });
  const otherColumn = screen.getByRole("img", { name: "River: 25; Day 40%, Night 60%" });
  const [focusCell, ...others] = [...cells(focusColumn), ...cells(otherColumn)];
  const share = screen.getByText("34%");
  const day = screen.getByText("Day");
  const night = screen.getByText("Night");
  expect(focusCell).toHaveStyle({ backgroundColor: ink(theme().data.neutral, 2), opacity: 0.7 });
  expect(others.map(opacity)).toEqual([0.3, 0.7, 0.3]);
  expect(share).not.toBeVisible();
  expect(screen.queryByRole("img", { current: true })).not.toBeInTheDocument();

  await view.next();
  await tick(1.5);
  expect(screen.getByRole("img", { current: true })).toBe(focusColumn);
  expect(focusCell).toHaveStyle({ backgroundColor: ink(theme().data.accent, 3), opacity: 1 });
  expect(others.map(opacity)).toEqual([0.135, 0.315, 0.135]);
  expect([day, night].map(opacity)).toEqual([1, 0.72]);
  expect(share).toBeVisible();

  await view.previous();
  await tick(1.5);
  expect(focusCell).toHaveStyle({ backgroundColor: ink(theme().data.neutral, 2), opacity: 0.7 });
  expect(others.map(opacity)).toEqual([0.3, 0.7, 0.3]);
  expect([day, night].map(opacity)).toEqual([1, 1]);
  expect(share).not.toBeVisible();
  expect(screen.queryByRole("img", { current: true })).not.toBeInTheDocument();
});

it("takes the default accent and both step-back opacities from the installed theme", async () => {
  installTheme(
    resolveTheme({ data: { accent: "violet", "step-back": "0.25", "text-step-back": "0.7" } }),
  );
  await show({}, { click: 1, instant: true });
  const [focusCell, other] = cells(screen.getByRole("img", { current: true }));
  expect(focusCell).toHaveStyle({ backgroundColor: ink("violet", 3) });
  expect(other && opacity(other)).toBe(0.075);
  expect(screen.getByText("Night")).toHaveStyle({ opacity: 0.7 });
});

it("keeps a zero share in the column summary and paints only nonzero cells", async () => {
  await show({ columns: [harbor, { ...river, values: [0, 25] }] }, { instant: true });
  const mark = screen.getByRole("img", { name: "River: 25; Day 0%, Night 100%" });
  expect(cells(mark)).toHaveLength(1);
  expect(cells(mark)[0]).toHaveStyle({
    backgroundColor: ink(theme().data.neutral, 2),
    opacity: 0.3,
  });
});

it("prints the completed focus, with localized affixed totals and one accessible mark per column", async () => {
  document.documentElement.lang = "de-DE";
  await show(
    { at: 1, columns: [harbor, { ...river, values: [1200, 34.5] }], prefix: "€", suffix: "k" },
    { click: 2, context: "print" },
  );
  const marks = screen.getAllByRole("img");
  const current = screen.getByRole("img", {
    name: "Harbor: €50k; Day 34%, Night 66%",
    current: true,
  });
  const other = screen.getByRole("img", { name: "River: €1.234,5k; Day 97%, Night 3%" });
  expect(marks).toEqual([current, other]);
  expect(cells(current)[0]).toHaveStyle({ backgroundColor: ink(theme().data.accent, 3) });
  expect(cells(other).map(opacity)).toEqual([0.315, 0.135]);
  expect(screen.getByText("€1.234,5k")).toBeVisible();
  expect(screen.getByText("34%")).toBeVisible();
});

it("accepts five 10-character column labels and four 14-character segment names", async () => {
  const segments = Array.from({ length: 4 }, (_, i) => `Segment ${i} West`);
  const columns = Array.from({ length: 5 }, (_, i) => ({
    label: `District ${i}`,
    values: [1, 1, 1, 1],
  }));
  const view = await show(
    { segments, columns, focus: { column: 4, segment: 3 } },
    { instant: true },
  );
  const marks = screen.getAllByRole("img");
  expect(marks).toHaveLength(5);
  for (const mark of marks) {
    const painted = cells(mark);
    expect(painted.map(opacity)).toEqual([0.7, 0.567, 0.433, 0.3]);
    for (const cell of painted) {
      expect(cell).toHaveStyle({ backgroundColor: ink(theme().data.neutral, 2) });
    }
  }
  await view.next();
  expect(screen.getByRole("img", { current: true })).toHaveAccessibleName(
    "District 4: 4; Segment 0 West 25%, Segment 1 West 25%, Segment 2 West 25%, Segment 3 West 25%",
  );
  expect(screen.getByText("25%")).toBeVisible();
});
