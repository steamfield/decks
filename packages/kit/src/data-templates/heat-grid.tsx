/** A table that reveals a pattern by shade and then calls out one cell. */
import { duration, ease, type gsap, stagger } from "@react-decks/motion";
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
  requireIndex(template, "focus.row", focus?.row, rows.length);
  requireIndex(template, "focus.column", focus?.column, columns.length);
}

function addGridEntrance(tl: gsap.core.Timeline, frame: ChartFrameParts, table: HTMLTableElement) {
  const start = addFrameEntrance(tl, frame);
  const reveal = { opacity: 1, duration: duration.quick, ease: ease.snap };
  tl.fromTo(table.querySelectorAll("th"), { opacity: 0 }, reveal, start);
  const cells = Array.from(table.tBodies).flatMap((body) =>
    Array.from(body.querySelectorAll("td")),
  );
  const gap = Math.min(stagger / 2, duration.base / Math.max(1, cells.length - 1));
  // DOM order carries the cascade across a row and then down, even at the largest grid size.
  cells.forEach((cell, index) => {
    tl.fromTo(
      cell.querySelectorAll(`.${styles.fill}, .${styles.value}`),
      { opacity: 0 },
      reveal,
      start + duration.quick + index * gap,
    );
  });
}

function addGridFocus(
  tl: gsap.core.Timeline,
  table: HTMLTableElement,
  focus: DataProps<"heat-grid">["focus"],
) {
  const time = tl.duration();
  const timing = { duration: duration.base, ease: ease.snap };
  const row = table.tBodies[0]?.rows[focus.row];
  const cell = row?.cells[focus.column + 1];
  const column = table.tHead?.rows[0]?.cells[focus.column + 1];
  const others = (selector: string) =>
    Array.from(table.querySelectorAll(selector)).filter((part) => part.parentElement !== cell);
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
  tl.fromTo(
    cell?.querySelector(`.${styles.value}`) ?? null,
    { fontWeight: Number(data["value-weight"]) },
    { ...timing, fontWeight: Number(data["title-weight"]), immediateRender: false },
    time,
  );
  tl.fromTo(
    cell?.querySelector(`.${styles.ring}`) ?? null,
    { opacity: 0 },
    { ...timing, opacity: 1 },
    time,
  );
}

/**
 * Fills a heat grid row by row, then rings the focus cell and dims its surroundings.
 *
 * @throws {Error} When a grid prop is outside the limits of the template.
 */
export function HeatGrid(props: DataProps<"heat-grid">): ReactNode {
  validate(props);
  const { data, shape } = theme();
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
      if (table.current) addGridEntrance(tl, frame, table.current);
    },
    [
      (tl) => {
        if (table.current) addGridFocus(tl, table.current, focus);
      },
    ],
  );

  return (
    <ChartFrame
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
                    <span
                      className={styles.fill}
                      role="img"
                      aria-label={`${label}, ${columns[j]}: ${shown}`}
                      aria-current={isFocus && clicks >= at + 1 ? "true" : undefined}
                      style={{
                        backgroundColor: `color-mix(in srgb, ${fill} ${tint}%, transparent)`,
                      }}
                    />
                    <span className={styles.value} aria-hidden="true">
                      {shown}
                    </span>
                    {isFocus && (
                      <span
                        className={styles.ring}
                        style={{ borderWidth: `max(1px, ${shape.hairline})` }}
                        aria-hidden="true"
                      />
                    )}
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
