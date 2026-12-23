/** Exercises stacked-bar motion through a real deck and a controlled clock. */
import { duration, stagger } from "@react-decks/motion";
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";
import { stackedBarsFixture as fixture } from "./stacked-bars.test-support";

const {
  groups,
  segments: [ferries],
} = fixture;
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
  markElements(segment).map((mark) => Number(getComputedStyle(mark).scale.split(" ").at(-1)));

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
  for (const [index, { label }] of fixture.segments.toReversed().entries()) {
    await view.previous();
    await settle();
    expect(revealed()).toEqual(names.slice(0, names.length - 1 - index));
    expect(screen.getByText(label)).not.toBeVisible();
  }
  expect(screen.queryByRole("figure")).not.toBeInTheDocument();
});

it("grows overlapping blocks from left to right during the frame entrance and reaches each height without overshoot", async () => {
  const view = await show({ at: 1 });
  await view.next();
  const first = screen.getByRole("img", { name: names[0] });
  expect(growth(first)).toEqual([0, 0, 0]);
  await tick(duration.quick + stagger);
  const [left = 0, middle = 0, right] = growth(first);
  expect(left).toBeLessThan(1);
  expect(left).toBeGreaterThan(middle);
  expect(middle).toBeGreaterThan(0);
  expect(right).toBe(0);
  expect(screen.getByText(ferries.label)).not.toBeVisible();

  const seen = [growth(first)];
  for (let step = 0; step < 17; step++) {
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

it("keeps the next layer on the growing base when pressed early", async () => {
  const view = await show();
  await tick(duration.base);
  await view.next();
  await tick(stagger);
  const [base, upper] = screen.getAllByRole("img");
  if (!base || !upper) throw new Error("Missing stack layers");
  const bottom = upper.firstElementChild;
  if (!bottom) throw new Error("Missing first upper block");
  const height = Number.parseFloat(getComputedStyle(base.firstElementChild ?? base).height);
  const edge = Number.parseFloat(getComputedStyle(bottom).bottom);
  expect(edge).toBeGreaterThan(0);
  expect(edge).toBeLessThan(height);
  expect(edge).toBeCloseTo(height * (growth(base)[0] ?? 0));
  expect(growth(upper)[0]).toBeGreaterThan(0);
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
  const focused = screen.getByRole("img", { name: "Tours: East 10k, North 0, West 5k" });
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

it("shows the finished chart in print with the first segment focused by default", async () => {
  await show({ at: 1 }, { click: 4, context: "print" });
  expect(revealed()).toEqual(names);
  const focused = screen.getByRole("img", { name: names[0], current: true });
  expect(growth(focused)).toEqual([1, 1, 1]);
  for (const amount of ["30", "50", "40"]) expect(within(focused).getByText(amount)).toBeVisible();
});

it("spreads thin segment labels and their leaders on each click, then reverses the focus and build", async () => {
  const segments = [90, 7, 2, 1, 0].map((value, index) => ({
    label: `Segment ${index}`,
    values: [value, value],
  }));
  const view = await show({ at: 1, groups: ["East", "West"], segments, normalize: true, focus: 1 });
  const labels = segments.map(({ label }) => screen.getByText(label));
  const lines = Array.from(
    screen.getByTitle("Chart lines").closest("svg")?.querySelectorAll("line") ?? [],
  );
  expect(lines).toHaveLength(segments.length);
  const built = { tops: [55, 36, 24, 12, 0], visibleLeaders: [1, 2, 3] };
  const poses = [
    { tops: [], visibleLeaders: [] },
    { tops: [55], visibleLeaders: [] },
    { tops: [55, 6.5], visibleLeaders: [] },
    { tops: [55, 14, 2], visibleLeaders: [1] },
    { tops: [55, 24.5, 12.5, 0.5], visibleLeaders: [1, 2] },
    built,
  ];
  const expectPose = ({ tops, visibleLeaders }: (typeof poses)[number]) => {
    for (const [index, label] of labels.entries()) {
      const top = tops[index];
      if (top === undefined) expect(label).not.toBeVisible();
      else {
        expect(label).toBeVisible();
        expect(label).toHaveStyle({ top: `${top}%` });
      }
    }
    for (const [index, line] of lines.entries()) {
      if (visibleLeaders.includes(index)) expect(line).toBeVisible();
      else expect(line).not.toBeVisible();
    }
  };

  for (const [click, pose] of poses.entries()) {
    if (click > 0) await view.next();
    await settle();
    expectPose(pose);
  }
  const focused = screen.getByText("Segment 1");
  const palette = theme().data;
  expect(focused).toHaveStyle({ color: palette.label });
  await view.next();
  await settle();
  expect(focused).toHaveStyle({ color: ink(palette.accent, 3) });
  expectPose(built);
  for (const pose of poses.toReversed()) {
    await view.previous();
    await settle();
    expect(focused).toHaveStyle({ color: palette.label });
    expectPose(pose);
  }
});
