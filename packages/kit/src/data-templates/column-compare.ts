/**
 * The comparison a column-growth chart states on its emphasis beat: which two columns, how the
 * change between them is measured, how it is printed and which side of the plot the callout
 * takes. Pure, so every rule is checked without rendering.
 */
import type { Datum } from "../motion-templates/motion-template-props";
import { resolveLabel } from "./resolve-label";
import { invalid } from "./validate";

const TEMPLATE = "column-growth";

/** Every way `compare.change` can state the difference between two columns. */
export const CHANGE_KINDS = ["relative", "absolute", "points"] as const;

/** How the change between the two compared columns is measured. */
export type ChangeKind = (typeof CHANGE_KINDS)[number];

/** Two validated columns, by index, and the kind of change between them. */
export interface ColumnComparison {
  readonly from: number;
  readonly to: number;
  readonly kind: ChangeKind;
  /** Whether the author named the pair, rather than the first-to-last default. */
  readonly named: boolean;
}

/** What the callout prints when the two compared values are equal. */
export const NO_CHANGE = "No change";

/** Extra fraction digits a nonzero change may take before it prints as "<" the smallest step. */
const EXTRA_DIGITS = 2;

/**
 * Resolves `compare` against validated columns, or the first and last column with a relative
 * change when it is left out.
 *
 * @param suffix - The chart's value suffix; percentage points need "%".
 * @throws {Error} When every column is 0, `compare` is not an object, `change` is not a change
 *   kind, `from` or `to` names no column or several, `from` does not come before `to`, `points`
 *   is used without `suffix="%"`, or a relative change would start from 0.
 */
export function resolveColumnCompare(
  columns: readonly Datum[],
  compare: unknown,
  suffix: string,
): ColumnComparison {
  const values = columns.map(({ value }) => value);
  if (values.every((value) => value === 0))
    invalid(TEMPLATE, "columns", "include a value above 0", values);
  const comparison = compare === undefined ? firstToLast(columns) : namedPair(columns, compare);
  if (comparison.kind === "points" && suffix !== "%")
    invalid(TEMPLATE, "suffix", 'be "%" when compare.change is "points"', suffix);
  if (comparison.kind === "relative" && values[comparison.from] === 0)
    rejectRelativeFromZero(comparison.from);
  return comparison;
}

function firstToLast(columns: readonly Datum[]): ColumnComparison {
  return { from: 0, to: columns.length - 1, kind: "relative", named: false };
}

function namedPair(columns: readonly Datum[], compare: unknown): ColumnComparison {
  if (typeof compare !== "object" || compare === null || Array.isArray(compare))
    invalid(TEMPLATE, "compare", "be an object with from and to column labels", compare);
  const change: unknown = Reflect.get(compare, "change") ?? "relative";
  const kind = CHANGE_KINDS.find((candidate) => candidate === change);
  if (kind === undefined)
    invalid(TEMPLATE, "compare.change", `be one of ${CHANGE_KINDS.join(", ")}`, change);
  const labels = columns.map(({ label }) => label);
  const from = resolveLabel(
    TEMPLATE,
    "compare.from",
    Reflect.get(compare, "from"),
    labels,
    "column",
  );
  const to = resolveLabel(TEMPLATE, "compare.to", Reflect.get(compare, "to"), labels, "column");
  if (to <= from)
    invalid(
      TEMPLATE,
      "compare.to",
      `name a column after compare.from ${JSON.stringify(labels[from])}`,
      labels[to],
    );
  return { from, to, kind, named: true };
}

function rejectRelativeFromZero(from: number): never {
  // The first column's own rule predates `compare` and keeps its message.
  if (from === 0) invalid(TEMPLATE, "columns[0].value", "be a finite number above 0", 0);
  invalid(
    TEMPLATE,
    "compare.change",
    'be "absolute" when the from column is 0 (relative growth from zero is undefined)',
    "relative",
  );
}

/** The signed change from `fromValue` to `toValue`: a percent for `relative`, else `to − from`. */
export function measureChange(fromValue: number, toValue: number, kind: ChangeKind): number {
  const difference = toValue - fromValue;
  return kind === "relative" ? (difference / fromValue) * 100 : difference;
}

/**
 * Prints the change between two values the way the callout shows it: `+150%`, `+12k`,
 * `+4.2 pts`, or `No change` when they are equal. A nonzero change that rounds to zero takes up
 * to two more fraction digits, then prints as `<` the smallest step, so it never reads as zero.
 *
 * @param locale - The deck's number locale; undefined uses the runtime default.
 * @param affixes - The chart's prefix and suffix, printed only on an absolute change.
 */
export function formatChange(
  fromValue: number,
  toValue: number,
  kind: ChangeKind,
  locale: string | undefined,
  affixes: { readonly prefix: string; readonly suffix: string },
): string {
  const change = measureChange(fromValue, toValue, kind);
  if (change === 0) return NO_CHANGE;
  const { prefix, suffix } = changeUnits(kind, affixes);
  const sign = change < 0 ? "−" : "+";
  const base = baseDigits(fromValue, toValue, kind);
  for (let digits = base; digits <= base + EXTRA_DIGITS; digits++) {
    const scale = 10 ** digits;
    // Math.round keeps the whole-percent figure the chart printed before `compare` existed.
    const rounded = Math.abs(Math.round(change * scale) / scale);
    if (rounded > 0) return `${sign}${prefix}${printed(rounded, digits, locale)}${suffix}`;
  }
  const finest = base + EXTRA_DIGITS;
  return `${sign}<${prefix}${printed(10 ** -finest, finest, locale)}${suffix}`;
}

function changeUnits(
  kind: ChangeKind,
  affixes: { readonly prefix: string; readonly suffix: string },
): { prefix: string; suffix: string } {
  if (kind === "relative") return { prefix: "", suffix: "%" };
  if (kind === "points") return { prefix: "", suffix: " pts" };
  return affixes;
}

/** Fraction digits a change of this kind prints with before the extra precision rule. */
function baseDigits(fromValue: number, toValue: number, kind: ChangeKind): number {
  if (kind === "relative") return 0;
  if (kind === "points") return 1;
  return Math.max(valueDigits(fromValue), valueDigits(toValue));
}

/** The fraction digits a column value prints with, matching the value labels on the columns. */
function valueDigits(value: number): number {
  if (Number.isInteger(value)) return 0;
  return Number.isInteger(value * 10) ? 1 : 2;
}

function printed(magnitude: number, digits: number, locale: string | undefined): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(magnitude);
}

/** The side the callout sits on: right for a decline, so it clears the taller earlier column. */
export function calloutSide(fromValue: number, toValue: number): "left" | "right" {
  return toValue < fromValue ? "right" : "left";
}
