/** Stacked columns that build one segment at a time and then highlight that segment's values. */
import { duration, ease, type gsap, stagger, useTween } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, useLayoutEffect, useMemo, useRef } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import { PlotLines } from "./plot-lines";
import styles from "./stacked-bars.module.css";
import { stackedBarsLayout } from "./stacked-bars-layout";
import { addStepBack } from "./step-back";
import { invalid, requireAmount, requireCount, requireIndex, requireText } from "./validate";
import { bandLabelLimit, categoryLeft, ValuePlot } from "./value-plot";

function validate({ template, groups, segments, normalize, focus = 0 }: DataProps<"stacked-bars">) {
  requireCount(template, "groups", groups, 2, 6);
  const limit = bandLabelLimit(groups.length);
  for (const [group, label] of groups.entries())
    requireText(template, `groups[${group}]`, label, limit);
  requireCount(template, "segments", segments, 2, 5);
  for (const [index, segment] of segments.entries()) {
    requireText(template, `segments[${index}].label`, segment?.label, 16);
    const { values } = segment;
    if (!Array.isArray(values) || values.length !== groups.length)
      invalid(
        template,
        `segments[${index}].values`,
        `have one value per group (${groups.length})`,
        values,
      );
    for (const [group, value] of values.entries())
      requireAmount(template, `segments[${index}].values[${group}]`, value);
  }
  for (const [group, label] of groups.entries()) {
    if (!segments.some(({ values }) => (values[group] ?? 0) > 0))
      invalid(template, `groups[${group}] (${label}) total`, "be above 0", 0);
  }
  if (normalize !== undefined && typeof normalize !== "boolean")
    invalid(template, "normalize", "be a boolean", normalize);
  requireIndex(template, "focus", focus, segments.length);
  const focused = segments[focus];
  if (!focused?.values.some((value) => value > 0))
    invalid(template, "focus", "point to a segment with a value above 0", focused?.label);
}

/** Builds each part of the stack on its own click, then accents the chosen segment.
 * @throws {Error} When a prop is outside the limits of the template.
 */
