import { duration } from "@react-decks/motion";
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { setup, tick } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { MotionTemplate } from "./motion-template";

const content = { value: 1234.5, suffix: " km", label: "Channel surveyed" };
beforeEach(() => {
  installTheme(resolveTheme());
  const previous = document.documentElement.lang;
  document.documentElement.lang = "en-US";
  onTestFinished(() => {
    document.documentElement.lang = previous;
  });
});
it.each([
  [1234.5, "1.234,5", "1.234,5"],
  [0.0004, "4E-4", "4,00E-4"],
] as const)(
  "formats the measurement %s in the document language without losing a nonzero value",
  async (value, expected, widest) => {
    document.documentElement.lang = "de-DE";
    await setup(
      () => <MotionTemplate template="stat-burst" value={value} label="Concentration" />,
      { context: "print" },
    );
    const heading = screen.getByRole("heading", { name: expected });
    expect(heading.textContent).toBe(expected);
    expect(heading).toHaveAttribute("data-value", widest);
  },
);
function show(at: number, options?: Parameters<typeof setup>[1]) {
  return setup(() => <MotionTemplate template="stat-burst" {...content} at={at} />, options);
}
function finished() {
  expect(screen.getByText("Channel surveyed")).toBeVisible();
  const heading = screen.getByRole("heading", { name: "1,234.5 km" });
  expect(heading).toBeVisible();
  expect(heading.textContent).toBe("1,234.5 km");
}
it("identifies the count on the first tick of its entrance", async () => {
  const view = await show(1);
  await view.next();
  await tick(1 / 60);
  expect(screen.getByText("Channel surveyed")).toBeVisible();
  expect(screen.getByRole("heading", { name: "1,234.5 km" })).toBeVisible();
});
it("keeps the units and final measurement in place while only the digits count", async () => {
  const cost = { prefix: "$", value: 1234, suffix: " km⁻¹", label: "Cost per kilometre" };
  await setup(() => <MotionTemplate template="stat-burst" {...cost} />);
  await tick(duration.long / 2);
  const heading = screen.getByRole("heading", { name: "$1,234 km⁻¹" });
  expect(heading).toHaveAttribute("data-value", "$1,234 km⁻¹");
  expect(within(heading).getByText("$")).toBeVisible();
  expect(within(heading).getByText("km⁻¹")).toBeVisible();
  expect(heading.textContent).not.toBe("$1,234 km⁻¹");
  await tick(duration.long / 2);
  expect(heading.textContent).toBe("$1,234 km⁻¹");
});
it("stat-burst hides its parts before click at and shows the finished pose from click at", async () => {
  const view = await show(2);
  expect(screen.getByText("Channel surveyed")).not.toBeVisible();
  await view.next();
  await tick(1.2);
  expect(screen.getByText("Channel surveyed")).not.toBeVisible();
  await view.next();
  await tick(1.2);
  finished();
  await view.previous();
  await tick(1.2);
  expect(screen.getByText("Channel surveyed")).not.toBeVisible();
});
it.each([0, 1])(
  "the stat-burst entrance in the live slide plays and settles within about 1.2 s of virtual time (at %i)",
  async (at) => {
    const view = await show(at);
    if (at) await view.next();
    const pose = () => screen.getByLabelText("1,234.5 km").textContent;
    const start = pose();
    await tick(0.42);
    const moving = pose();
    expect(moving).not.toBe(start);
    await tick(0.78);
    const end = pose();
    expect(end).not.toBe(moving);
    finished();
    await tick(0.6);
    expect(pose()).toBe(end);
  },
);
it("stat-burst shows the formatted final values in print and never a partial value as time passes", async () => {
  await show(0, { context: "print" });
  finished();
  await tick(0.25);
  finished();
});
it.each([
  [{ label: " " }, 'stat-burst label must contain text, got " "'],
  [{ value: Infinity }, "stat-burst value must be finite, got Infinity"],
  [{ at: -1 }, "stat-burst at must be a nonnegative integer, got -1"],
  [{ at: NaN }, "stat-burst at must be a nonnegative integer, got NaN"],
] as const)(
  "stat-burst throws naming itself and the prop for invalid input %j",
  async (overrides, message) => {
    const view = await setup(
      () => <MotionTemplate template="stat-burst" {...content} {...overrides} />,
      { error: true },
    );
    expect(view.errors).toEqual([new Error(message)]);
  },
);

it("the ring tracks the displayed count throughout the sweep without passing its target", async () => {
  await setup(() => (
    <MotionTemplate template="stat-burst" value={94} suffix="%" label="Coverage" />
  ));
  const dial = screen.getByRole("figure", { hidden: true });
  const ring = dial.querySelector("circle");
  if (!ring) throw new Error("Missing progress ring");
  const readings = [];
  for (let frame = 1; frame <= 54; frame++) {
    await tick(1 / 60);
    const progress = 1 - Number(ring.getAttribute("stroke-dashoffset"));
    expect(progress).toBeLessThanOrEqual(0.94);
    const reading = screen.getByRole("heading").textContent;
    expect(reading).toBe(`${Math.round(progress * 100)}%`);
    readings.push(progress);
  }
  expect(readings.at(-1)).toBe(0.94);
  expect(readings).toEqual(readings.toSorted((a, b) => a - b));
});

it.each([
  [0, "%", "print", 0, true],
  [94, "%", "overview", 0.94, true],
  [94, "%", "slide", 0.94, true],
  [100, "%", "print", 1, true],
  [101, "%", "overview", 1, false],
  [-1, "%", "print", 1, false],
  [94, " km", "overview", 1, false],
] as const)(
  "%s%s in %s draws %s of a turn with track visibility %s",
  async (value, suffix, context, turns, track) => {
    await setup(
      () => <MotionTemplate template="stat-burst" value={value} suffix={suffix} label="Coverage" />,
      { context, instant: true },
    );
    const dial = screen.getByRole("figure");
    expect(dial.querySelector("circle")).toHaveAttribute("stroke-dashoffset", String(1 - turns));
    expect(Boolean(dial.querySelector("path"))).toBe(track);
  },
);
