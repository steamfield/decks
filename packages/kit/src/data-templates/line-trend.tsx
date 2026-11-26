/** A categorical line chart that builds one series per click and then focuses one. */
import { duration, ease, type gsap, rise } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { createRef, type ReactNode, useRef, useState } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { HUE_NAMES } from "../theme/theme-resolve";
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
import { ValuePlot } from "./value-plot";

function validate({
  template,
  at = 0,
  accent = "cyan",
  source,
  x,
  series,
  focus = 0,
  note,
  prefix = "",
  suffix = "",
}: DataProps<"line-trend">): number {
  requireClick(template, at);
  if (!HUE_NAMES.includes(accent))
    invalid(template, "accent", `be one of ${HUE_NAMES.join(", ")}`, accent);
  requireText(template, "source", source, 60);
  requireCount(template, "x", x, 2, 24);
  for (const [i, label] of x.entries()) {
    if (typeof label !== "string") invalid(template, `x[${i}]`, "contain text", label);
    requireText(template, `x[${i}]`, label, 6);
  }
  requireCount(template, "series", series, 1, 4);
  let top = 0;
  for (const [i, entry] of series.entries()) {
    if (!entry) invalid(template, `series[${i}]`, "be a series with a label and values", entry);
    const { label, values } = entry;
    if (typeof label !== "string") invalid(template, `series[${i}].label`, "contain text", label);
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
  return top;
}

/** Draws each series in order, then accents the focus series and reveals its value and note.
 * @throws {Error} When a prop is outside the limits of the template.
 */
export function LineTrend(props: DataProps<"line-trend">): ReactNode {
  const top = validate(props);
  const {
    x,
    series,
    focus = 0,
    note,
    at = 0,
    accent = "cyan",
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
  const valueRef = useRef<HTMLSpanElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const noteRef = useRef<HTMLSpanElement>(null);
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const format = (value: number) =>
    `${prefix}${numberFormat(value, locale).format(value)}${suffix}`;
  const plain = theme().text.muted;
  const accentInk = ink(accent, 3);
  const annotation = note ? lines[focus]?.points[note.x] : undefined;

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
      const targets = [row.current, end.current];
      // The build still owns opacity until this beat; setting it early would show hidden series.
      if (index === focus)
        tl.fromTo(targets, { color: plain }, { color: accentInk, ...timing }, start);
      else tl.fromTo(targets, { opacity: 1 }, { opacity: 0.4, ...timing }, start);
    });
    const appear = { autoAlpha: 1, duration: duration.base, ease: ease.snap };
    tl.fromTo(valueRef.current, { autoAlpha: 0 }, appear, start);
    if (annotation) {
      tl.fromTo(dotRef.current, { autoAlpha: 0 }, appear, start);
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
    <ChartFrame frame={frame} accent={accent} source={source}>
      <ValuePlot
        axis={axis}
        labels={x}
        shown={shownLabels(x.length)}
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
                <path d={path} style={{ stroke: "currentColor" }} />
              </PlotLines>
            </li>
          ))}
        </ol>
        {note && annotation && (
          <div
            className={styles.annotation}
            style={{ left: `${annotation.left}%`, top: `${annotation.top}%` }}
          >
            <span className={styles.dot} ref={dotRef} style={{ backgroundColor: accentInk }} />
            <span
              className={styles.note}
              ref={noteRef}
              style={{
                top: annotation.top < 25 ? "0.55em" : undefined,
                bottom: annotation.top >= 25 ? "0.55em" : undefined,
                right: annotation.left > 50 ? 0 : undefined,
              }}
            >
              {note.text}
            </span>
          </div>
        )}
      </ValuePlot>
    </ChartFrame>
  );
}
