/**
 * Where a line trend's comparison sits: the dots, the accented segment or the bracket, and the
 * labels with their leaders, in percent of the plot. The words come from `line-compare-text`.
 * Pure, so each rule is checked without rendering.
 */
import type { Series } from "./data-template-props";
import {
  type Comparison,
  changePointText,
  differenceText,
  gapPointText,
  type Observation,
  type ValueStyle,
  valueText,
} from "./line-compare-text";
import { LABEL_HEIGHT } from "./line-trend-layout";

/** How close to a plot edge, in percent, a label hangs inward instead of centring. */
const EDGE = 15;
/** How close two labels' anchors are, in percent of the plot width, before they can collide. */
const NEAR = 20;

/** A point in the plot, in percent from its left and top edges. */
export interface PlotPoint {
  readonly left: number;
  readonly top: number;
}

/** A label hung above or below its anchor, centred on it or hanging inward from an edge. */
export interface HungLabel extends PlotPoint {
  readonly text: string;
  readonly side: "above" | "below";
  readonly align: "start" | "middle" | "end";
  /** The height of the dot a leader joins, when the label was moved off it to clear another. */
  readonly anchor?: number;
}

/** A label in the column beside a gap; `anchor` is the height it points at. */
export interface ColumnLabel {
  readonly text: string;
  readonly top: number;
  readonly anchor: number;
  /** Whether a leader joins the label to its anchor. */
  readonly leader: boolean;
}

/** What the comparison draws: dots at both points, its marks and labels, and its spoken name. */
export type CompareLayout =
  | {
      readonly kind: "change";
      readonly name: string;
      readonly dots: readonly PlotPoint[];
      /** The path between the two points, in the plot's 0 to 100 square. */
      readonly segment: string;
      /** The from label, the to label, then the difference. */
      readonly labels: readonly HungLabel[];
    }
  | {
      readonly kind: "gap";
      readonly name: string;
      readonly dots: readonly PlotPoint[];
      readonly left: number;
      /** The side the bracket and labels sit on: towards the middle of the plot. */
      readonly inward: "left" | "right";
      /** The bracket's ends, or undefined when the gap is shorter than a label. */
      readonly bracket: { readonly top: number; readonly bottom: number } | undefined;
      /** The upper point's label, the gap, then the lower point's label. */
      readonly labels: readonly ColumnLabel[];
    };

/** The input every layout rule reads: the validated data and the plot points of each series. */
export interface CompareInput {
  readonly series: readonly Series[];
  readonly x: readonly string[];
  /** The x indexes the axis prints; a point label names any other x itself. */
  readonly shownX: readonly number[];
  /** Each series' points, from `lineTrendLayout`. */
  readonly points: readonly (readonly PlotPoint[])[];
  readonly style: ValueStyle;
}

/** Lays out the comparison's dots, marks and labels in plot percent. */
export function compareLayout(comparison: Comparison, input: CompareInput): CompareLayout {
  return comparison.kind === "change"
    ? changeLayout(comparison, input)
    : gapLayout(comparison, input);
}

/** @throws {Error} When the observation is outside the data, which validation rules out. */
function valueAt(input: CompareInput, { series, x }: Observation): number {
  const value = input.series[series]?.values[x];
  if (value === undefined)
    throw new Error(`line-trend has no value for series ${series} at x ${x}`);
  return value;
}

/** @throws {Error} When the observation is outside the plot, which validation rules out. */
function pointAt(input: CompareInput, { series, x }: Observation): PlotPoint {
  const point = input.points[series]?.[x];
  if (!point) throw new Error(`line-trend has no point for series ${series} at x ${x}`);
  return point;
}

function alignAt(left: number): HungLabel["align"] {
  if (left < EDGE) return "start";
  return left > 100 - EDGE ? "end" : "middle";
}

/** Above a point that is at least as high as its neighbours, below one in a dip. */
function sideOf(line: readonly PlotPoint[], index: number, top: number): HungLabel["side"] {
  const neighbours = [line[index - 1], line[index + 1]].flatMap((point) =>
    point ? [point.top] : [],
  );
  const around = neighbours.reduce((sum, value) => sum + value, 0) / neighbours.length;
  return top <= around || top > 100 - LABEL_HEIGHT ? "above" : "below";
}

/** The line's height at `left`, between the points either side of it. */
function lineTopAt(line: readonly PlotPoint[], left: number): number {
  const after = line.findIndex((point) => point.left >= left);
  const next = line[after];
  const previous = line[after - 1];
  if (!next) return line.at(-1)?.top ?? 0;
  if (!previous || next.left === left) return next.top;
  const share = (left - previous.left) / (next.left - previous.left);
  return previous.top + (next.top - previous.top) * share;
}

/** The heights a hung label covers, top first. */
function span({ top, side }: Pick<HungLabel, "top" | "side">): [number, number] {
  return side === "above" ? [top - LABEL_HEIGHT, top] : [top, top + LABEL_HEIGHT];
}

function overlaps(label: HungLabel, other: HungLabel): boolean {
  const [top, bottom] = span(label);
  const [otherTop, otherBottom] = span(other);
  return Math.abs(other.left - label.left) < NEAR && top < otherBottom && otherTop < bottom;
}

