import { duration } from "@react-decks/motion";
import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup, tick } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { MotionTemplate } from "./motion-template";

beforeEach(() => installTheme(resolveTheme()));

function opacity(text: Element) {
  let value = 1;
  for (let part: Element | null = text; part; part = part.parentElement)
    value *= Number(getComputedStyle(part).opacity || 1);
  return value;
}

const rows = [
  { label: "Fuel", value: 2 },
  { label: "Maintenance", value: 1 },
  { label: "Security", value: 1 },
];

it.each([
  ["0.75", 0.75],
  ["0.2", 0.6],
] as const)(
  "bar-board keeps both texts readable with text-step-back %s and restores them on Back",
  async (token, expected) => {
    installTheme(resolveTheme({ data: { "text-step-back": token, "step-back": "0.25" } }));
    const view = await setup(() => (
      <MotionTemplate template="bar-board" rows={rows} highlight="Security" source="Budget" />
    ));
    const board = () =>
      screen.getAllByRole("listitem").map((row) => {
        const texts = within(row).getAllByText(/./);
        const bar = texts[1]?.previousElementSibling;
        if (!bar) throw new Error(`Missing bar in ${row.textContent}`);
        return [
          row.getAttribute("aria-label"),
          row.getAttribute("aria-current"),
          opacity(bar),
          ...texts.map(opacity),
        ];
      });
    const plain = [
      ["Fuel: 2", null, 1, 1, 1],
      ["Maintenance: 1", null, 1, 1, 1],
      ["Security: 1", null, 1, 1, 1],
    ];
    await tick(1.5);
    expect(board()).toEqual(plain);
    await view.next();
    await tick(1);
    expect(board()).toEqual([
      ["Fuel: 2", null, 0.25, expected, expected],
      ["Maintenance: 1", null, 0.25, expected, expected],
      ["Security: 1", "true", 1, 1, 1],
    ]);
    await view.previous();
    await tick(1);
    expect(board()).toEqual(plain);
  },
);

for (const template of ["donut-build", "process-flow"] as const) {
  it(`${template} marks only the latest item current and keeps earlier text readable going forward and back`, async () => {
    const view = await setup(() =>
      template === "donut-build" ? (
        <MotionTemplate template="donut-build" at={1} segments={rows} prefix="$" suffix="M" />
      ) : (
        <MotionTemplate template="process-flow" at={1} steps={rows.map((row) => row.label)} />
      ),
    );
    const list = screen.getByRole("list");
    for (const [index, click] of [0, 1, 2, 3, 2, 1, 0].entries()) {
      if (index > 0) await (index <= 3 ? view.next() : view.previous());
      await tick(1.2);
      const items = within(list).getAllByRole("listitem", { hidden: true });
      expect(items.map((item) => item.getAttribute("aria-current"))).toEqual(
        rows.map((_, i) =>
          i === click - 1 ? (template === "donut-build" ? "true" : "step") : null,
        ),
      );
      for (const [i, { label, value }] of rows.slice(0, click).entries()) {
        const item = items[i];
        if (!item) throw new Error(`Missing row for ${label}`);
        const text = within(item).getByText(label);
        const active = i === click - 1;
        if (template === "process-flow") {
          expect(opacity(text)).toBe(active ? 1 : 0.72);
        } else {
          expect(opacity(text)).toBeGreaterThanOrEqual(0.6);
          expect(opacity(within(item).getByText(`$${value}M`))).toBeGreaterThanOrEqual(0.6);
          if (active) expect(within(item).getByText("●")).toBeVisible();
          else expect(within(item).queryByText("●")).toBeNull();
        }
      }
    }
  });
}

it("process-flow quiets the previous label as the next box appears", async () => {
  const view = await setup(() => (
    <MotionTemplate template="process-flow" steps={["Scan", "Review"]} />
  ));
  await tick(duration.slow);
  const first = screen.getByText("Scan");
  const second = screen.getByText("Review");
  await view.next();
  expect(opacity(first)).toBe(1);
  await tick(duration.quick + duration.slow * 0.3);
  expect(opacity(first)).toBeGreaterThan(0.6);
  expect(opacity(first)).toBeLessThan(1);
  expect(opacity(second)).toBe(1);
  await tick(duration.slow * 0.7);
  expect([opacity(first), opacity(second)]).toEqual([0.72, 1]);
});

it("donut-build fades the previous marker with the new arc and softens the row colour", async () => {
  const view = await setup(() => <MotionTemplate template="donut-build" segments={rows} />);
  await tick(1.2);
  const first = screen.getByText("Fuel").parentElement;
  if (!first) throw new Error("Missing Fuel row");
  const marker = () => within(first).getByText("●");
  await view.next();
  expect(opacity(marker())).toBe(1);
  await tick(duration.long * 0.3);
  expect(opacity(marker())).toBeGreaterThan(0);
  expect(opacity(marker())).toBeLessThan(1);
  expect(getComputedStyle(first).color).not.toBe("rgb(217, 213, 230)");
  await tick(duration.long * 0.7);
  expect(within(first).queryByText("●")).toBeNull();
  expect(getComputedStyle(first).color).toBe("rgb(217, 213, 230)");
});
