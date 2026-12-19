/**
 * A categorical line chart that draws its series (one per click, or all at once by `build`),
 * then either focuses one series or compares two named points.
 */
import { buildBeats } from "@react-decks/core";
import { duration, ease, type gsap, rise } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { createRef, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { shownLabels } from "./axis-labels";
import { addFrameEntrance, addTakeawaySwap, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import { addCompareEmphasis, LineCompare } from "./line-compare";
import { compareLayout, resolveComparison } from "./line-compare-layout";
import styles from "./line-trend.module.css";
import { lineTrendLayout } from "./line-trend-layout";
import { addLineWipe, PlotLines } from "./plot-lines";
import { addStepBack } from "./step-back";
import {
  invalid,
  requireAmount,
  requireBuild,
  requireCount,
  requireIndex,
  requireText,
} from "./validate";
import { valueAxis } from "./value-axis";
import { bandLabelLimit, ValuePlot } from "./value-plot";

const STROKE_WIDTH = 0.12;

function validate({ template, x, series, focus, note, compare, build }: DataProps<"line-trend">) {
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
  const comparison =
    compare === undefined ? undefined : resolveComparison(compare, focus, series, x);
  requireIndex(template, "focus", focus ?? 0, series.length);
  if (note) {
    requireIndex(template, "note.x", note.x, x.length);
    requireText(template, "note.text", note.text, 40);
  }
  if (build !== undefined) requireBuild(template, build);
  return { top, shown, comparison };
}

/**
 * Draws each series, then accents the focus series and reveals its value and note, or with
 * `compare` shows the two points and the difference between them.
 *
 * @throws {Error} When a prop is outside the limits of the template.
 */
export function LineTrend(props: DataProps<"line-trend">): ReactNode {
  const { top, shown, comparison } = validate(props);
  const { data } = theme();
  const { x, series, note, at = 0, accent = data.accent, title, takeaway, source } = props;
  const { focus = 0, prefix = "", suffix = "", build = "steps" } = props;
  const axis = valueAxis(top);
  // DataTemplate remounts when the input changes, so the geometry and timeline share a lifetime.
  const [lines] = useState(() =>
    lineTrendLayout(series, axis.ceiling).map((line, index) => ({
      ...line,
      index,
      label: series[index]?.label,
      first: series[index]?.values[0] ?? 0,
      last: series[index]?.values.at(-1) ?? 0,
      // With every series on one beat, each label starts where all of them leave it.
      top: build === "steps" ? line.endTops[0] : line.endTops.at(-1),
      row: createRef<HTMLLIElement>(),
      wipe: createRef<HTMLDivElement>(),
      end: createRef<HTMLDivElement>(),
    })),
  );
  const frame = useChartFrame();
  const focusPath = useRef<SVGPathElement>(null);
  const endpointRef = useRef<HTMLSpanElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);
  const compareRef = useRef<HTMLDivElement>(null);
  const annotationsRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const leaderRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLSpanElement>(null);
  const [leaderHeight, setLeaderHeight] = useState(0);
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const format = (value: number) =>
    formatValue(value, numberFormat(value, locale), { prefix, suffix });
  const accentInk = ink(accent, 3);
  const forward = comparison
    ? [...new Set([comparison.from.series, comparison.to.series])]
    : [focus];
  const emphasisAt = at + (buildBeats(build) ?? series.length + 1) - 1;
  const emphasized = clicks >= emphasisAt;
  const anchorPoints = lines[comparison?.from.series ?? focus]?.points;
  const endpoint = comparison ? undefined : anchorPoints?.at(-1);
  const annotation = note ? anchorPoints?.[note.x] : undefined;
  const noteOnLeft = annotation !== undefined && annotation.left >= 200 / 3;
  const comparing =
    comparison &&
    compareLayout(comparison, {
      series,
      x,
      shownX: shown,
      points: lines.map(({ points }) => points),
      affixes: { prefix, suffix },
      locale,
    });

  useLayoutEffect(() => {
    const plot = annotationsRef.current;
    const caption = captionRef.current;
    if (!plot || !caption || !annotation) return;
    const placeNote = () => {
      const bounds = plot.getBoundingClientRect();
      if (!bounds.height) return;
      const headroom = bounds.top - caption.getBoundingClientRect().bottom;
      // Both boxes are measured on the scaled slide. Convert the span back to plot pixels.
      setLeaderHeight(plot.clientHeight * (headroom / bounds.height + annotation.top / 100));
    };
    placeNote();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(placeNote);
    observer.observe(plot);
    observer.observe(caption);
    return () => observer.disconnect();
  }, [annotation]);

  const labelTiming = { duration: duration.quick, ease: ease.snap };

  /** Draws one series on its own beat; earlier labels make room only when its label arrives. */
  function draw(tl: gsap.core.Timeline, line: (typeof lines)[number], start: number) {
    const end = addLineWipe(tl, line.wipe, start);
    tl.fromTo(line.end.current, { autoAlpha: 0 }, { autoAlpha: 1, ...labelTiming }, end);
    for (const previous of lines.slice(0, line.index)) {
      const beat = line.index - previous.index;
      const from = previous.endTops[beat - 1];
      const to = previous.endTops[beat];
      if (from !== to)
        tl.fromTo(
          previous.end.current,
          { top: `${from}%` },
          { top: `${to}%`, ...labelTiming, immediateRender: false },
          end,
        );
    }
  }

  /** Draws every series together; each label arrives already at its final place. */
  function drawAll(tl: gsap.core.Timeline, start: number) {
    for (const line of lines) {
      const end = addLineWipe(tl, line.wipe, start);
      tl.fromTo(line.end.current, { autoAlpha: 0 }, { autoAlpha: 1, ...labelTiming }, end);
    }
  }

  function accentFocus(tl: gsap.core.Timeline, start: number) {
    const timing = { duration: duration.base, ease: ease.snap, immediateRender: false };
    const focused = lines[focus];
    const color = { color: accentInk, ...timing };
    tl.fromTo(focused?.row.current ?? null, { color: data.mark }, color, start);
    tl.fromTo(focused?.end.current ?? null, { color: data.label }, color, start);
    tl.fromTo(
      focusPath.current,
      { strokeWidth: `${STROKE_WIDTH}em` },
      { strokeWidth: `${STROKE_WIDTH * 1.5}em`, ...timing },
      start,
    );
    const appear = { autoAlpha: 1, duration: duration.base, ease: ease.snap };
    tl.fromTo([valueRef.current, endpointRef.current], { autoAlpha: 0 }, appear, start);
  }

  function emphasize(tl: gsap.core.Timeline) {
    const start = tl.duration();
    const others = lines.filter(({ index }) => !forward.includes(index));
    addStepBack(
      tl,
      { marks: others.map(({ row }) => row.current), texts: others.map(({ end }) => end.current) },
      start,
      { duration: duration.base, ease: ease.snap },
    );
    if (comparing) addCompareEmphasis(tl, compareRef, start);
    else accentFocus(tl, start);
    if (annotation) {
      const appear = { autoAlpha: 1, duration: duration.base, ease: ease.snap };
      tl.fromTo(leaderRef.current, { autoAlpha: 0 }, appear, start);
      const rising = { ...appear, yPercent: 0 };
      tl.fromTo(noteRef.current, { autoAlpha: 0, yPercent: rise.clear }, rising, start);
    }
    // With `together` the takeaway is the heading from the start, so there is nothing to swap.
    if (build !== "together") addTakeawaySwap(tl, frame, start);
  }

  const [first, ...rest] = lines;
  useTemplateMotion(
    at,
    (tl) => {
      const start = addFrameEntrance(tl, frame);
      if (build === "steps") {
        if (first) draw(tl, first, start);
        return;
      }
      drawAll(tl, start);
      if (build === "together") emphasize(tl);
    },
    build === "steps"
      ? [
          ...rest.map((line) => (tl: gsap.core.Timeline) => draw(tl, line, tl.duration())),
          emphasize,
        ]
      : build === "focus"
        ? [emphasize]
        : [],
  );

  return (
    <ChartFrame
      frame={frame}
      title={build === "together" ? (takeaway ?? title) : title}
      takeaway={build === "together" ? undefined : takeaway}
      takeawayShown={emphasized}
      label={`Line chart, ${series.length} series, ${x[0]} to ${x.at(-1)}`}
      source={source}
      hidden={clicks < at}
    >
      <ValuePlot
        axis={axis}
        labels={x}
        shown={shown}
        spread="points"
        prefix={prefix}
        suffix={suffix}
        above={
          note &&
          annotation && (
            <div
              className={noteOnLeft ? styles.noteBefore : undefined}
              style={{
                paddingLeft: noteOnLeft ? undefined : `${annotation.left}%`,
                paddingRight: noteOnLeft ? `${100 - annotation.left}%` : undefined,
              }}
            >
              <div className={styles.caption} ref={captionRef}>
                <span className={styles.note} ref={noteRef}>
                  {note.text}
                </span>
              </div>
            </div>
          )
        }
        aside={
          <div className={styles.endLabels}>
            {lines.map(({ index, label, last, end, top }) => (
              <div key={index} className={styles.endLabel} ref={end} style={{ top: `${top}%` }}>
                <span>{label}</span>
                {index === focus && !comparing && (
                  <span className={styles.value} ref={valueRef}>
                    {format(last)}
                  </span>
                )}
              </div>
            ))}
          </div>
        }
      >
        <ol className={styles.series} role="presentation">
          {lines.map(({ index, label, first, last, row, wipe, path }) => (
            <li
              key={index}
              ref={row}
              className={styles.line}
              role="img"
              aria-label={`${label}: ${format(first)} to ${format(last)}`}
              aria-current={forward.includes(index) && emphasized ? "true" : undefined}
              aria-hidden={clicks < at + (build === "steps" ? index : 0) || undefined}
              style={{ color: "var(--od-data-mark)", zIndex: index === focus ? 1 : undefined }}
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
        {comparing && (
          <LineCompare
            layout={comparing}
            group={compareRef}
            accent={accentInk}
            shown={emphasized}
          />
        )}
        <div
          className={styles.annotations}
          ref={annotationsRef}
          style={{ color: accentInk }}
          aria-hidden="true"
        >
          {endpoint && (
            <span
              className={styles.dot}
              ref={endpointRef}
              style={{ left: `${endpoint.left}%`, top: `${endpoint.top}%` }}
            />
          )}
          {annotation && (
            <div
              className={styles.annotation}
              ref={leaderRef}
              style={{ left: `${annotation.left}%`, top: `${annotation.top}%` }}
            >
              <span className={styles.leader} style={{ height: leaderHeight }} />
              {annotation !== endpoint && <span className={styles.dot} />}
            </div>
          )}
        </div>
      </ValuePlot>
    </ChartFrame>
  );
}
