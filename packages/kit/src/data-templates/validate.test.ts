import { expect, it } from "vitest";
import {
  invalid,
  requireAffix,
  requireAmount,
  requireClick,
  requireCount,
  requireIndex,
  requireText,
} from "./validate";

it.each([
  [
    () => invalid("funnel", "stages", "never increase", [1, 2]),
    "funnel stages must never increase, got [1,2]",
  ],
  [() => requireClick("slope", -1), "slope at must be a nonnegative integer, got -1"],
  [() => requireClick("slope", 1.5), "slope at must be a nonnegative integer, got 1.5"],
  [() => requireText("slope", "source", " ", 60), 'slope source must contain text, got " "'],
  [
    () => requireText("slope", "rows[1].label", "abcdef", 5),
    'slope rows[1].label must be at most 5 characters, got "abcdef"',
  ],
  [
    () => requireAffix("slope", "suffix", "123456789"),
    'slope suffix must be at most 8 characters, got "123456789"',
  ],
  [
    () => requireCount("slope", "rows", [1], 2, 7),
    "slope rows must have 2 to 7 entries, got 1 entry",
  ],
  [
    () => requireAmount("slope", "rows[0].from", -3),
    "slope rows[0].from must be a finite number of at least 0, got -3",
  ],
  [
    () => requireAmount("slope", "rows[0].from", Number.NaN),
    "slope rows[0].from must be a finite number of at least 0, got NaN",
  ],
  [() => requireIndex("slope", "focus", 3, 3), "slope focus must be an integer from 0 to 2, got 3"],
  [
    () => requireIndex("slope", "focus", 0.5, 3),
    "slope focus must be an integer from 0 to 2, got 0.5",
  ],
  [
    () => requireText("slope", "source", undefined, 60),
    "slope source must contain text, got undefined",
  ],
  [() => requireAffix("slope", "prefix", 4), "slope prefix must be at most 8 characters, got 4"],
  [
    () => requireCount("slope", "rows", "ab", 2, 7),
    'slope rows must have 2 to 7 entries, got "ab"',
  ],
  [
    () => requireAmount("slope", "rows[0].from", "12"),
    'slope rows[0].from must be a finite number of at least 0, got "12"',
  ],
] as const)("names the offending value: %#", (check, message) => {
  expect(check).toThrow(new Error(message));
});

it("accepts values at their limits", () => {
  requireClick("slope", 0);
  requireText("slope", "source", "s".repeat(60), 60);
  requireAffix("slope", "prefix", "");
  requireAffix("slope", "prefix", "12345678");
  requireCount("slope", "rows", [1, 2], 2, 7);
  requireCount("slope", "rows", [1, 2, 3, 4, 5, 6, 7], 2, 7);
  requireAmount("slope", "rows[0].from", 0);
  requireAmount("waterfall", "start.value", 1, 1);
  requireIndex("slope", "focus", 2, 3);
});
