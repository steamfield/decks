/**
 * Bar-board's `build` modes: `"together"` lands the emphasis on the entrance click, and every
 * mode's last beat falls on the click `buildBeats` from `core` predicts, so the MDX click
 * counter and the template cannot drift apart.
 */
import { buildBeats, TEMPLATE_BUILDS, type TemplateBuild } from "@react-decks/core";
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup, tick } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { MotionTemplate } from "./motion-template";
import type { TemplateProps } from "./motion-template-props";

const source = "Harbour log, 2025";
const rows = [
  { label: "North", value: 42 },
  { label: "East", value: 30 },
];
/** The beats bar-board's own rule takes under `"steps"`: grow, then emphasise. */
const STEPS_BEATS = 2;
beforeEach(() => installTheme(resolveTheme()));

function show(build: unknown, at: number, options?: Parameters<typeof setup>[1]) {
  // MDX is not type-checked, so any value can reach `build`.
  const props = { template: "bar-board", rows, source, at, build };
  return setup(() => <MotionTemplate {...(props as unknown as TemplateProps<"bar-board">)} />, {
    clicks: 5,
    ...options,
  });
}
function opacity(element: Element) {
  let value = 1;
  for (let part: Element | null = element; part; part = part.parentElement)
    value *= Number(getComputedStyle(part).opacity || 1);
  return value;
}
/**
 * Each row as a viewer reads it: its label, its value (blank until it appears), the opacity of its bar and
 * both texts, and whether it is marked current.
 */
function pose() {
  const current = screen.queryAllByRole("listitem", { hidden: true, current: true });
  return screen.getAllByRole("listitem", { hidden: true }).map((row) => {
    const [label, value] = within(row).getAllByText(/./);
    const bar = value?.previousElementSibling;
    if (!bar || !label) throw new Error(`Missing bar or label in ${row.textContent}`);
    return [
      label?.textContent,
      value && opacity(value) > 0 ? value.textContent : "",
      opacity(bar),
      opacity(label),
      opacity(value),
      current.includes(row),
    ];
  });
}
const arrived = [
  ["North", "", 1, 1, 0, false],
  ["East", "", 1, 1, 0, false],
];
const emphasised = [
  ["North", "42", 1, 1, 1, true],
  ["East", "30", 0.45, 0.72, 0.72, false],
];

it('build="together" with at 0 lands the emphasis on arrival and replays nothing on click 1', async () => {
  const view = await show("together", 0);
  await tick(2.5);
  expect(pose()).toEqual(emphasised);
  await view.next();
  // Partway into where a second beat would play, so a replayed emphasis shows mid-tween.
  await tick(0.1);
  expect(pose()).toEqual(emphasised);
});

it('build="together" with at 2 lands the bars and the emphasis on click 2, and Back clears both', async () => {
  const view = await show("together", 2);
  await tick(2.5);
  expect(pose()).toEqual(arrived);
  await view.next();
  await tick(2.5);
  expect(pose()).toEqual(arrived);
  await view.next();
  await tick(2.5);
  expect(pose()).toEqual(emphasised);
  await view.previous();
  await tick(2.5);
  expect(pose()).toEqual(arrived);
});

it('build="focus" grows the bars on click at and emphasises on the next, like the default', async () => {
  const view = await show("focus", 1);
  await view.next();
  await tick(1.5);
  expect(pose()).toEqual([
    ["North", "42", 1, 1, 1, false],
    ["East", "30", 1, 1, 1, false],
  ]);
  await view.next();
  await tick(1.2);
  expect(pose()).toEqual(emphasised);
});

/** The click each build's last beat lands on, from `core`'s table, for `at` 0 and 2. */
const lastBeats = TEMPLATE_BUILDS.flatMap((build: TemplateBuild) =>
  [0, 2].map((at) => [build, at, at + (buildBeats(build) ?? STEPS_BEATS) - 1] as const),
);

it.each(lastBeats)(
  "build %s with at %i shows nothing new after click %i",
  async (build, at, last) => {
    const view = await show(build, at, { click: last, instant: true });
    const landed = pose();
    await view.next();
    expect(landed).toEqual(emphasised);
    expect(pose()).toEqual(landed);
  },
);

it.each(lastBeats.filter(([, , last]) => last > 0))(
  "build %s with at %i changes the board on click %i",
  async (build, at, last) => {
    const view = await show(build, at, { click: last - 1, instant: true });
    const before = pose();
    await view.next();
    expect(before).not.toEqual(emphasised);
    expect(pose()).toEqual(emphasised);
  },
);

it.each([
  ["all", 'bar-board build must be one of steps, focus, together, got "all"'],
  [2, "bar-board build must be one of steps, focus, together, got 2"],
  [null, "bar-board build must be one of steps, focus, together, got null"],
])("bar-board throws naming the build modes for build %j", async (build, message) => {
  const { errors } = await show(build, 0, { error: true });
  expect(errors).toEqual([new Error(message)]);
});
