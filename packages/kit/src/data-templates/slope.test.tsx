/** Authored inputs and reversible click states for the slope chart. */
import { duration } from "@react-decks/motion";
import { screen } from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished } from "vitest";
import { accessibleText, setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const harbour = { label: "Harbour", from: 30, to: 42 };
const river = { label: "River", from: 35, to: 32 };
const rows = [harbour, river];
const source = "Ferry receipts. Illustrative figures";
const seven = Array.from({ length: 7 }, (_, index) => ({
  label: `Pier service ${index + 1}`,
  from: index,
  to: index + 1,
}));
const buildTime = duration.base + duration.slow + duration.quick;
beforeEach(() => installTheme(resolveTheme()));

function show(props: Partial<DataProps<"slope">> = {}, options?: Parameters<typeof setup>[1]) {
  return setup(
    () => (
      <DataTemplate template="slope" from="2024" to="2025" rows={rows} source={source} {...props} />
    ),
    options,
  );
}

it("waits for at, shows both headings and the rows in input order, then reverses to hidden", async () => {
  const title = "Harbour receipts rose.";
  const view = await show({ at: 2, title });
  expect(screen.queryByRole("figure")).toBeNull();
  expect(screen.getByText("Harbour")).not.toBeVisible();
  await view.next();
  await tick(buildTime);
  expect(screen.queryByRole("img")).toBeNull();
  await view.next();
  await tick(buildTime);
  expect(screen.getByRole("figure", { name: title })).toBeVisible();
  for (const text of [title, "2024", "2025", "Harbour", "30", "42", source]) {
    expect(screen.getByText(text)).toBeVisible();
  }
  expect(screen.getAllByRole("img")).toEqual([
    screen.getByRole("img", { name: "Harbour: 30 to 42" }),
    screen.getByRole("img", { name: "River: 35 to 32" }),
  ]);
  await view.previous();
  await tick(buildTime);
  expect(screen.queryByRole("figure")).toBeNull();
  expect(screen.getByText("42")).not.toBeVisible();
});

it("reveals the right values as the line sweep lands and reverses their reveal", async () => {
  const view = await show({ at: 1 });
  const rightValues = [screen.getByText("42"), screen.getByText("32")];
  await view.next();
  await tick(duration.quick + duration.quick / 2);
  expect(screen.getByText("30")).toBeVisible();
  for (const value of rightValues) expect(value).not.toBeVisible();
  await tick(duration.quick);
  for (const value of rightValues) expect(value).toBeVisible();
  await tick(duration.slow);
  await view.previous();
  await tick(buildTime);
  for (const value of rightValues) expect(value).not.toBeVisible();
});

it("accents the selected fall, dims the other line and its texts separately, and reverses", async () => {
  installTheme(resolveTheme({ data: { accent: "violet", "step-back": "0.25" } }));
  const view = await show({ at: 1, focus: 1, prefix: "$" });
  await view.next();
  await tick(buildTime);
  const focused = screen.getByRole("img", { name: "River: $35 to $32" });
  const other = screen.getByRole("img", { name: "Harbour: $30 to $42" });
  const otherTexts = ["Harbour", "$30", "$42"].map((text) => screen.getByText(text).parentElement);
  expect(screen.queryByRole("img", { current: true })).toBeNull();
  expect(focused).not.toHaveAccessibleDescription();
  expect(screen.getByText("−$3")).not.toBeVisible();
  await view.next();
  await tick(duration.base);
  expect(screen.getByRole("img", { current: true })).toBe(focused);
  expect(focused).toHaveAccessibleDescription("Change −$3");
  expect(focused).toHaveStyle({ color: ink("violet", 3), opacity: "1" });
  for (const text of ["River", "$35", "$32", "−$3"]) {
    expect(screen.getByText(text)).toHaveStyle({ color: ink("violet", 3) });
  }
  expect(other).toHaveStyle({ opacity: "0.25" });
  for (const text of otherTexts) {
    expect(text).toHaveStyle({ opacity: theme().data["text-step-back"] });
  }
  expect(screen.getByText("−$3")).toBeVisible();
  await view.previous();
  await tick(duration.base);
  expect(screen.queryByRole("img", { current: true })).toBeNull();
  expect(focused).not.toHaveAccessibleDescription();
  expect(focused).toHaveStyle({ color: theme().data.mark });
  expect(screen.getByText("River")).toHaveStyle({ color: theme().data.label });
  expect(screen.getByText("$32")).toHaveStyle({ color: theme().data.value });
  expect(other).toHaveStyle({ opacity: "1" });
  for (const text of otherTexts) expect(text).toHaveStyle({ opacity: "1" });
  expect(screen.getByText("−$3")).not.toBeVisible();
});

it("builds on arrival at click zero and returns to the complete build after focus", async () => {
  const view = await show();
  const value = screen.getByText("42");
  expect(value).not.toBeVisible();
  await tick(buildTime);
  expect(value).toBeVisible();
  await view.next();
  await tick(duration.base);
  expect(screen.getByRole("img", { current: true })).toHaveAccessibleName("Harbour: 30 to 42");
  await view.previous();
  await tick(duration.base);
  expect(value).toBeVisible();
  expect(screen.getByRole("img", { name: "Harbour: 30 to 42" })).toHaveStyle({
    color: theme().data.mark,
  });
  expect(screen.getByText("+12")).not.toBeVisible();
});

it("prints the focused row with localized values, a signed difference, and no duplicate row text", async () => {
  const lang = document.documentElement.lang;
  document.documentElement.lang = "de-DE";
  onTestFinished(() => {
    document.documentElement.lang = lang;
  });
  await show(
    { rows: [{ ...harbour, from: 1000, to: 1012.5 }, river], prefix: "€", suffix: "k" },
    { context: "print", click: 1 },
  );
  const figure = screen.getByRole("figure", { name: "Slope chart, 2 categories" });
  expect(screen.getByRole("img", { current: true })).toHaveAccessibleName(
    "Harbour: €1.000k to €1.012,5k",
  );
  expect(screen.getByRole("img", { current: true })).toHaveAccessibleDescription("Change +€12,5k");
  expect(screen.getByText("+€12,5k")).toBeVisible();
  expect(accessibleText(figure)).toBe(`20242025${source}`);
});

it("prints a zero change without a sign when all values are equal", async () => {
  await show({ rows: rows.map(({ label }) => ({ label, from: 5, to: 5 })) }, { click: 1 });
  expect(screen.getByRole("img", { current: true })).toHaveAccessibleName("Harbour: 5 to 5");
  expect(screen.getByText("0")).toBeVisible();
});

it("accepts seven rows, twelve-character headings, fourteen-character labels, and the final focus", async () => {
  await show(
    { from: "January 2025", to: "October 2025", rows: seven, focus: 6 },
    { click: 1, instant: true },
  );
  expect(screen.getByText("January 2025")).toBeVisible();
  expect(screen.getByText("October 2025")).toBeVisible();
  expect(screen.getAllByRole("img")).toHaveLength(7);
  expect(screen.getByRole("img", { current: true })).toHaveAccessibleName("Pier service 7: 6 to 7");
});

const missingRow = [...rows];
delete missingRow[1];

it.each<[Partial<DataProps<"slope">>, string]>([
  [{ from: " " }, 'from must contain text, got " "'],
  [{ from: "J".repeat(13) }, 'from must be at most 12 characters, got "JJJJJJJJJJJJJ"'],
  [{ to: "" }, 'to must contain text, got ""'],
  [{ to: "J".repeat(13) }, 'to must be at most 12 characters, got "JJJJJJJJJJJJJ"'],
  [{ rows: [harbour] }, "rows must have 2 to 7 entries, got 1 entry"],
  [{ rows: [...seven, harbour] }, "rows must have 2 to 7 entries, got 8 entries"],
  [{ rows: missingRow }, "rows[1] must be a row with a label and both values, got undefined"],
  [{ rows: [harbour, { ...river, label: "" }] }, 'rows[1].label must contain text, got ""'],
  [
    { rows: [harbour, { ...river, label: "x".repeat(15) }] },
    'rows[1].label must be at most 14 characters, got "xxxxxxxxxxxxxxx"',
  ],
  [
    { rows: [harbour, { ...river, from: -1 }] },
    "rows[1].from must be a finite number of at least 0, got -1",
  ],
  [
    { rows: [harbour, { ...river, from: Number.POSITIVE_INFINITY }] },
    "rows[1].from must be a finite number of at least 0, got Infinity",
  ],
  [
    { rows: [harbour, { ...river, to: -1 }] },
    "rows[1].to must be a finite number of at least 0, got -1",
  ],
  [
    { rows: [harbour, { ...river, to: Number.NaN }] },
    "rows[1].to must be a finite number of at least 0, got NaN",
  ],
  [{ focus: -1 }, "focus must be an integer from 0 to 1, got -1"],
  [{ focus: 0.5 }, "focus must be an integer from 0 to 1, got 0.5"],
  [{ focus: 2 }, "focus must be an integer from 0 to 1, got 2"],
])("names the offending value when %j is invalid", async (props, message) => {
  const { errors } = await show(props, { error: true });
  expect(errors).toEqual([new Error(`slope ${message}`)]);
});
