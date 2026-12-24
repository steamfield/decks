/** A native table that builds in row order and then focuses a cell or row. */
import { duration, ease, type gsap, rise, stagger } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type CSSProperties, type ReactNode, useRef } from "react";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import styles from "./data-table.module.css";
import type { DataProps } from "./data-template-props";
import { addStepBack } from "./step-back";
import { invalid, requireCount, requireIndex, requireText } from "./validate";

function validate({ template, columns, rows, highlight }: DataProps<"data-table">): void {
  requireCount(template, "columns", columns, 2, 6);
  for (const [index, label] of columns.entries()) {
    requireText(template, `columns[${index}]`, label, 14);
  }
  requireCount(template, "rows", rows, 2, 7);
  for (const [index, row] of rows.entries()) {
    const prop = `rows[${index}]`;
    if (!Array.isArray(row) || row.length !== columns.length)
      invalid(template, prop, `have one cell per column (${columns.length})`, row);
    for (const [cell, text] of row.entries()) requireText(template, `${prop}[${cell}]`, text, 14);
  }
  requireIndex(template, "highlight.row", highlight?.row, rows.length);
  const { column } = highlight;
  if (column !== undefined && (!Number.isInteger(column) || column < 1 || column >= columns.length))
    invalid(
      template,
      "highlight.column",
      `be an integer from 1 to ${columns.length - 1}; leave it out to highlight the row`,
      column,
    );
}

/**
 * Reveals a table of authored strings, then brings one cell or row forward.
 *
 * @throws {Error} When a heading, row, cell or highlight violates the template limits.
 */
export function DataTable(props: DataProps<"data-table">): ReactNode {
  validate(props);
  const data = theme().data;
  const { at = 0, accent = data.accent, title, source, columns, rows, highlight } = props;
  const frame = useChartFrame();
  const table = useRef<HTMLTableElement>(null);
  const { clicks } = useSlide();
  const focused = clicks > at;
  const color = ink(accent, 3);
  const tableSize: CSSProperties & Record<"--row-count", number> = { "--row-count": rows.length };

  function reveal(tl: gsap.core.Timeline) {
    addFrameEntrance(tl, frame);
    const lines = Array.from(table.current?.rows ?? []);
    const spread = Math.min(duration.base + stagger, stagger * 2 * rows.length);
    lines.forEach((row, index) => {
      const rank = index / rows.length;
      const start = spread * rank * (2 - rank);
      tl.fromTo(
        row,
        { visibility: "hidden", clipPath: "inset(0% 100% 0% 0%)" },
        {
          visibility: "visible",
          clipPath: "inset(0% -1% 0% 0%)",
          duration: duration.base + stagger,
          ease: ease.heavy,
        },
        start,
      );
      // Each figure clears its cell's baseline just behind the advancing rule.
      Array.from(row.cells).forEach((cell, column) => {
        tl.fromTo(
          cell.firstElementChild,
          { yPercent: rise.clear, clipPath: "inset(0% 0% 120% 0%)" },
          {
            yPercent: 0,
            clipPath: "inset(-20% 0% -20% 0%)",
            duration: duration.slow,
            ease: ease.land,
          },
          start + ((duration.base + stagger) * column) / (columns.length - 1),
        );
      });
    });
  }

  function focus(tl: gsap.core.Timeline) {
    const start = tl.duration();
    const { row, column } = highlight;
    const body = Array.from(table.current?.tBodies[0]?.rows ?? []);
    const cells = Array.from(body[row]?.cells ?? []);
    const targets = column === undefined ? cells : cells.slice(column, column + 1);
    const others = body.filter((_, index) => index !== row);
    const texts = others.flatMap((entry) =>
      Array.from(entry.cells, (cell) => cell.firstElementChild),
    );
    const timing = { duration: duration.slow, ease: ease.heavy };
    addStepBack(tl, { marks: [], texts }, start, timing);
    if (column !== undefined)
      tl.fromTo(
        cells[0]?.firstElementChild ?? null,
        { color: data.label },
        { color: data.value, ...timing, immediateRender: false },
        start,
      );
    for (const cell of targets) {
      const heading = cell.cellIndex === 0;
      tl.fromTo(
        cell.firstElementChild,
        {
          color: heading ? data.label : data.value,
          fontWeight: data[heading ? "label-weight" : "value-weight"],
        },
        { color, fontWeight: data["value-weight"], ...timing, immediateRender: false },
        start,
      );
    }
  }

  useTemplateMotion(at, reveal, [focus]);

  return (
    <ChartFrame
      template="data-table"
      frame={frame}
      title={title}
      label={`Data table, ${rows.length} rows, ${columns.length} columns`}
      source={source}
      hidden={clicks < at}
    >
      <div className={styles.tableSpace}>
        <table className={styles.table} ref={table} style={tableSize}>
          <thead>
            <tr>
              {Array.from(columns.entries(), ([index, label]) => (
                <th key={`${index}-${label}`} scope="col">
                  <span>{label}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from(rows.entries(), ([index, row]) => {
              const current = focused && highlight.row === index;
              return (
                <tr
                  key={`${index}-${row[0]}`}
                  aria-current={current && highlight.column === undefined ? "true" : undefined}
                >
                  {Array.from(row.entries(), ([column, text]) => {
                    const Cell = column === 0 ? "th" : "td";
                    const cellCurrent = current && highlight.column === column ? "true" : undefined;
                    return (
                      <Cell
                        key={`${column}-${text}`}
                        scope={column === 0 ? "row" : undefined}
                        aria-current={cellCurrent}
                      >
                        <span>{text}</span>
                      </Cell>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </ChartFrame>
  );
}
