/**
 * Bar-board's `highlight`: the one named row takes the emphasis, whatever its rank, and a name
 * that cannot pick exactly one row is an error naming the choices.
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup, tick } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { MotionTemplate } from "./motion-template";
import type { Datum, TemplateProps } from "./motion-template-props";

const source = "Harbour log, 2025";
const west = { label: "West", value: 42 };
const north = { label: "North", value: 42 };
const east = { label: "East", value: 30 };
const south = { label: "South", value: 17 };
beforeEach(() => installTheme(resolveTheme()));

/** Shows a board at click 0 with its entrance on arrival, then plays the emphasis click. */
async function emphasize(rows: readonly Datum[], highlight: string) {
  const view = await setup(() => (
    <MotionTemplate template="bar-board" rows={rows} source={source} highlight={highlight} />
  ));
  await tick(1.5);
  await view.next();
  await tick(1.2);
  return view;
}
function opacity(element: Element) {
  let value = 1;
  for (let part: Element | null = element; part; part = part.parentElement)
    value *= Number(getComputedStyle(part).opacity || 1);
  return value;
}
/** Each row's words and the opacity of its bar, label and value. */
const board = () =>
  screen.getAllByRole("listitem").map((row) => {
    const texts = within(row).getAllByText(/./);
    const bar = texts[1]?.previousElementSibling;
    if (!bar) throw new Error(`Missing bar in ${row.textContent}`);
    return [texts.map((text) => text.textContent), opacity(bar), ...texts.map(opacity)];
  });
/** The labels of the rows marked current. */
const current = () =>
  screen
    .queryAllByRole("listitem", { current: true })
    .map((row) => within(row).getAllByText(/./)[0]?.textContent);
/** The axis labels: every number on the board outside its rows. */
function ticks() {
  const inRows = new Set(
    screen.getAllByRole("listitem").flatMap((row) => within(row).getAllByText(/./)),
  );
  return screen
    .getAllByText(/^[\d.,]+$/)
    .filter((text) => !inRows.has(text))
    .map((text) => text.textContent);
}

it("highlight on a row tied for the lead accents only that row", async () => {
  await emphasize([west, north, south], "North");
  expect(current()).toEqual(["North"]);
  expect(board()).toEqual([
    [["West", "42"], 0.45, 0.72, 0.72],
    [["North", "42"], 1, 1, 1],
    [["South", "17"], 0.45, 0.72, 0.72],
  ]);
});

it("highlight on the last row keeps the order, the values and the axis from zero", async () => {
  await emphasize([north, east, south], "South");
  expect(current()).toEqual(["South"]);
  expect(board()).toEqual([
    [["North", "42"], 0.45, 0.72, 0.72],
    [["East", "30"], 0.45, 0.72, 0.72],
    [["South", "17"], 1, 1, 1],
  ]);
  expect(ticks()).toEqual(["0", "10", "20", "30", "40", "50"]);
});

it("highlight marks its row current only from the emphasis click, and Back clears it", async () => {
  const view = await setup(() => (
    <MotionTemplate template="bar-board" rows={[north, east]} source={source} highlight="East" />
  ));
  await tick(1.5);
  expect(current()).toEqual([]);
  await view.next();
  await tick(1.2);
  expect(current()).toEqual(["East"]);
  await view.previous();
  await tick(1.2);
  expect(current()).toEqual([]);
  expect(board()).toEqual([
    [["North", "42"], 1, 1, 1],
    [["East", "30"], 1, 1, 1],
  ]);
});

it.each([
  [5, 'bar-board highlight must be one of "North", "East", "South", got 5'],
  ["Ferry", 'bar-board highlight must be one of "North", "East", "South", got "Ferry"'],
  ["north", 'bar-board highlight must be one of "North", "East", "South", got "north"'],
])("bar-board throws naming the labels for highlight %j", async (highlight, message) => {
  // MDX is not type-checked, so a number can reach the template.
  const props = { template: "bar-board", rows: [north, east, south], source, highlight };
  const { errors } = await setup(
    () => <MotionTemplate {...(props as unknown as TemplateProps<"bar-board">)} />,
    { error: true },
  );
  expect(errors).toEqual([new Error(message)]);
});

it("bar-board throws when highlight names a label two rows share", async () => {
  const twins = [
    { label: "Pier", value: 5 },
    { label: "Pier", value: 4 },
  ];
  const { errors } = await setup(
    () => <MotionTemplate template="bar-board" rows={twins} source={source} highlight="Pier" />,
    { error: true },
  );
  expect(errors).toEqual([
    new Error('bar-board highlight must name one row, but "Pier" labels 2 rows; rename one'),
  ]);
});
