/** A Mekko chart that builds column widths and mixes, then accents one cell. */
import { duration, ease } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { stackEndLabels } from "../geometry/scales";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import styles from "./mekko.module.css";
import { mekkoLayout } from "./mekko-layout";
import { addLineWipe, PlotLines } from "./plot-lines";
import { addStepBack } from "./step-back";
import { invalid, requireAmount, requireCount, requireIndex, requireText } from "./validate";

function usePlotMetrics(ref: RefObject<HTMLDivElement | null>) {
  const [metrics, setMetrics] = useState(() => {
    const centres: number[] = [];
    return { width: 0, height: 0, nameHeight: 0, shareWidth: 0, shareHeight: 0, centres };
  });
  useLayoutEffect(() => {
    const chart = ref.current;
    const plot = chart?.querySelector(`.${styles.plot}`);
    const share = chart?.querySelector(`.${styles.share}`);
    if (!chart || !plot || !share) return;
    const names = Array.from(chart.querySelectorAll(`.${styles.segment}`));
    const captions = Array.from(chart.querySelectorAll(`.${styles.caption}`));
    const measure = () => {
      const { left, width, height } = plot.getBoundingClientRect();
      if (!width || !height) return;
      const value = share.getBoundingClientRect();
      setMetrics({
        width,
        height,
        nameHeight: Math.max(...names.map((name) => name.getBoundingClientRect().height)),
        shareWidth: value.width,
        shareHeight: value.height,
        centres: captions.map((caption) => {
          const box = caption.getBoundingClientRect();
          return ((box.left + box.width / 2 - left) / width) * 100;
        }),
      });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    for (const part of [plot, share, ...names, ...captions]) observer.observe(part);
    return () => observer.disconnect();
  }, [ref]);
  return metrics;
}

function sharePosition(
  left: number,
  width: number,
  bottom: number,
  height: number,
  metrics: ReturnType<typeof usePlotMetrics>,
) {
  const x = left + width / 2;
  const y = bottom + height / 2;
  const fitsAcross = !metrics.width || (width / 100) * metrics.width >= metrics.shareWidth * 1.1;
  const fitsUp = !metrics.height || (height / 100) * metrics.height >= metrics.shareHeight * 1.1;
  if (!fitsAcross) {
    // Keep the box touching the cell's midpoint when it reaches a plot edge.
    const half = (metrics.shareHeight / 2 / metrics.height) * 100;
    const centre = Math.max(half, Math.min(100 - half, y));
    return { x: x < 50 ? left + width : left, y: centre, side: x < 50 ? "right" : "left" };
  }
  if (!fitsUp) return { x, y: y < 50 ? bottom + height : bottom, side: y < 50 ? "above" : "below" };
  return { x, y, side: "inside" };
}

function validate({ template, segments, columns, focus }: DataProps<"mekko">) {
  requireCount(template, "segments", segments, 2, 4);
  for (const [index, segment] of segments.entries()) {
    requireText(template, `segments[${index}]`, segment, 14);
  }
  requireCount(template, "columns", columns, 2, 5);
  for (const [index, column] of columns.entries()) {
    const prop = `columns[${index}]`;
    if (!column) invalid(template, prop, "be a column with a label and values", column);
    requireText(template, `${prop}.label`, column.label, 10);
    const { values } = column;
    if (!Array.isArray(values) || values.length !== segments.length)
      invalid(
        template,
        `${prop}.values`,
        `have one value per segment (${segments.length})`,
        values,
      );
    for (const [segment, value] of values.entries()) {
      requireAmount(template, `${prop}.values[${segment}]`, value);
    }
    if (!values.some((value) => value > 0))
      invalid(template, `${prop}.values`, "have a total above 0", values);
  }
  if (!focus || typeof focus !== "object")
    invalid(template, "focus", "name a column and segment", focus);
  requireIndex(template, "focus.column", focus.column, columns.length);
  requireIndex(template, "focus.segment", focus.segment, segments.length);
  if (columns[focus.column]?.values[focus.segment] === 0)
    invalid(template, "focus", "point to a cell above 0", focus);
}

/** Builds the columns on one click and highlights a cell's share on the next.
 * @throws {Error} When a prop violates the template's limits or the focus cell is zero.
 */
export function Mekko(props: DataProps<"mekko">): ReactNode {
  validate(props);
  const { at = 0, accent, title, source, segments, columns, focus, prefix, suffix } = props;
  const geometry = mekkoLayout(columns.map(({ values }) => values));
  const frame = useChartFrame();
  const chart = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const captions = useRef<HTMLDivElement>(null);
  const captionWipe = useRef<HTMLDivElement>(null);
  const names = useRef<HTMLDivElement>(null);
  const segmentWipe = useRef<HTMLDivElement>(null);
  const focusMark = useRef<HTMLSpanElement>(null);
  const focusValue = useRef<HTMLSpanElement>(null);
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const formatShare = (share: number) =>
    formatValue(share, numberFormat(share, locale), { suffix: "%" });
  const totals = geometry.map(({ total }) =>
    formatValue(total, numberFormat(total, locale), { prefix, suffix }),
  );
  const palette = theme().data;
  const neutralInk = ink(palette.neutral, 2);
  const tones = segments.map((_, index) => (70 - (40 * index) / (segments.length - 1)) / 100);
  const accentInk = ink(accent ?? palette.accent, 3);
  const metrics = usePlotMetrics(chart);
  const target = geometry[focus.column];
  const cell = target?.cells[focus.segment];
  const callout =
    target && cell && sharePosition(target.left, target.width, cell.bottom, cell.height, metrics);
  const { centres } = metrics;
  const columnCentres = geometry.map(({ left, width }) => left + width / 2);
  const displaced = columnCentres.some((x, index) => Math.abs(x - (centres[index] ?? x)) > 1);
  const captionLeaders = displaced
    ? columnCentres.map((x, index) => `M${x} 0 L${centres[index]} 100`).join(" ")
    : "";
  const last = geometry.at(-1);
  // Use the line boxes when the plot is short and reserve room for labels nearer the top.
  const labelHeight = metrics.height
    ? Math.max(14, (110 * metrics.nameHeight) / metrics.height)
    : 14;
  const spacing = Math.min(labelHeight, 100 / segments.length);
  const labelBottoms = stackEndLabels(
    (last?.cells ?? []).map(({ bottom, height }, index) => ({
      y: Math.max(
        spacing / 2,
        Math.min(bottom + height / 2, 100 - (segments.length - index - 0.5) * spacing),
      ),
      h: spacing,
    })),
  );
  const segmentLeaders = last?.cells
    .map(({ bottom, height }, index) => {
      const y = bottom + height / 2;
      const centre = labelBottoms[index] ?? y;
      return Math.abs(centre - y) > height / 2 ? `M0 ${100 - y} L82 ${100 - centre}` : "";
    })
    .join(" ");
  const captionTracks = geometry.map(({ width }) => `minmax(max-content, ${width}fr)`).join(" ");
  const captionLimit = `${100 / columns.length}cqw`;

  useTemplateMotion(
    at,
    (tl) => {
      const start = addFrameEntrance(tl, frame);
      const timing = { duration: duration.quick, ease: ease.snap };
      const outlines = Array.from(list.current?.children ?? []);
      const labels = Array.from(captions.current?.children ?? []);
      // Fit all outlines and captions into one spread, then fill all stacks from below.
      const spread = duration.base - duration.quick;
      geometry.forEach(({ width }, index) => {
        const time = start + (spread * index) / (geometry.length - 1);
        tl.fromTo(
          outlines[index] ?? null,
          { width: "0%" },
          { width: `${width}%`, ...timing },
          time,
        );
        tl.fromTo(labels[index] ?? null, { opacity: 0 }, { opacity: 1, ...timing }, time);
      });
      const fills = Array.from(list.current?.querySelectorAll(`.${styles.fills}`) ?? []);
      const fill = start + duration.base;
      addLineWipe(tl, captionWipe, start);
      addLineWipe(tl, segmentWipe, start);
      tl.fromTo(captionWipe.current, { opacity: 0 }, { opacity: 1, ...timing }, fill);
      tl.fromTo(
        fills,
        { clipPath: "inset(100% 0% 0% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: duration.base, ease: ease.snap },
        fill,
      );
      // Once the tiles establish the widths, the outlines can go.
      tl.fromTo(
        list.current?.querySelectorAll(`.${styles.outline}`) ?? [],
        { outlineColor: palette.rule },
        { outlineColor: "transparent", ...timing },
        fill + duration.base - duration.quick,
      );
      tl.fromTo(
        [...Array.from(names.current?.children ?? []), segmentWipe.current],
        { opacity: 0 },
        { opacity: 1, ...timing },
        fill + duration.base - duration.quick,
      );
    },
    [
      (tl) => {
        const start = tl.duration();
        const timing = { duration: duration.base, ease: ease.snap };
        const marks = Array.from(list.current?.querySelectorAll(`.${styles.cell}`) ?? []);
        const labels = Array.from(names.current?.children ?? []);
        tl.fromTo(
          focusMark.current,
          { backgroundColor: neutralInk, opacity: tones[focus.segment] },
          { backgroundColor: accentInk, opacity: 1, ...timing, immediateRender: false },
          start,
        );
        addStepBack(
          tl,
          {
            marks: marks.filter((mark) => mark !== focusMark.current?.parentElement),
            texts: labels.filter((_, index) => index !== focus.segment),
          },
          start,
          timing,
        );
        tl.fromTo(focusValue.current, { opacity: 0 }, { opacity: 1, ...timing }, start);
      },
    ],
  );

  return (
    <ChartFrame
      frame={frame}
      title={title}
      label={`Mekko chart, ${columns.length} columns, ${segments.length} segments`}
      source={source}
      hidden={clicks < at}
    >
      <div className={styles.chart} ref={chart}>
        <div className={styles.plot}>
          <ol className={styles.columns} ref={list}>
            {Array.from(geometry.entries(), ([column, { left, cells }]) => {
              const label = columns[column]?.label;
              const mix = cells.map(
                ({ share }, segment) => `${segments[segment]} ${formatShare(share)}`,
              );
              const rows = cells
                .map(({ height }) => `${height}fr`)
                .reverse()
                .join(" ");
              return (
                <li
                  key={`${column}-${label}`}
                  className={styles.column}
                  style={{ left: `${left}%` }}
                >
                  <div
                    className={styles.outline}
                    role="img"
                    aria-label={`${label}: ${totals[column]}; ${mix.join(", ")}`}
                    aria-current={column === focus.column && clicks > at ? "true" : undefined}
                  >
                    <div className={styles.fills} style={{ gridTemplateRows: rows }}>
                      {Array.from(cells.entries(), ([segment, { height }]) =>
                        height > 0 ? (
                          <span
                            key={`${segment}-${segments[segment]}`}
                            className={styles.cell}
                            style={{ gridRow: cells.length - segment }}
                          >
                            <span
                              className={styles.ink}
                              ref={
                                column === focus.column && segment === focus.segment
                                  ? focusMark
                                  : undefined
                              }
                              style={{ backgroundColor: neutralInk, opacity: tones[segment] }}
                            />
                          </span>
                        ) : null,
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
          {cell && callout && (
            <span
              ref={focusValue}
              className={
                callout.side === "inside"
                  ? styles.share
                  : `${styles.share} ${styles.shareOutside} ${styles[callout.side]}`
              }
              style={{ left: `${callout.x}%`, bottom: `${callout.y}%` }}
              aria-hidden="true"
            >
              {formatShare(cell.share)}
            </span>
          )}
        </div>
        <div className={styles.segments} ref={names} aria-hidden="true">
          {Array.from(segments.entries(), ([index, segment]) => (
            <span
              key={`${index}-${segment}`}
              className={styles.segment}
              style={{ top: `${100 - (labelBottoms[index] ?? 0)}%` }}
            >
              {segment}
            </span>
          ))}
        </div>
        <div className={styles.segmentLeaders}>
          <PlotLines wipe={segmentWipe}>
            {segmentLeaders?.trim() && <path className={styles.leader} d={segmentLeaders} />}
          </PlotLines>
        </div>
        <div className={styles.captionLeaders} style={{ height: displaced ? "1em" : 0 }}>
          <PlotLines wipe={captionWipe}>
            {displaced && <path className={styles.leader} d={captionLeaders} />}
          </PlotLines>
        </div>
        <div
          aria-hidden="true"
          className={styles.captions}
          ref={captions}
          style={{ gridTemplateColumns: captionTracks }}
        >
          {Array.from(columns.entries(), ([index, { label }]) => (
            <div
              key={`${index}-${label}`}
              className={styles.caption}
              style={{ maxWidth: captionLimit }}
            >
              <span>{label}</span>
              <span className={styles.total}>{totals[index]}</span>
            </div>
          ))}
        </div>
      </div>
    </ChartFrame>
  );
}
