/**
 * A sequence of columns that builds in time order, then highlights the change between two
 * periods: the first and last, or the pair the author names in `compare`.
 */
import { duration, ease, gsap, stagger, useTween } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, type RefObject, useMemo, useRef } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import type { Datum } from "../motion-templates/motion-template-props";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, addTakeawaySwap, ChartFrame, useChartFrame } from "./chart-frame";
import { type ColumnComparison, formatChange, resolveColumnCompare } from "./column-compare";
import styles from "./column-growth.module.css";
import { columnGrowthLayout } from "./column-growth-layout";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import { addStepBack } from "./step-back";
import { requireAmount, requireCount, requireText } from "./validate";
import { bandLabelLimit, ValuePlot } from "./value-plot";

const NAME = "column-growth";

/**
 * Builds a column chart on one click and accents the compared period with its change on the
 * next. `build="together"` lands the emphasis on the entrance click.
 *
 * @throws {Error} When a prop is invalid, every column is 0, or `compare` names columns or a
 *   change kind the data cannot support.
 */
export function ColumnGrowth({
  at = 0,
  accent,
  title,
  source,
  columns,
  prefix = "",
  suffix = "",
  build = "steps",
  compare,
  takeaway,
}: DataProps<"column-growth">): ReactNode {
  requireColumns(columns);
  const comparison = resolveColumnCompare(columns, compare, suffix);
  const axis = columnGrowthLayout(columns, comparison);
  const frame = useChartFrame();
  const labelRow = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const annotation = useRef<HTMLParagraphElement>(null);
  const progress = useTween(Object.fromEntries(columns.map((_, index) => [index, 0])));
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const formattedColumns = useMemo(
    () => columns.map((column) => ({ ...column, formatter: numberFormat(column.value, locale) })),
    [columns, locale],
  );
  const affixes = { prefix, suffix };
  const last = columns.length - 1;
  const labels = columns.map(({ label }) => label);
  const { from, to } = comparison;
  const change = formatChange(
    columns[from]?.value ?? 0,
    columns[to]?.value ?? 0,
    comparison.kind,
    locale,
    affixes,
  );
  const palette = theme().data;
  const focusColor = ink(accent ?? palette.accent, 3);
  const together = build === "together";
  const emphasized = clicks >= (together ? at : at + 1);

  const addEmphasis = (tl: gsap.core.Timeline) => {
    // The comparison lands as the compared column comes forward, once all values are readable.
    const start = tl.duration() - (together ? stagger * 2 : 0);
    addComparisonFocus(tl, { list, labelRow, annotation }, comparison, focusColor, start);
    if (!together) addTakeawaySwap(tl, frame, start);
  };

  useTemplateMotion(
    at,
    (tl) => {
      addFrameEntrance(tl, frame);
      // Cap the spread so eight columns still land in a single overlapping build.
      const spread = Math.min(duration.base - stagger, stagger * 2 * last);
      const chase = gsap.parseEase(ease.heavy);
      columns.forEach((_, index) => {
        const rank = index / last;
        tl.fromTo(
          progress,
          { [index]: 0 },
          { [index]: 1, duration: duration.long, ease: ease.heavy },
          spread * ((rank + chase(rank)) / 2),
        );
      });
      if (together) addEmphasis(tl);
    },
    together ? [] : [addEmphasis],
  );

  return (
    <ChartFrame
      template="column-growth"
      frame={frame}
      title={together && takeaway !== undefined ? takeaway : title}
      takeaway={together ? undefined : takeaway}
      takeawayShown={emphasized}
      label={`Column chart, ${columns.length} periods, ${labels[0]} to ${labels[last]}`}
      source={source}
      hidden={clicks < at}
    >
      <div className={axis.calloutNeedsRoom ? `${styles.plot} ${styles.calloutRoom}` : styles.plot}>
        <ValuePlot axis={axis} labels={labels} spread="bands" ticks={false} labelRow={labelRow}>
          <p
            data-deck-part="finding"
            data-deck-current={emphasized ? "" : undefined}
            className={
              axis.calloutSide === "right" ? `${styles.change} ${styles.decline}` : styles.change
            }
            ref={annotation}
            // Read once the emphasis shows it; before that it would announce a hidden callout.
            aria-hidden={!emphasized}
          >
            <span
              className={styles.percent}
              style={{ color: axis.calloutSide === "right" ? palette.fall : focusColor }}
            >
              {change}
            </span>{" "}
            <span className={styles.period}>
              {labels[from]} to {labels[to]}
            </span>
          </p>
          <ul className={styles.columns} ref={list}>
            {Array.from(formattedColumns.entries(), ([index, { label, value, formatter }]) => {
              const grown = progress[index] ?? 0;
              return (
                <li
                  // Labels can repeat, and the data template remounts when their order changes.
                  key={`${index}-${label}`}
                  className={styles.column}
                  style={{ height: `${(axis.heights[index] ?? 0) * grown}%` }}
                >
                  <span
                    className={styles.mark}
                    role="img"
                    aria-label={`${label}: ${formatValue(value, formatter, affixes)}`}
                    aria-current={index === to && emphasized ? "true" : undefined}
                  />
                  <span
                    aria-hidden="true"
                    className={styles.value}
                    style={{ visibility: grown === 0 ? "hidden" : undefined }}
                  >
                    {formatValue(value * grown, formatter, affixes)}
                  </span>
                </li>
              );
            })}
          </ul>
        </ValuePlot>
      </div>
    </ChartFrame>
  );
}

