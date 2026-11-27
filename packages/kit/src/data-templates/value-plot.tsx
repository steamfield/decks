/**
 * A plot box with a value axis on its left, a faint rule across it at each tick and a row of
 * category labels under it. Templates
 * place their marks inside it in percent: `bottom` or `height` against the axis ceiling, `left`
 * from `categoryLeft`.
 */
import { type ReactNode, type RefObject, useMemo } from "react";
import { useNumberLocale } from "../motion-templates/format-number";
import { formatValue } from "./format-value";
import type { ValueAxis } from "./value-axis";
import styles from "./value-plot.module.css";

/**
 * How categories spread across the plot: `"bands"` centres each in an equal band (columns),
 * `"points"` runs the first to the left edge and the last to the right (a line).
 */
export type CategorySpread = "bands" | "points";

/**
 * Where category `index` of `count` sits across the plot, as a percentage from the left.
 *
 * @param count - At least 1 for bands and at least 2 for points.
 */
export function categoryLeft(index: number, count: number, spread: CategorySpread): number {
  return spread === "bands" ? ((index + 0.5) / count) * 100 : (index / (count - 1)) * 100;
}

/**
 * The most characters a category label may have when `count` bands share the plot: 5 at eight
 * bands, 10 at four, never more than 12. Templates on a band axis validate their labels with it.
 */
export function bandLabelLimit(count: number): number {
  return Math.min(12, Math.floor(40 / count));
}

function edgeClass(index: number, count: number, spread: CategorySpread): string | undefined {
  if (spread !== "points") return undefined;
  if (index === 0) return styles.first;
  return index === count - 1 ? styles.last : undefined;
}

/**
 * The axis, the plot and the category labels around a template's marks. The plot keeps 1.2em
 * clear above the axis ceiling, so a value printed over a full-height mark has room.
 */
export function ValuePlot({
  axis,
  labels,
  shown,
  spread,
  ticks = true,
  prefix,
  suffix,
  above,
  aside,
  labelRow,
  children,
}: {
  axis: ValueAxis;
  /** One label per category, in order. */
  labels: readonly string[];
  /** The indexes of the labels to print; every label when omitted. */
  shown?: readonly number[];
  spread: CategorySpread;
  /**
   * Whether the value axis prints its ticks. Pass `false` when every mark prints its own
   * value: the ticks would say the same thing twice, and only the baseline stays.
   */
  ticks?: boolean;
  /** Affixes shared by the tick labels and chart values. */
  prefix?: string;
  suffix?: string;
  /** A line of content over the plot, such as a change between two columns. */
  above?: ReactNode;
  /** Content beside the plot that shares its height, such as a line's end labels. */
  aside?: ReactNode;
  /**
   * Receives one child per category, including empty children for skipped labels. A template's
   * timeline can use the category index to step the label back with its mark.
   */
  labelRow?: RefObject<HTMLDivElement | null>;
  /** The marks, positioned in percent of the plot. */
  children: ReactNode;
}): ReactNode {
  const locale = useNumberLocale();
  const format = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: axis.digits }),
    [axis.digits, locale],
  );
  const affixes = { prefix, suffix };
  return (
    <div className={styles.plot}>
      <div className={styles.above} aria-hidden="true">
        {above}
      </div>
      {ticks ? (
        <div className={styles.ticks} aria-hidden="true">
          {axis.ticks.map((tick) => (
            <span key={tick} style={{ bottom: `${(tick / axis.ceiling) * 100}%` }}>
              {/* Zero is zero in any unit: "0", not "0k" or "$0". */}
              {tick === 0 ? format.format(0) : formatValue(tick, format, affixes)}
            </span>
          ))}
          <span className={styles.reserve}>{formatValue(axis.ceiling, format, affixes)}</span>
        </div>
      ) : null}
      <div className={styles.marks}>
        {ticks
          ? axis.ticks
              .slice(1)
              .map((tick) => (
                <span
                  key={tick}
                  className={styles.rule}
                  aria-hidden="true"
                  style={{ bottom: `${(tick / axis.ceiling) * 100}%` }}
                />
              ))
          : null}
        {children}
      </div>
      <div className={styles.aside} aria-hidden="true">
        {aside}
      </div>
      <div className={styles.labels} ref={labelRow} aria-hidden="true">
        {Array.from(labels.entries(), ([index, label]) =>
          shown && !shown.includes(index) ? (
            <span key={index} aria-hidden="true" />
          ) : (
            <span
              key={index}
              className={edgeClass(index, labels.length, spread)}
              style={{ left: `${categoryLeft(index, labels.length, spread)}%` }}
            >
              {label}
            </span>
          ),
        )}
      </div>
    </div>
  );
}
