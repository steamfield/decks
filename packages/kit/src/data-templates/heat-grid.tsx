/** A table that reveals a pattern by shade and then calls out one cell. */
import { duration, ease, type gsap } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, useRef } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, type ChartFrameParts, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import styles from "./heat-grid.module.css";
import { heatGridLayout } from "./heat-grid-layout";
import { addStepBack } from "./step-back";
import { invalid, requireAmount, requireCount, requireIndex, requireText } from "./validate";

function validate({ template, columns, rows, focus }: DataProps<"heat-grid">): void {
  requireCount(template, "columns", columns, 2, 8);
  for (const [i, heading] of columns.entries()) requireText(template, `columns[${i}]`, heading, 6);
  requireCount(template, "rows", rows, 2, 7);
  for (const [i, row] of rows.entries()) {
    if (!row || typeof row !== "object")
      invalid(template, `rows[${i}]`, "be a row with a label and values", row);
    requireText(template, `rows[${i}].label`, row.label, 12);
    if (!Array.isArray(row.values) || row.values.length !== columns.length)
      invalid(
        template,
        `rows[${i}].values`,
        `have one value per column (${columns.length})`,
        row.values,
      );
    for (const [j, value] of row.values.entries())
      requireAmount(template, `rows[${i}].values[${j}]`, value);
  }
  if (!focus || typeof focus !== "object")
    invalid(template, "focus", "be a cell { row, column }", focus);
  requireIndex(template, "focus.row", focus.row, rows.length);
  requireIndex(template, "focus.column", focus.column, columns.length);
}

function addGridEntrance(
  tl: gsap.core.Timeline,
  frame: ChartFrameParts,
  table: HTMLTableElement,
  tints: number[][],
) {
  const start = addFrameEntrance(tl, frame);
  const closed = { clipPath: "inset(120% 0 -20%)" };
  const open = { clipPath: "inset(-20% 0 -20%)", duration: duration.base, ease: ease.draw };
  tl.fromTo(table.querySelectorAll("th"), closed, open, 0);
  const temperatures = tints.flat();
  const hottest = temperatures.indexOf(Math.max(...temperatures));
  const width = tints[0]?.length ?? 1;
  const distances = temperatures.map((_, i) =>
    Math.hypot(
      (i % width) - (hottest % width),
      Math.floor(i / width) - Math.floor(hottest / width),
    ),
  );
  const radius = Math.max(...distances);
  table.querySelectorAll("tbody td").forEach((cell, i) => {
    const reach = start + ((duration.slow - duration.quick) * (distances[i] ?? 0)) / radius;
    // The wrapper carries the heat so an early focus can dim the ink independently.
    tl.fromTo(
      cell.firstElementChild,
      { opacity: 0 },
      { opacity: 1, duration: duration.slow, ease: ease.land },
      reach,
    );
    tl.fromTo(cell.querySelector(`.${styles.value}`), closed, open, reach + duration.quick);
  });
}

function addGridFocus(
  tl: gsap.core.Timeline,
  table: HTMLTableElement,
  focus: DataProps<"heat-grid">["focus"],
) {
  const time = tl.duration();
  const timing = { duration: duration.slow, ease: ease.land };
  const row = table.tBodies[0]?.rows[focus.row];
  const cell = row?.cells[focus.column + 1];
  const column = table.tHead?.rows[0]?.cells[focus.column + 1];
  const others = (selector: string) =>
    Array.from(table.querySelectorAll(selector)).filter((part) => !cell?.contains(part));
  const headings = Array.from(table.querySelectorAll("th")).filter(
    (heading) => heading !== row?.cells[0] && heading !== column,
  );
  addStepBack(
    tl,
    { marks: others(`.${styles.fill}`), texts: [...others(`.${styles.value}`), ...headings] },
    time,
    timing,
  );
  const { data } = theme();
  const valueWeight = Number(data["value-weight"]);
  tl.fromTo(
    cell?.querySelector(`.${styles.value}`) ?? null,
    { fontWeight: valueWeight },
    {
      ...timing,
      fontWeight: Math.max(Number(data["title-weight"]), valueWeight),
      immediateRender: false,
    },
    time,
  );
  tl.fromTo(
    cell?.querySelector(`.${styles.ring}`) ?? null,
    { clipPath: "inset(0 100% 0 0)" },
    { ...timing, clipPath: "inset(0 0% 0 0)" },
    time,
  );
}

/**
 * Fills a heat grid from its hottest cell, then rings the focus cell and dims its surroundings.
 *
 * @throws {Error} When a grid prop is outside the limits of the template.
 */
export function HeatGrid(props: DataProps<"heat-grid">): ReactNode {
  validate(props);
  const { data } = theme();
  const {
    columns,
    rows,
    focus,
    at = 0,
    accent = data.accent,
    title,
    source,
    prefix,
    suffix,
  } = props;
  const tints = heatGridLayout(rows.map(({ values }) => values));
  const fill = ink(accent, 3);
  // Keep a short grid substantial and leave breathing room below seven rows.
  const rowHeight = `${Math.min(2.4, 9 / rows.length)}em`;
  const frame = useChartFrame();
  const table = useRef<HTMLTableElement>(null);
  const { clicks } = useSlide();
  const locale = useNumberLocale();

  useTemplateMotion(
    at,
    (tl) => {
      if (table.current) addGridEntrance(tl, frame, table.current, tints);
    },
    [
      (tl) => {
        if (table.current) addGridFocus(tl, table.current, focus);
      },
    ],
  );

  return (
    <ChartFrame
      template="heat-grid"
      frame={frame}
      title={title}
      label={`Heat grid, ${rows.length} rows by ${columns.length} columns`}
      source={source}
      hidden={clicks < at}
    >
      <table
        className={styles.grid}
        ref={table}
        style={{ maxWidth: `${5 + columns.length * 5}em` }}
      >
        <thead>
          <tr>
            <td aria-hidden="true" className={styles.corner} />
            {Array.from(columns.entries(), ([index, heading]) => (
              <th key={index} scope="col">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from(rows.entries(), ([i, { label, values }]) => (
            <tr key={i} style={{ height: rowHeight }}>
              <th scope="row">{label}</th>
              {Array.from(values.entries(), ([j, value]) => {
                const tint = tints[i]?.[j] ?? 6;
                const shown = formatValue(value, numberFormat(value, locale), { prefix, suffix });
                const isFocus = i === focus.row && j === focus.column;
                return (
                  <td key={j} className={styles.cell}>
                    <span>
                      <span
                        className={styles.fill}
                        role="img"
                        aria-label={shown}
                        aria-current={isFocus && clicks >= at + 1 ? "true" : undefined}
                        style={{
                          backgroundColor: `color-mix(in srgb, ${fill} ${tint}%, transparent)`,
                        }}
                      />
                    </span>
                    <span className={styles.value} aria-hidden="true">
                      {shown}
                    </span>
                    {isFocus && <span className={styles.ring} aria-hidden="true" />}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </ChartFrame>
  );
}
