/** A scatter chart that builds the cloud before revealing its trend and named points. */
import { duration, ease, type gsap, stagger } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, useMemo, useRef } from "react";
import { useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import { addLineWipe, PlotLines } from "./plot-lines";
import styles from "./scatter.module.css";
import { scatterLayout } from "./scatter-layout";
import { addStepBack } from "./step-back";
import { invalid, requireCount, requireText } from "./validate";

function formatCoordinate(value: number, format: Intl.NumberFormat): string {
  return formatValue(value, format, { signed: value < 0 });
}

function validate({ template, x, y, points, trend = false }: DataProps<"scatter">) {
  requireText(template, "x", x, 24);
  requireText(template, "y", y, 24);
  requireCount(template, "points", points, 3, 40);
  let labelled = 0;
  for (const [index, point] of points.entries()) {
    if (!Number.isFinite(point?.x))
      invalid(template, `points[${index}].x`, "be a finite number", point?.x);
    if (!Number.isFinite(point?.y))
      invalid(template, `points[${index}].y`, "be a finite number", point?.y);
    if (point.label !== undefined) {
      requireText(template, `points[${index}].label`, point.label, 14);
      labelled++;
    }
  }
  if (labelled > 5) invalid(template, "points", "have at most 5 labels", labelled);
  if (typeof trend !== "boolean") invalid(template, "trend", "be a boolean", trend);
  if (!trend && !labelled)
    invalid(
      template,
      "trend",
      "be true or a point must have a label (otherwise beat 2 would show nothing)",
      trend,
    );
}

/** Draws the relationship between two measures and brings the trend and named points forward.
 * @throws {Error} When a prop violates the template limits or a trend has constant x.
 */
export function Scatter(props: DataProps<"scatter">): ReactNode {
  validate(props);
  const { data } = theme();
  const { at = 0, accent = data.accent, title, source, x, y, points, trend = false } = props;
  const layout = useMemo(() => scatterLayout(points, trend), [points, trend]);
  const frame = useChartFrame();
  const axes = useRef<HTMLDivElement>(null);
  const cloud = useRef<HTMLDivElement>(null);
  const wipe = useRef<HTMLDivElement>(null);
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const focusColor = ink(accent, 3);
  const trendColor = points.some(({ label }) => label !== undefined) ? data.value : focusColor;
  const xFormat = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: layout.xDigits }),
    [locale, layout.xDigits],
  );
  const yFormat = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: layout.yDigits }),
    [locale, layout.yDigits],
  );

  function revealCloud(tl: gsap.core.Timeline) {
    const start = addFrameEntrance(tl, frame);
    // Let the axes arrive during the end of the frame wipe so the cloud has a scale.
    tl.fromTo(
      axes.current,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: duration.quick, ease: ease.snap },
      start - duration.quick,
    );
    const dots = Array.from(cloud.current?.children ?? [], (item) => item.firstElementChild);
    const order = layout.points.map(({ left }, index) => ({ left, index }));
    order.sort((a, b) => a.left - b.left);
    // Bound the spread so forty dots still read as one build.
    const gap = Math.min(stagger * 2, duration.base / (order.length - 1));
    order.forEach(({ index }, rank) => {
      tl.fromTo(
        dots[index] ?? null,
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: duration.base, ease: ease.snap },
        start + rank * gap,
      );
    });
  }

  function focusCloud(tl: gsap.core.Timeline) {
    const start = tl.duration();
    const timing = { duration: duration.base, ease: ease.snap };
    const items = Array.from(cloud.current?.children ?? []);
    const named = items.filter((item) => item.childElementCount === 2);
    const others = items.filter((item) => item.childElementCount === 1);
    if (layout.trend) addLineWipe(tl, wipe, start);
    // Keep every dot in place as the less prominent ones make room for the names.
    addStepBack(
      tl,
      { marks: others.map((item) => item.firstElementChild), texts: [] },
      start,
      timing,
    );
    if (named.length) {
      tl.fromTo(
        named.map((item) => item.firstElementChild),
        { backgroundColor: data.mark },
        { backgroundColor: focusColor, ...timing },
        start,
      );
      tl.fromTo(
        named.map((item) => item.lastElementChild),
        { autoAlpha: 0 },
        { autoAlpha: 1, ...timing },
        start,
      );
    }
  }

  useTemplateMotion(at, revealCloud, [focusCloud]);

  return (
    <ChartFrame
      frame={frame}
      title={title}
      label={`Scatter chart, ${points.length} points, ${x} and ${y}`}
      source={source}
      hidden={clicks < at}
    >
      <div className={styles.axes} ref={axes}>
        <div className={styles.yTitle}>{y}</div>
        <div className={styles.yTicks} aria-hidden="true">
          <span>{formatCoordinate(layout.yMax, yFormat)}</span>
          <span>{formatCoordinate(layout.yMin, yFormat)}</span>
        </div>
        <div className={styles.plot}>
          {layout.trend && (
            <PlotLines wipe={wipe}>
              <line className={styles.trend} {...layout.trend} style={{ stroke: trendColor }} />
            </PlotLines>
          )}
          <div className={styles.cloud} ref={cloud}>
            {Array.from(layout.points.entries(), ([index, { left, top }]) => {
              const point = points[index];
              const name = point?.label;
              const description =
                point && name !== undefined
                  ? `${name}: ${formatCoordinate(point.x, xFormat)}, ${formatCoordinate(point.y, yFormat)}`
                  : undefined;
              return (
                <div
                  className={styles.point}
                  key={`${index}-${left}-${top}`}
                  style={{ left: `${left}%`, top: `${top}%` }}
                >
                  <span
                    className={styles.dot}
                    role="img"
                    aria-label={description}
                    aria-hidden={name === undefined || undefined}
                    aria-current={name !== undefined && clicks > at ? "true" : undefined}
                    style={{ backgroundColor: data.mark }}
                  />
                  {name !== undefined && (
                    <span
                      className={left > 70 ? `${styles.name} ${styles.nameBefore}` : styles.name}
                      aria-hidden="true"
                      style={{ color: focusColor }}
                    >
                      {name}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <div className={styles.xAxis}>
          <span aria-hidden="true">{formatCoordinate(layout.xMin, xFormat)}</span>
          <div>{x}</div>
          <span aria-hidden="true">{formatCoordinate(layout.xMax, xFormat)}</span>
        </div>
      </div>
    </ChartFrame>
  );
}
