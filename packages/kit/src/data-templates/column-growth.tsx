/** A sequence of columns that builds in time order, then highlights the first-to-last change. */
import { duration, ease, rise, stagger, useTween } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, useMemo, useRef } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import styles from "./column-growth.module.css";
import { columnGrowthLayout } from "./column-growth-layout";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import { addStepBack } from "./step-back";
import { invalid, requireAmount, requireCount, requireText } from "./validate";
import { bandLabelLimit, ValuePlot } from "./value-plot";

/**
 * Builds a column chart on one click and accents the last period with the net change on the next.
 *
 * @throws {Error} When a prop is invalid or the first column's value is zero.
 */
export function ColumnGrowth({
  at = 0,
  accent,
  title,
  source,
  columns,
  prefix = "",
  suffix = "",
}: DataProps<"column-growth">): ReactNode {
  const name = "column-growth";
  requireCount(name, "columns", columns, 2, 8);
  const labelLimit = bandLabelLimit(columns.length);
  columns.forEach((column, index) => {
    requireText(name, `columns[${index}].label`, column?.label, labelLimit);
    requireAmount(name, `columns[${index}].value`, column?.value);
    if (index === 0 && column.value === 0)
      invalid(name, "columns[0].value", "be a finite number above 0", column.value);
  });

  const axis = columnGrowthLayout(columns);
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
  const change = formatValue(axis.change, numberFormat(axis.change, locale), {
    suffix: "%",
    signed: true,
  });
  const palette = theme().data;
  const focusColor = ink(accent ?? palette.accent, 3);

  useTemplateMotion(
    at,
    (tl) => {
      const start = addFrameEntrance(tl, frame);
      // Cap the spread so eight columns still land in a single overlapping build.
      const spread = Math.min(duration.base, stagger * 3 * last);
      columns.forEach((_, index) => {
        tl.fromTo(
          progress,
          { [index]: 0 },
          { [index]: 1, duration: duration.slow, ease: ease.snap },
          start + (spread * index) / last,
        );
      });
    },
    [
      (tl) => {
        // The comparison lands as the last column comes forward, once all the values are readable.
        const start = tl.duration();
        const items = Array.from(list.current?.children ?? []);
        const earlier = items.slice(0, -1);
        const focused = items.at(-1);
        const earlierText = [
          ...earlier.map((item) => item.lastElementChild),
          ...Array.from(labelRow.current?.children ?? []).slice(0, -1),
        ];
        const timing = { duration: duration.base, ease: ease.snap };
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
          { marks: earlier.map((item) => item.firstElementChild), texts: earlierText },
          start,
          timing,
        );
        tl.fromTo(
          annotation.current,
          { opacity: 0, yPercent: rise.clear },
          { opacity: 1, yPercent: 0, ...timing },
          start,
        );
      },
    ],
  );

  return (
    <ChartFrame
      frame={frame}
      title={title}
      label={`Column chart, ${columns.length} periods, ${labels[0]} to ${labels[last]}`}
      source={source}
      hidden={clicks < at}
    >
      <div className={axis.calloutNeedsRoom ? `${styles.plot} ${styles.calloutRoom}` : styles.plot}>
        <ValuePlot axis={axis} labels={labels} spread="bands" ticks={false} labelRow={labelRow}>
          <p
            className={
              axis.calloutSide === "right" ? `${styles.change} ${styles.decline}` : styles.change
            }
            ref={annotation}
            aria-hidden="true"
          >
            <span
              className={styles.percent}
              style={{ color: axis.calloutSide === "right" ? palette.fall : focusColor }}
            >
              {change}
            </span>{" "}
            <span className={styles.period}>
              {labels[0]} to {labels[last]}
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
                    aria-current={index === last && clicks > at ? "true" : undefined}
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