export function StackedBars(props: DataProps<"stacked-bars">): ReactNode {
  validate(props);
  const { data } = theme();
  const {
    at = 0,
    accent = data.accent,
    title,
    source,
    groups,
    segments,
    normalize = false,
    focus = 0,
    prefix,
    suffix,
  } = props;
  const { axis, blocks, labelAnchors, labelTops } = useMemo(
    () => stackedBarsLayout(segments, groups.length, normalize),
    [segments, groups.length, normalize],
  );
  const frame = useChartFrame();
  const growth = useTween(Object.fromEntries(blocks.flat().map((_, index) => [index, 0])));
  // The entrance can still be moving when the next layer starts pouring.
  const levels = groups.map(() => 0);
  const list = useRef<HTMLOListElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const leaders = useRef<HTMLDivElement>(null);
  const focusLeader = useRef<SVGGElement>(null);
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const focusInk = ink(accent, 3);
  const neutral = [ink(data.neutral, 2), ink(data.neutral, 3)];
  const bandWidth = 100 / groups.length;
  const hasLeader = (row: number, top: number) =>
    top !== labelAnchors[row] && (blocks[row]?.at(-1)?.height ?? 0) > 0;
  const formatted = blocks.map((row, index) =>
    row.map(({ height }, group) => {
      const amount = segments[index]?.values[group] ?? 0;
      if (amount === 0) return numberFormat(0, locale).format(0);
      // The division and multiplication can leave an exact half just below its rounding point.
      const value = normalize ? Math.round(height + height * Number.EPSILON) : amount;
      const affixes = normalize ? { suffix: "%" } : { prefix, suffix };
      return formatValue(value, numberFormat(value, locale), affixes);
    }),
  );

  useLayoutEffect(() => {
    const plot = list.current;
    const mark = plot?.querySelector<HTMLElement>(`.${styles.mark}`);
    const { inside, lastValue } = styles;
    if (!plot || !mark || !inside || !lastValue) return;
    const values = Array.from(plot.querySelectorAll<HTMLElement>(`.${styles.value}`));
    const lines = Array.from(leaders.current?.getElementsByTagName("line") ?? []);
    const place = () => {
      if (!plot.offsetWidth) return;
      // The width cap is in em, so the actual ink edge is needed in the plot's coordinates.
      const right = 100 - bandWidth / 2 + (mark.offsetWidth / plot.offsetWidth) * 50;
      for (const line of lines) line.setAttribute("x1", String(right));
      for (const value of values) {
        const block = value.previousElementSibling;
        if (!(block instanceof HTMLElement)) continue;
        const fits =
          value.scrollWidth <= block.offsetWidth && value.offsetHeight <= block.offsetHeight;
        value.classList.toggle(inside, fits);
        if (value.classList.contains(lastValue) && focusLeader.current)
          focusLeader.current.style.opacity = fits ? "" : "var(--focus-leader-opacity, 1)";
      }
    };
    place();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(place);
    observer.observe(plot);
    observer.observe(mark);
    for (const value of values) observer.observe(value);
    return () => observer.disconnect();
  }, [bandWidth]);

  function draw(tl: gsap.core.Timeline, index: number, start: number) {
    const spread = Math.min(duration.base, stagger * 2 * (groups.length - 1));
    segments[index]?.values.forEach((value, group) => {
      if (value === 0) return;
      const rank = group / (groups.length - 1);
      const key = index * groups.length + group;
      tl.fromTo(
        growth,
        { [key]: 0 },
        { [key]: 1, duration: duration.long, ease: ease.heavy },
        start + spread * rank * (2 - rank),
      );
    });
    drawLabels(tl, index, start + spread + duration.slow);
  }

  function drawLabels(tl: gsap.core.Timeline, index: number, arrive: number) {
    const aside = Array.from(labels.current?.children ?? []);
    const lines = leaders.current?.getElementsByTagName("line");
    const timing = { duration: duration.base, ease: ease.heavy };
    const firstLeaderBeat = labelTops.findIndex((tops) =>
      tops.some((top, row) => hasLeader(row, top)),
    );
    if (index === firstLeaderBeat)
      tl.fromTo(
        leaders.current,
        { "--line-wipe": 0 },
        { "--line-wipe": 1, ...timing },
        arrive - duration.base,
      );
    tl.fromTo(
      aside[index] ?? null,
      { visibility: "hidden", clipPath: "inset(120% 0% -20% 0%)" },
      { visibility: "visible", clipPath: "inset(-20% 0% -20% 0%)", ...timing },
      arrive,
    );
    for (const [row, label] of aside.slice(0, index + 1).entries()) {
      const anchor = labelAnchors[row] ?? 0;
      const from = labelTops[index - 1]?.[row] ?? anchor;
      const to = labelTops[index]?.[row] ?? anchor;
      if (from === to) continue;
      // Earlier labels make room before the new one rises, including on reverse.
      const move = row < index ? arrive - duration.quick : arrive;
      if (row < index)
        tl.fromTo(
          label,
          { top: `${from}%` },
          { top: `${to}%`, ...timing, immediateRender: false },
          move,
        );
      const line = lines?.[row];
      if (line && hasLeader(row, to))
        tl.fromTo(
          line,
          { attr: { y2: from }, visibility: hasLeader(row, from) ? "visible" : "hidden" },
          { attr: { y2: to }, visibility: "visible", ...timing, immediateRender: false },
          move,
        );
    }
  }

  function focusSegment(tl: gsap.core.Timeline) {
    const start = tl.duration();
    const timing = { duration: duration.slow, ease: ease.heavy };
    const rows = Array.from(list.current?.children ?? []);
    const aside = Array.from(labels.current?.children ?? []);
    const lines = Array.from(leaders.current?.getElementsByTagName("line") ?? []);
    const focused = rows[focus];
    const marks = (row: Element) => Array.from(row.getElementsByClassName(styles.mark ?? ""));
    if (focused) {
      tl.fromTo(
        marks(focused),
        { backgroundColor: neutral[focus % 2] },
        { backgroundColor: focusInk, ...timing, immediateRender: false },
        start,
      );
      tl.fromTo(
        focused.getElementsByClassName(styles.value ?? ""),
        { visibility: "hidden", clipPath: "inset(50% 0% 50% 0%)" },
        { visibility: "visible", clipPath: "inset(-20% 0% -20% 0%)", ...timing },
        start,
      );
    }
    tl.fromTo(aside[focus] ?? null, { color: data.label }, { color: focusInk, ...timing }, start);
    // Layout applies this fade only when the last group's value takes the gutter.
    if (hasLeader(focus, labelTops.at(-1)?.[focus] ?? 0))
      tl.fromTo(
        focusLeader.current,
        { "--focus-leader-opacity": 1 },
        { "--focus-leader-opacity": 0, ...timing, immediateRender: false },
        start,
      );
    addStepBack(
      tl,
      {
        marks: rows.filter((_, index) => index !== focus).flatMap(marks),
        texts: [
          ...aside.filter((_, index) => index !== focus),
          ...lines.filter(
            (_, row) => row !== focus && hasLeader(row, labelTops.at(-1)?.[row] ?? 0),
          ),
        ],
      },
      start,
      timing,
    );
  }

  useTemplateMotion(
    at,
    (tl) => {
      addFrameEntrance(tl, frame);
      draw(tl, 0, 0);
    },
    [
      ...segments
        .slice(1)
        .map((_, index) => (tl: gsap.core.Timeline) => draw(tl, index + 1, tl.duration())),
      focusSegment,
    ],
  );

  return (
    <ChartFrame
      template="stacked-bars"
      frame={frame}
      title={title}
      label={`Stacked column chart, ${groups.length} groups, ${segments.length} segments`}
      source={source}
      hidden={clicks < at}
    >
      <ValuePlot
        axis={axis}
        labels={groups}
        spread="bands"
        prefix={normalize ? undefined : prefix}
        suffix={normalize ? "%" : suffix}
        aside={
          <div className={styles.endLabels} ref={labels}>
            {Array.from(segments.entries(), ([index, { label }]) => (
              <span
                className={styles.endLabel}
                key={index}
                style={{ top: `${labelTops[index]?.[index]}%` }}
              >
                {label}
              </span>
            ))}
          </div>
        }
      >
        <PlotLines wipe={leaders}>
          {Array.from(labelAnchors.entries(), ([row, anchor]) => (
            <g key={row} ref={row === focus ? focusLeader : undefined}>
              <line
                className={styles.leader}
                x2={100}
                y1={anchor}
                y2={anchor}
                style={{ visibility: "hidden" }}
              />
            </g>
          ))}
        </PlotLines>
        <ol className={styles.segments} ref={list} role="presentation">
          {Array.from(segments.entries(), ([index, { label, values }]) => (
            <li
              className={styles.segment}
              key={index}
              role="img"
              aria-label={`${label}: ${groups.map((group, i) => `${group} ${formatted[index]?.[i]}`).join(", ")}`}
              aria-hidden={clicks < at + index || undefined}
              aria-current={index === focus && clicks >= at + segments.length ? "true" : undefined}
            >
              {Array.from((blocks[index] ?? []).entries(), ([group, { height }]) => {
                const bottom = levels[group] ?? 0;
                const scale = growth[index * groups.length + group] ?? 0;
                levels[group] = bottom + height * scale;
                return values[group] === 0 ? null : (
                  <span
                    className={styles.block}
                    key={group}
                    style={{
                      left: `${categoryLeft(group, groups.length, "bands")}%`,
                      width: `${bandWidth}%`,
                      bottom: `${bottom}%`,
                      height: `${height}%`,
                    }}
                  >
                    <span
                      className={styles.mark}
                      style={{
                        backgroundColor: neutral[index % 2],
                        scale: `1 ${scale}`,
                        bottom: bottom > 0 ? "min(1px, 15%)" : undefined,
                      }}
                    />
                    {index === focus && (
                      <span
                        className={
                          group === groups.length - 1
                            ? `${styles.value} ${styles.lastValue}`
                            : styles.value
                        }
                        aria-hidden="true"
                      >
                        {formatted[index]?.[group]}
                      </span>
                    )}
                  </span>
                );
              })}
            </li>
          ))}
        </ol>
      </ValuePlot>
    </ChartFrame>
  );
}
