/**
 * The words of a line trend's comparison: which two observations `compare` names, how the
 * difference between them prints, and the text of each point label and of the spoken name.
 * Pure, so each rule is checked without a plot.
 */
import { numberFormat } from "../motion-templates/format-number";
import type { Affixes, Series } from "./data-template-props";
import { formatValue } from "./format-value";
import { resolveLabel } from "./resolve-label";
import { invalid } from "./validate";

const TEMPLATE = "line-trend";
/** Fraction digits a difference may add when it would otherwise print as zero. */
const EXTRA_DIGITS = 2;

/** One observation: an index into `series` and an index into `x`. */
export interface Observation {
  readonly series: number;
  readonly x: number;
}

/** `compare` resolved: a change along one series, or a gap between two series at one x. */
export interface Comparison {
  readonly kind: "change" | "gap";
  readonly from: Observation;
  readonly to: Observation;
}

/** How values print: the chart's affixes and the deck language. */
export interface ValueStyle {
  readonly affixes: Affixes;
  readonly locale?: string;
}

function resolvePoint(
  prop: "compare.from" | "compare.to",
  point: unknown,
  series: readonly Series[],
  x: readonly string[],
): Observation {
  if (typeof point !== "object" || point === null)
    invalid(TEMPLATE, prop, "be a point with a series and an x label", point);
  const labels = series.map(({ label }) => label);
  return {
    series: resolveLabel(
      TEMPLATE,
      `${prop}.series`,
      Reflect.get(point, "series"),
      labels,
      "series",
    ),
    x: resolveLabel(TEMPLATE, `${prop}.x`, Reflect.get(point, "x"), x, "x label"),
  };
}

/**
 * Resolves `compare` against validated series and x labels.
 *
 * @throws {Error} When `compare` is not an object, `focus` is also set, a point is missing or
 *   names an absent or repeated label, both points are the same, or the points differ in both
 *   series and x.
 */
export function resolveComparison(
  compare: unknown,
  focus: unknown,
  series: readonly Series[],
  x: readonly string[],
): Comparison {
  if (typeof compare !== "object" || compare === null || Array.isArray(compare))
    invalid(TEMPLATE, "compare", "be an object with from and to points", compare);
  if (focus !== undefined) invalid(TEMPLATE, "focus", "be left out when compare is set", focus);
  const from = resolvePoint("compare.from", Reflect.get(compare, "from"), series, x);
  const to = resolvePoint("compare.to", Reflect.get(compare, "to"), series, x);
  const sameSeries = from.series === to.series;
  const sameX = from.x === to.x;
  if (sameSeries && sameX) invalid(TEMPLATE, "compare", "name two different points", compare);
  if (!sameSeries && !sameX)
    invalid(
      TEMPLATE,
      "compare",
      "be one series at two x labels, or two series at one x label",
      compare,
    );
  return { kind: sameSeries ? "change" : "gap", from, to };
}

/** The fraction digits a value prints with, by the rule `numberFormat` uses. */
function fractionDigits(value: number): number {
  if (Number.isInteger(value)) return 0;
  return Number.isInteger(value * 10) ? 1 : 2;
}

/** A positive amount at the fewest digits that keep it above zero, or `<` the smallest step. */
function printedAmount(amount: number, digits: number, { affixes, locale }: ValueStyle): string {
  for (let places = digits; places <= digits + EXTRA_DIGITS; places++) {
    if (Math.round(amount * 10 ** places) === 0) continue;
    return formatValue(
      amount,
      new Intl.NumberFormat(locale, { maximumFractionDigits: places }),
      affixes,
    );
  }
  const places = digits + EXTRA_DIGITS;
  const step = new Intl.NumberFormat(locale, { maximumFractionDigits: places });
  return `<${formatValue(10 ** -places, step, affixes)}`;
}

/**
 * How the difference `to - from` prints: a signed change (`−8k`, `No change`) along one series,
 * an unsigned gap (`7k gap`, `Tied`) between two. A nonzero difference never prints as zero.
 */
export function differenceText(
  kind: Comparison["kind"],
  from: number,
  to: number,
  style: ValueStyle,
): string {
  const difference = to - from;
  if (difference === 0) return kind === "change" ? "No change" : "Tied";
  const digits = Math.max(fractionDigits(from), fractionDigits(to));
  const amount = printedAmount(Math.abs(difference), digits, style);
  if (kind === "gap") return `${amount} gap`;
  return `${difference < 0 ? "−" : "+"}${amount}`;
}

/** A point's value as the chart prints it elsewhere: `42k`. */
export function valueText(value: number, { affixes, locale }: ValueStyle): string {
  return formatValue(value, numberFormat(value, locale), affixes);
}

/** A point on a change, named by its x label: `Apr 50k`. */
export function changePointText(xLabel: string, value: number, style: ValueStyle): string {
  return `${xLabel} ${valueText(value, style)}`;
}

/** Where a gap's x sits on the axis, which decides what its point labels must name. */
export interface GapPlace {
  readonly xLabel: string;
  /** Whether the axis prints this x label; a label the axis skips names it instead. */
  readonly shown: boolean;
  /** Whether this is the last x, where each end label already names its series. */
  readonly last: boolean;
}

/**
 * A point on a gap: `Harbour 42k`, `Harbour, Day 14 42k` when the axis skips the x label, and
 * `42k` at the last x, beside the end label that names the series.
 */
export function gapPointText(
  series: string,
  value: number,
  { xLabel, shown, last }: GapPlace,
  style: ValueStyle,
): string {
  const printed = valueText(value, style);
  if (last) return printed;
  return shown ? `${series} ${printed}` : `${series}, ${xLabel} ${printed}`;
}
