import { expect, it } from "vitest";
import { numberFormat } from "../motion-templates/format-number";
import { formatValue } from "./format-value";

it("puts affixes around the localized magnitude by default", () => {
  const value = 1234.5;
  expect(formatValue(value, numberFormat(value, "de-DE"), { prefix: "€", suffix: "k" })).toBe(
    "€1.234,5k",
  );
});

it.each([
  [0.25, "+$0.25"],
  [-0.25, "−$0.25"],
  [-0, "$0"],
])("formats the signed amount %s as %s", (value, label) => {
  expect(formatValue(value, numberFormat(value, "en-US"), { prefix: "$", signed: true })).toBe(
    label,
  );
});
