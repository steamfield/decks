/** A categorical line chart that builds one series per click and then focuses one. */
import { duration, ease, type gsap, rise } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { createRef, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { shownLabels } from "./axis-labels";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import styles from "./line-trend.module.css";
import { lineTrendLayout } from "./line-trend-layout";
import { addLineWipe, PlotLines } from "./plot-lines";
import {
  invalid,
  requireAffix,
  requireAmount,
  requireClick,
  requireCount,
  requireIndex,
  requireText,
} from "./validate";
import { valueAxis } from "./value-axis";
import { bandLabelLimit, ValuePlot } from "./value-plot";

const STROKE_WIDTH = 0.12;

function validate({
  template,
  at = 0,
  source,
  x,
  series,
  focus = 0,
  note,
  prefix = "",
  suffix = "",
}: DataProps<"line-trend">) {
  requireClick(template, at);
  requireText(template, "source", source, 60);
  requireCount(template, "x", x, 2, 24);
  const shown = shownLabels(x.length);
  const labelLimit = bandLabelLimit(shown.length);
  for (const [i, label] of x.entries()) {
    requireText(template, `x[${i}]`, label, labelLimit);
  }
  requireCount(template, "series", series, 1, 4);
  let top = 0;
  for (const [i, entry] of series.entries()) {
    if (!entry) invalid(template, `series[${i}]`, "be a series with a label and values", entry);
    const { label, values } = entry;
    requireText(template, `series[${i}].label`, label, 16);
    if (!Array.isArray(values) || values.length !== x.length)
      invalid(template, `series[${i}].values`, `have one value per x label (${x.length})`, values);
    for (const [j, value] of values.entries()) {
      requireAmount(template, `series[${i}].values[${j}]`, value);
      top = Math.max(top, value);
    }
  }
  if (top === 0) invalid(template, "series", "include a value above 0", top);
  requireIndex(template, "focus", focus, series.length);
  if (note) {
    requireIndex(template, "note.x", note.x, x.length - 1);
    requireText(template, "note.text", note.text, 40);
  }
  requireAffix(template, "prefix", prefix);
  requireAffix(template, "suffix", suffix);
  return { top, shown };
}

/** Draws each series in order, then accents the focus series and reveals its value and note.
 * @throws {Error} When a prop is outside the limits of the template.
 */
export function LineTrend(props: DataProps<"line-trend">): ReactNode {
  const { top, shown } = validate(props);
  const {
    x,
    series,
    focus = 0,
    note,
    at = 0,
    accent = "cyan",
    title,
    source,
    prefix = "",
    suffix = "",
  } = props;
  const axis = valueAxis(top);
  // DataTemplate remounts when the input changes, so the geometry and timeline share a lifetime.
  const [lines] = useState(() =>
    lineTrendLayout(series, axis.ceiling).map((line, index) => ({
      ...line,
      index,
      label: series[index]?.label,
      first: series[index]?.values[0] ?? 0,
      last: series[index]?.values.at(-1) ?? 0,
      row: createRef<HTMLLIElement>(),
      wipe: createRef<HTMLDivElement>(),
      end: createRef<HTMLDivElement>(),
    })),
  );
  const frame = useChartFrame();
  const focusPath = useRef<SVGPathElement>(null);
  const endpointRef = useRef<HTMLSpanElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);
  const annotationsRef = useRef<HTMLDivElement>(null);
  const leaderRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLSpanElement>(null);
  const [noteBelow, setNoteBelow] = useState(false);
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const format = (value: number) =>
    `${prefix}${numberFormat(value, locale).format(value)}${suffix}`;
  const plain = theme().text.muted;
  const accentInk = ink(accent, 3);
  const focusPoints = lines[focus]?.points;
  const endpoint = focusPoints?.at(-1);
  const annotation = note ? focusPoints?.[note.x] : undefined;
  let noteOnLeft = false;
  if (note && annotation) {
    const direction = noteBelow ? 1 : -1;
    const next = focusPoints?.[note.x + 1]?.top ?? annotation.top;
    const previous = focusPoints?.[note.x - 1]?.top ?? annotation.top;
    // In the middle third, give the text the side where the line is headed away from it.
    noteOnLeft =
      annotation.left >= 200 / 3 ||
      (annotation.left >= 100 / 3 &&
        (next - annotation.top) * direction > 0 &&
        (previous - annotation.top) * direction <= 0);
  }

  useLayoutEffect(() => {
    const plot = annotationsRef.current;
    if (!plot || !annotation) return;
    const placeNote = () => {
      const em = Number.parseFloat(getComputedStyle(plot).fontSize);
      setNoteBelow((plot.clientHeight * annotation.top) / 100 < 2 * em);
    };
    placeNote();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(placeNote);
    observer.observe(plot);
    return () => observer.disconnect();
  }, [annotation]);

  function draw(tl: gsap.core.Timeline, line: (typeof lines)[number], start: number) {
    const end = addLineWipe(tl, line.wipe, start);
    const timing = { duration: duration.quick, ease: ease.snap };
    tl.fromTo(line.end.current, { autoAlpha: 0 }, { autoAlpha: 1, ...timing }, end);
    // Earlier labels make room only when the new label arrives.
    for (const previous of lines.slice(0, line.index)) {
      const beat = line.index - previous.index;
      const from = previous.endTops[beat - 1];
      const to = previous.endTops[beat];
      if (from !== to)
        tl.fromTo(
          previous.end.current,
          { top: `${from}%` },
          { top: `${to}%`, ...timing, immediateRender: false },
          end,
        );
    }
  }

  function focusSeries(tl: gsap.core.Timeline) {
    const start = tl.duration();
    const timing = { duration: duration.base, ease: ease.snap, immediateRender: false };
    lines.forEach(({ row, end }, index) => {
      // The build still owns opacity until this beat; setting it early would show hidden series.
      if (index === focus)
        tl.fromTo(
          [row.current, end.current],
          { color: plain },
          { color: accentInk, ...timing },
          start,
        );
      else {
        tl.fromTo(row.current, { opacity: 1 }, { opacity: 0.4, ...timing }, start);
        tl.fromTo(end.current, { opacity: 1 }, { opacity: 0.6, ...timing }, start);
      }
    });
    tl.fromTo(
      focusPath.current,
      { strokeWidth: `${STROKE_WIDTH}em` },
      { strokeWidth: `${STROKE_WIDTH * 1.5}em`, ...timing },
      start,
    );
    const appear = { autoAlpha: 1, duration: duration.base, ease: ease.snap };
    tl.fromTo([valueRef.current, endpointRef.current], { autoAlpha: 0 }, appear, start);
    if (annotation) {
      tl.fromTo(leaderRef.current, { autoAlpha: 0 }, appear, start);
      tl.fromTo(
        noteRef.current,
        { autoAlpha: 0, yPercent: rise.clear },
        { ...appear, yPercent: 0 },
        start,
      );
    }
  }

  useTemplateMotion(
    at,
    (tl) => {
      const start = addFrameEntrance(tl, frame);
      const first = lines[0];
      if (first) draw(tl, first, start);
    },
    [
      ...lines.slice(1).map((line) => (tl: gsap.core.Timeline) => draw(tl, line, tl.duration())),
      focusSeries,
    ],
  );

  return (
    <ChartFrame frame={frame} accent={accent} title={title} source={source}>
      <ValuePlot
        axis={axis}
        labels={x}
        shown={shown}
        spread="points"
        aside={
          <div className={styles.endLabels} aria-hidden="true">
            {lines.map(({ index, label, last, end, endTops }) => (
              <div
                key={index}
                className={styles.endLabel}
                ref={end}
                style={{ top: `${endTops[0]}%`, color: plain }}
              >
                <span>{label}</span>
                {index === focus && (
                  <span className={styles.value} ref={valueRef}>
                    {format(last)}
                  </span>
                )}
              </div>
            ))}
          </div>
        }
      >
        <ol className={styles.series}>
          {lines.map(({ index, label, first, last, row, wipe, path }) => (
            <li
              key={index}
              ref={row}
              className={styles.line}
              aria-label={`${label}: ${format(first)} to ${format(last)}`}
              aria-current={index === focus && clicks >= at + series.length ? "true" : undefined}
              aria-hidden={clicks < at + index || undefined}
              style={{ color: plain, zIndex: index === focus ? 1 : undefined }}
            >
              <PlotLines wipe={wipe}>
                <path
                  ref={index === focus ? focusPath : undefined}
                  d={path}
                  style={{ stroke: "currentColor", strokeWidth: `${STROKE_WIDTH}em` }}
                />
              </PlotLines>
            </li>
          ))}
        </ol>
        <div className={styles.annotations} ref={annotationsRef} style={{ color: accentInk }}>
          {endpoint && (
            <span
              className={styles.dot}
              ref={endpointRef}
              aria-hidden="true"
              style={{ left: `${endpoint.left}%`, top: `${endpoint.top}%` }}
            />
          )}
          {note && annotation && (
            <div
              className={[styles.annotation, noteBelow && styles.below, noteOnLeft && styles.before]
                .filter(Boolean)
                .join(" ")}
              style={{ left: `${annotation.left}%`, top: `${annotation.top}%` }}
            >
              <div ref={leaderRef} aria-hidden="true">
                <span className={styles.dot} />
                <span className={styles.leader} />
              </div>
              <div
                className={styles.caption}
                style={{
                  maxWidth: `min(12em, calc(${noteOnLeft ? annotation.left : 100 - annotation.left}cqw - 0.15em))`,
                  translate: `0 clamp(${-annotation.top}cqh, ${noteBelow ? "0.2em" : "calc(-100% - 0.2em)"}, calc(${100 - annotation.top}cqh - 100%))`,
                }}
              >
                <span className={styles.note} ref={noteRef}>
                  {note.text}
                </span>
              </div>
            </div>
          )}
        </div>
      </ValuePlot>
    </ChartFrame>
  );
}
