/**
 * A categorical line chart that draws its series (one per click, or all at once by `build`),
 * then either focuses one series or compares two named points.
 */
import { buildBeats } from "@react-decks/core";
import { duration, ease, gsap, stagger } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { createRef, type ReactNode, useRef, useState } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { shownLabels } from "./axis-labels";
import { addFrameEntrance, addTakeawaySwap, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import { addCompareEmphasis, LineCompare } from "./line-compare";
import { compareLayout } from "./line-compare-layout";
import { resolveComparison } from "./line-compare-text";
import { addNoteEntrance, NoteCaption, NoteMarker, useLineNote } from "./line-note";
import styles from "./line-trend.module.css";
import { lineTrendLayout } from "./line-trend-layout";
import { PlotLines } from "./plot-lines";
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
/** How much thicker the focused line gets. */
const FOCUS_WEIGHT = { planes: 2.2, classic: 1.5 };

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
  const noteParts = useLineNote(annotation);
  const comparing =
    comparison &&
    compareLayout(comparison, {
      series,
      x,
      shownX: shown,
      points: lines.map(({ points }) => points),
      style: { affixes: { prefix, suffix }, locale },
    });

  const labelTiming = { duration: duration.base, ease: ease.heavy };

  /** Earlier labels make room only as the new label arrives. */
  function draw(tl: gsap.core.Timeline, line: (typeof lines)[number], start: number) {
    // Travel by distance along the series so a steep climb gets more time than a plateau.
    const width = line.row.current?.offsetWidth || 1;
    const height = line.row.current?.offsetHeight || 1;
    let distance = 0;
    const stops = line.points.map(({ left, top }, index) => {
      const previous = line.points[index - 1];
      if (previous)
        distance += Math.hypot((left - previous.left) * width, (top - previous.top) * height);
      return { x: left / 100, distance };
    });
    const glide = gsap.parseEase(ease.heavy);
    const pen = (t: number) => {
      const travel = distance * glide(t);
      const index = stops.findIndex((stop) => stop.distance >= travel);
      const a = stops[index - 1];
      const b = stops[index];
      if (!b) return 1;
      if (!a) return 0;
      return a.x + ((b.x - a.x) * (travel - a.distance)) / (b.distance - a.distance);
    };
    const stroke = { duration: duration.long, ease: pen };
    tl.fromTo(line.wipe.current, { "--line-wipe": 0 }, { "--line-wipe": 1, ...stroke }, start);
    tl.fromTo(line.end.current, { x: -width }, { x: 0, ...stroke }, start);
    const landing = start + duration.slow;
    tl.fromTo(
      line.end.current,
      { autoAlpha: 0, clipPath: "inset(-10% 100% -10% 0%)" },
      { autoAlpha: 1, clipPath: "inset(-10% -10% -10% -10%)", ...labelTiming },
      landing,
    );
    if (build !== "steps") return;
    for (const previous of lines.slice(0, line.index)) {
      const beat = line.index - previous.index;
      const from = previous.endTops[beat - 1];
      const to = previous.endTops[beat];
      if (from !== to)
        tl.fromTo(
          previous.end.current,
          { top: `${from}%` },
          { top: `${to}%`, ...labelTiming, immediateRender: false },
          landing,
        );
    }
  }

  function accentFocus(tl: gsap.core.Timeline, start: number) {
    const timing = { duration: duration.base + stagger, ease: ease.heavy, immediateRender: false };
    const focused = lines[focus];
    const color = { color: accentInk, ...timing };
    tl.fromTo(focused?.row.current ?? null, { color: data.mark }, color, start);
    tl.fromTo(focused?.end.current ?? null, { color: data.label }, color, start);
    tl.fromTo(
      focusPath.current,
      { strokeWidth: `${STROKE_WIDTH}em` },
      {
        strokeWidth: `${STROKE_WIDTH * FOCUS_WEIGHT[theme().look === "planes" ? "planes" : "classic"]}em`,
        ...timing,
      },
      start,
    );
    const appear = { autoAlpha: 1, duration: duration.base + stagger, ease: ease.heavy };
    tl.fromTo(endpointRef.current, { autoAlpha: 0, scale: 0 }, { ...appear, scale: 1 }, start);
    tl.fromTo(
      valueRef.current,
      { autoAlpha: 0, clipPath: "inset(100% 0% 0% 0%)" },
      { ...appear, clipPath: "inset(-10% -10% -10% -10%)" },
      start,
    );
  }

  function emphasize(tl: gsap.core.Timeline) {
    const start = tl.duration() - (build === "together" ? stagger : 0);
    const others = lines.filter(({ index }) => !forward.includes(index));
    addStepBack(
      tl,
      { marks: others.map(({ row }) => row.current), texts: others.map(({ end }) => end.current) },
      start,
      { duration: duration.base + stagger, ease: ease.heavy },
    );
    if (comparing) addCompareEmphasis(tl, compareRef, start);
    else accentFocus(tl, start);
    if (annotation) addNoteEntrance(tl, noteParts, start);
    // With `together` the takeaway is the heading from the start, so there is nothing to swap.
    if (build !== "together") addTakeawaySwap(tl, frame, start);
  }

  const [first, ...rest] = lines;
  useTemplateMotion(
    at,
    (tl) => {
      addFrameEntrance(tl, frame);
      if (build === "steps") {
        if (first) draw(tl, first, 0);
        return;
      }
      for (const line of lines) draw(tl, line, 0);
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
      template="line-trend"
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
            <NoteCaption parts={noteParts} anchor={annotation}>
              {note.text}
            </NoteCaption>
          )
        }
        aside={
          <div className={styles.endLabels}>
            {lines.map(({ index, label, last, end, top }) => (
              <div
                key={index}
                data-deck-part={index === focus ? "finding" : undefined}
                data-deck-current={index === focus && emphasized ? "" : undefined}
                className={styles.endLabel}
                ref={end}
                style={{ top: `${top}%` }}
              >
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
          ref={noteParts.plot}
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
            <NoteMarker parts={noteParts} anchor={annotation} dot={annotation !== endpoint} />
          )}
        </div>
      </ValuePlot>
    </ChartFrame>
  );
}
