/** A Mekko chart that builds column widths and mixes, then accents one cell. */
import { duration, ease, stagger } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import styles from "./mekko.module.css";
import { type MekkoMetrics, mekkoAnnotations, mekkoLayout } from "./mekko-layout";
import { PlotLines } from "./plot-lines";
import { addStepBack } from "./step-back";
import { invalid, requireAmount, requireCount, requireIndex, requireText } from "./validate";

function usePlotMetrics(
  plot: RefObject<HTMLDivElement | null>,
  share: RefObject<HTMLSpanElement | null>,
  names: RefObject<HTMLDivElement | null>,
  captions: RefObject<HTMLDivElement | null>,
  { segments, columns }: Pick<DataProps<"mekko">, "segments" | "columns">,
) {
  const [metrics, setMetrics] = useState<MekkoMetrics>({
    width: 0,
    height: 0,
    nameHeight: 0,
    shareWidth: 0,
    shareHeight: 0,
    captionCentres: [],
  });
  useLayoutEffect(() => {
    const plotBox = plot.current;
    const shareBox = share.current;
    const nameRow = names.current;
    const captionRow = captions.current;
    if (!plotBox || !shareBox || !nameRow || !captionRow) return;
    const measure = () => {
      const { left, width, height } = plotBox.getBoundingClientRect();
      if (!width || !height) return;
      const value = shareBox.getBoundingClientRect();
      const nameNodes = names.current?.children;
      const captionNodes = captions.current?.children;
      if (nameNodes?.length !== segments.length || captionNodes?.length !== columns.length) return;
      const nameHeights = Array.from(nameNodes, (name) => name.getBoundingClientRect().height);
      const next = {
        width,
        height,
        nameHeight: Math.max(0, ...nameHeights),
        shareWidth: value.width,
        shareHeight: value.height,
        captionCentres: Array.from(captionNodes, (caption) => {
          const box = caption.getBoundingClientRect();
          return ((box.left + box.width / 2 - left) / width) * 100;
        }),
      };
      setMetrics((current) =>
        current.width === next.width &&
        current.height === next.height &&
        current.nameHeight === next.nameHeight &&
        current.shareWidth === next.shareWidth &&
        current.shareHeight === next.shareHeight &&
        current.captionCentres.length === next.captionCentres.length &&
        next.captionCentres.every((centre, index) => centre === current.captionCentres[index])
          ? current
          : next,
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    for (const part of [plotBox, shareBox, ...nameRow.children, ...captionRow.children])
      observer.observe(part);
    return () => observer.disconnect();
  }, [plot, share, names, captions, segments, columns]);
  return metrics;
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
 * @throws {Error} When a prop violates the template's limits or the focus share rounds to zero.
 */
export function Mekko(props: DataProps<"mekko">): ReactNode {
  validate(props);
  const { at = 0, accent, title, source, segments, columns, focus, prefix, suffix } = props;
  const geometry = mekkoLayout(columns.map(({ values }) => values));
  const cell = geometry[focus.column]?.cells[focus.segment];
  if (cell?.share === 0)
    invalid(
      props.template,
      "focus",
      "point to a cell that rounds to at least 1% of its column",
      focus,
    );
  const frame = useChartFrame();
  const plot = useRef<HTMLDivElement>(null);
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
  const accentInk = ink(accent ?? palette.accent, 3);
  const metrics = usePlotMetrics(plot, focusValue, names, captions, props);
  const {
    callout,
    tones,
    labelCentres,
    segmentLeaders,
    displaced,
    captionLeaders,
    captionTracks,
    captionLimit,
  } = mekkoAnnotations(geometry, focus, metrics);

  useTemplateMotion(
    at,
    (tl) => {
      addFrameEntrance(tl, frame);
      const outlines = Array.from(list.current?.children ?? []);
      const labels = Array.from(captions.current?.children ?? []);
      const spread = duration.quick;
      const cut = { duration: duration.base + stagger, ease: ease.heavy };
      const closed = { visibility: "hidden", clipPath: "inset(120% 0% -20% 0%)" };
      const open = { visibility: "visible", clipPath: "inset(-20% 0% -20% 0%)", ...cut };
      geometry.forEach(({ width, left }, index) => {
        const time = (spread * left) / 100;
        tl.fromTo(outlines[index] ?? null, { width: "0%" }, { width: `${width}%`, ...cut }, time);
        // A total describes the finished width, so it only reads once the cut lands.
        tl.fromTo(labels[index] ?? null, closed, { ...open }, time + cut.duration);
      });
      const fill = spread + cut.duration;
      tl.fromTo(captionWipe.current, { "--line-wipe": 0 }, { "--line-wipe": 1, ...cut }, fill);
      tl.fromTo(
        list.current?.querySelectorAll(`.${styles.fills}`) ?? [],
        { clipPath: "inset(100% 0% 0% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: duration.slow, ease: ease.heavy },
        fill,
      );
      tl.fromTo(
        list.current?.querySelectorAll(`.${styles.outline}`) ?? [],
        { outlineColor: palette.label },
        { outlineColor: "transparent", ...cut },
        fill + duration.slow - cut.duration,
      );
      tl.fromTo(
        segmentWipe.current,
        { "--line-wipe": 0 },
        { "--line-wipe": 1, ...cut },
        fill + duration.quick,
      );
      Array.from(names.current?.children ?? []).forEach((name, index) => {
        const rank = index / (segments.length - 1);
        tl.fromTo(
          name,
          closed,
          { ...open },
          fill + duration.quick + duration.base * rank * (2 - rank),
        );
      });
    },
    [
      (tl) => {
        const start = tl.duration();
        const timing = { duration: duration.slow, ease: ease.heavy };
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
        tl.fromTo(
          focusValue.current,
          { visibility: "hidden", clipPath: "inset(50% 0% 50% 0%)" },
          { visibility: "visible", clipPath: "inset(-20% 0% -20% 0%)", ...timing },
          start + duration.quick,
        );
      },
    ],
  );

  return (
    <ChartFrame
      template="mekko"
      frame={frame}
      title={title}
      label={`Mekko chart, ${columns.length} columns, ${segments.length} segments`}
      source={source}
      hidden={clicks < at}
    >
      <div className={styles.chart}>
        <div className={styles.plot} ref={plot}>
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
              style={{ top: `${100 - (labelCentres[index] ?? 0)}%` }}
            >
              {segment}
            </span>
          ))}
        </div>
        <div className={styles.segmentLeaders}>
          <PlotLines wipe={segmentWipe}>
            {segmentLeaders.trim() && <path className={styles.leader} d={segmentLeaders} />}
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