/** Moves a label on its side until it clears the labels it overlaps. */
function clearOf(label: HungLabel, others: readonly HungLabel[]): HungLabel {
  const blocking = others.filter((other) => overlaps(label, other)).map(span);
  if (!blocking.length) return label;
  const top =
    label.side === "above"
      ? Math.min(label.top, ...blocking.map(([blockTop]) => blockTop))
      : Math.max(label.top, ...blocking.map(([, blockBottom]) => blockBottom));
  return { ...label, top };
}

/**
 * Beside the middle of the segment, on the side away from the line. A point label in the way
 * sends it to the other side, or, when both are taken, past the labels on the nearer side.
 */
function placeDifference(
  text: string,
  [start, end]: readonly [PlotPoint, PlotPoint],
  line: readonly PlotPoint[],
  points: readonly HungLabel[],
): HungLabel {
  const left = (start.left + end.left) / 2;
  const top = (start.top + end.top) / 2;
  const preferred = lineTopAt(line, left) < top ? "below" : "above";
  const other = preferred === "above" ? "below" : "above";
  const label = { text, left, top, align: alignAt(left) };
  const first = clearOf({ ...label, side: preferred }, points);
  const second = clearOf({ ...label, side: other }, points);
  if (first.top === top) return first;
  if (second.top === top) return second;
  return Math.abs(first.top - top) <= Math.abs(second.top - top) ? first : second;
}

function changeLayout({ from, to }: Comparison, input: CompareInput): CompareLayout {
  const line = input.points[from.series] ?? [];
  const hang = (end: Observation): HungLabel => {
    const point = pointAt(input, end);
    const text = changePointText(input.x[end.x] ?? "", valueAt(input, end), input.style);
    return { ...point, text, side: sideOf(line, end.x, point.top), align: alignAt(point.left) };
  };
  const start = hang(from);
  const end = clearOf(hang(to), [start]);
  const toTop = pointAt(input, to).top;
  const labels = [start, end.top === toTop ? end : { ...end, anchor: toTop }] as const;
  const values = [valueAt(input, from), valueAt(input, to)] as const;
  const difference = differenceText("change", ...values, input.style);
  const [low, high] = [Math.min(from.x, to.x), Math.max(from.x, to.x)];
  const segment = line
    .slice(low, high + 1)
    .map(({ left, top }, i) => `${i === 0 ? "M" : "L"}${left} ${top}`)
    .join(" ");
  const dots = [pointAt(input, from), pointAt(input, to)] as const;
  return {
    kind: "change",
    name: `${input.series[from.series]?.label}, ${labels[0].text} to ${labels[1].text}: ${difference}`,
    dots,
    segment,
    labels: [...labels, placeDifference(difference, dots, line, labels)],
  };
}

function gapLayout({ from, to }: Comparison, input: CompareInput): CompareLayout {
  const xLabel = input.x[from.x] ?? "";
  const place = {
    xLabel,
    shown: input.shownX.includes(from.x),
    last: from.x === input.x.length - 1,
  };
  const describe = (end: Observation) => {
    const label = input.series[end.series]?.label ?? "";
    const value = valueAt(input, end);
    return {
      ...pointAt(input, end),
      spoken: `${label} ${valueText(value, input.style)}`,
      text: gapPointText(label, value, place, input.style),
    };
  };
  const ends = [describe(from), describe(to)] as const;
  const values = [valueAt(input, from), valueAt(input, to)] as const;
  const difference = differenceText("gap", ...values, input.style);
  const [upper, lower] = ends[0].top <= ends[1].top ? ends : ([ends[1], ends[0]] as const);
  const middle = (upper.top + lower.top) / 2;
  const bracketed = lower.top - upper.top >= LABEL_HEIGHT;
  // Each point label sits just outside the gap, above the upper dot and below the lower one.
  const preferred = [upper.top - LABEL_HEIGHT / 2, middle, lower.top + LABEL_HEIGHT / 2];
  const tops = fitPlot([
    Math.min(upper.top - LABEL_HEIGHT / 2, middle - LABEL_HEIGHT),
    middle,
    Math.max(lower.top + LABEL_HEIGHT / 2, middle + LABEL_HEIGHT),
  ]);
  const anchors = [upper.top, middle, lower.top];
  const texts = [upper.text, difference, lower.text];
  return {
    kind: "gap",
    name: `${xLabel}, ${ends[0].spoken} and ${ends[1].spoken}: ${difference}`,
    dots: ends.map(({ left, top }) => ({ left, top })),
    left: upper.left,
    inward: upper.left > 50 ? "left" : "right",
    bracket: bracketed ? { top: upper.top, bottom: lower.top } : undefined,
    labels: texts.map((text, i) => {
      const top = tops[i] ?? 0;
      const leader = i === 1 ? !bracketed : top !== preferred[i];
      return { text, top, anchor: anchors[i] ?? 0, leader };
    }),
  };
}

/** Shifts a column of label heights, top first, so the column stays inside the plot. */
function fitPlot(tops: readonly number[]): number[] {
  const first = tops[0] ?? 0;
  const last = tops.at(-1) ?? 0;
  const shift = first < 0 ? -first : Math.min(0, 100 - last);
  return tops.map((top) => top + shift);
}