/**
 * Checks the column list and each column's label and value.
 *
 * @throws {Error} When there are not 2 to 8 columns, a label is blank or too long for the axis,
 *   or a value is negative or not finite.
 */
function requireColumns(columns: readonly Datum[]): void {
  requireCount(NAME, "columns", columns, 2, 8);
  const labelLimit = bandLabelLimit(columns.length);
  columns.forEach((column, index) => {
    requireText(NAME, `columns[${index}].label`, column?.label, labelLimit);
    requireAmount(NAME, `columns[${index}].value`, column?.value);
  });
}

/**
 * Adds the emphasis at `start`: the `to` column and its value take the accent, the callout
 * rises, and every column outside the comparison steps back. Without a named pair the first
 * column steps back too, as the chart always has; a named `from` stays at full strength.
 */
function addComparisonFocus(
  tl: gsap.core.Timeline,
  parts: {
    readonly list: RefObject<HTMLUListElement | null>;
    readonly labelRow: RefObject<HTMLDivElement | null>;
    readonly annotation: RefObject<HTMLParagraphElement | null>;
  },
  { from, to, named }: ColumnComparison,
  focusColor: string,
  start: number,
): void {
  const palette = theme().data;
  const items = Array.from(parts.list.current?.children ?? []);
  const periods = Array.from(parts.labelRow.current?.children ?? []);
  const forward = (index: number) => index === to || (named && index === from);
  const back = items.flatMap((item, index) => (forward(index) ? [] : [{ item, index }]));
  const focused = items[to];
  const timing = { duration: duration.base + stagger, ease: ease.heavy };
  tl.fromTo(
    focused?.firstElementChild ?? null,
    { backgroundColor: palette.mark },
    { backgroundColor: focusColor, ...timing },
    start,
  );
  tl.fromTo(
    focused?.lastElementChild ?? null,
    { color: palette.value },
    { color: focusColor, ...timing },
    start,
  );
  addStepBack(
    tl,
    {
      marks: back.map(({ item }) => item.firstElementChild),
      texts: back.flatMap(({ item, index }) => [item.lastElementChild, periods[index] ?? null]),
    },
    start,
    timing,
  );
  tl.fromTo(
    parts.annotation.current,
    { opacity: 0, clipPath: "inset(100% -10% 0% -10%)" },
    { opacity: 1, clipPath: "inset(-10% -10% -10% -10%)", ...timing },
    start,
  );
}
