import { isInaccessible, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup, tick } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { MotionTemplate } from "./motion-template";

const props = {
  template: "quote-card",
  quote: "One missed handoff can hold up the whole crew.",
  source: "Shift supervisor, demo interview",
} as const;
const part = () => screen.getByText(props.source);
beforeEach(() => installTheme(resolveTheme()));

it("quote-card hides its parts before click at and shows the finished pose from click at", async () => {
  const view = await setup(() => <MotionTemplate {...props} at={2} />);
  expect(part()).not.toBeVisible();
  await view.next();
  await tick(1.2);
  expect(part()).not.toBeVisible();
  await view.next();
  await tick(1.2);
  expect(part()).toBeVisible();
  await view.previous();
  await tick(1.2);
  expect(part()).not.toBeVisible();
});

it("the quote-card entrance in the live slide plays and settles within about 1.2 s of virtual time per beat", async () => {
  await setup(() => <MotionTemplate {...props} />);
  expect(part()).not.toBeVisible();
  const element = part();
  if (!element) throw new Error("Missing entrance text");
  const masks = new Set<string>();
  for (let frame = 0; frame < 12; frame++) {
    await tick(0.1);
    masks.add(getComputedStyle(element).clipPath);
  }
  expect(masks.size).toBeGreaterThan(2);
  expect(part()).toHaveStyle({ opacity: "1" });
});

it("quote-card shows its finished pose for the click in print", async () => {
  await setup(() => <MotionTemplate {...props} at={1} />, { click: 1, context: "print" });
  expect(part()).toHaveStyle({ opacity: "1" });
  expect(part()).toBeVisible();
});

it("reads the split quote once as the whole sentence and leaves it whole after unmount", async () => {
  const view = await setup(() => <MotionTemplate {...props} />, { instant: true });
  const heading = screen.getByRole("heading", { name: props.quote });
  expect(heading.children.length).toBeGreaterThan(1);
  for (const word of heading.children) expect(isInaccessible(word)).toBe(true);
  view.unmount();
  expect(Array.from(heading.childNodes, (node) => node.nodeValue)).toEqual([props.quote]);
});

it.each([
  [{ at: -1 }, "quote-card: invalid at -1"],
  [{ at: 1.5 }, "quote-card: invalid at 1.5"],
  [{ quote: " " }, 'quote-card: invalid quote " "'],
  [{ source: " " }, 'quote-card: invalid source " "'],
] as const)(
  "quote-card throws naming itself and the prop for invalid input %j",
  async (invalid, message) => {
    const { errors } = await setup(() => <MotionTemplate {...props} {...invalid} />, {
      error: true,
    });
    expect(errors).toEqual([new Error(message)]);
  },
);

it("reveals a Japanese quote word by word while keeping its original accessible name", async () => {
  const quote = "終電が駅に着いた。";
  await setup(() => <MotionTemplate {...props} quote={quote} />);
  const first = screen.getByLabelText(quote).firstElementChild;
  if (!first) throw new Error("Missing first word");
  const closed = getComputedStyle(first).clipPath;
  await tick(0.25);
  const heading = screen.getByRole("heading", { name: quote });
  const visible = Array.from(heading.children)
    .filter((part) => getComputedStyle(part).clipPath !== closed)
    .map((part) => part.textContent)
    .join("");
  expect(visible.length).toBeGreaterThan(0);
  expect(visible.length).toBeLessThan(quote.length);
  expect(quote.startsWith(visible)).toBe(true);
  await tick(0.95);
  expect(heading.textContent).toBe(quote);
});

it("pauses after a comma even when it follows a short word", async () => {
  const quote = "We ran, then we boarded.";
  await setup(() => <MotionTemplate {...props} quote={quote} />);
  const closed = getComputedStyle(screen.getByText("We")).clipPath;
  const starts = new Map<string, number>();
  for (let step = 0; step < 65; step++) {
    await tick(0.01);
    for (const word of ["We", "ran", "then", "we"]) {
      if (!starts.has(word) && getComputedStyle(screen.getByText(word)).clipPath !== closed)
        starts.set(word, step);
    }
  }
  const gap = (a: string, b: string) => Number(starts.get(b)) - Number(starts.get(a));
  expect(gap("ran", "then")).toBeGreaterThan(2 * gap("We", "ran"));
  expect(gap("ran", "then")).toBeGreaterThan(2 * gap("then", "we"));
});
