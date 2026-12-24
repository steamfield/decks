/** A scatter chart that builds the cloud before revealing its trend and named points. */
import { duration, ease, type gsap } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { createRef, type ReactNode, useMemo, useRef } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import { PlotLines } from "./plot-lines";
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
    if (typeof point !== "object" || point === null)
      invalid(template, `points[${index}]`, "be a point with finite x and y", point);
    if (!Number.isFinite(point.x))
      invalid(template, `points[${index}].x`, "be a finite number", point.x);
    if (!Number.isFinite(point.y))
      invalid(template, `points[${index}].y`, "be a finite number", point.y);
    if (point.label !== undefined) {
      requireText(template, `points[${index}].label`, point.label, 14);
      labelled++;
    }
  }
  const first = points[0];
  if (first && points.every(({ x }) => x === first.x))
    invalid(template, "points", "have at least two distinct x values", first.x);
  if (first && points.every(({ y }) => y === first.y))
    invalid(template, "points", "have at least two distinct y values", first.y);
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
 * @throws {Error} When a prop violates the template limits or either axis has constant values.
 */
export function Scatter(props: DataProps<"scatter">): ReactNode {
  validate(props);
  const { data } = theme();
  const { at = 0, accent = data.accent, title, source, x, y, points, trend = false } = props;
  const layout = useMemo(() => scatterLayout(points, trend), [points, trend]);
  const frame = useChartFrame();
  const axes = useRef<HTMLDivElement>(null);
  const wipe = useRef<HTMLDivElement>(null);
  const marks = useMemo(
    () =>
      points.map((point) => ({
        point,
        dot: createRef<HTMLSpanElement>(),
        name: createRef<HTMLSpanElement>(),
      })),
    [points],
  );
  const named = marks.filter(({ point }) => point.label !== undefined);
  const { clicks } = useSlide();
  const focused = clicks > at;
  const locale = useNumberLocale();
  const focusColor = ink(accent, 3);
  const trendColor = named.length ? data.value : focusColor;
  const trendRise = layout.trend ? layout.trend.y1 - layout.trend.y2 : 0;
  const trendName = trendRise > 0 ? "Trend rising" : trendRise < 0 ? "Trend falling" : "Trend flat";
  const formatPoint = (value: number) => formatCoordinate(value, numberFormat(value, locale));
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
    const labels = axes.current?.querySelectorAll(
      `.${styles.yTitle}, .${styles.yTicks} span, .${styles.xAxis}`,
    );
    tl.fromTo(
      labels ?? [],
      { clipPath: "inset(120% 0 -20%)" },
      { clipPath: "inset(-20% 0 -20%)", duration: duration.base, ease: ease.draw },
      0,
    );
    const order = marks.toSorted((a, b) => a.point.x - b.point.x);
    order.forEach(({ dot }, rank) => {
      const spread =
        Math.min(duration.slow, duration.quick * (order.length - 1)) *
        Math.sqrt(rank / (order.length - 1));
      tl.fromTo(
        dot.current,
        { scale: 0 },
        { scale: 1, duration: duration.quick, ease: ease.land },
        start + spread,
      );
      // Each point drops the last stretch onto its value.
      tl.fromTo(
        dot.current,
        { y: "-1.8em" },
        { y: 0, duration: duration.base, ease: ease.draw },
        start + spread,
      );
    });
  }

  function focusCloud(tl: gsap.core.Timeline) {
    const start = tl.duration();
    const timing = { duration: duration.slow, ease: ease.land };
    const others = marks.filter(({ point }) => point.label === undefined);
    if (layout.trend)
      tl.fromTo(
        wipe.current,
        { "--line-wipe": 0 },
        { "--line-wipe": 1, duration: duration.slow, ease: ease.draw },
        start,
      );
    // Keep every dot in place as the less prominent ones make room for the names.
    addStepBack(tl, { marks: others.map(({ dot }) => dot.current), texts: [] }, start, timing);
    if (named.length) {
      tl.fromTo(
        named.map(({ dot }) => dot.current),
        { backgroundColor: data.mark },
        { backgroundColor: focusColor, ...timing },
        start,
      );
      tl.fromTo(
        named.map(({ name }) => name.current),
        { visibility: "hidden", clipPath: "inset(120% 0 -20%)" },
        { visibility: "visible", clipPath: "inset(-20% 0 -20%)", ...timing },
        start,
      );
    }
  }

  useTemplateMotion(at, revealCloud, [focusCloud]);

  return (
    <ChartFrame
      template="scatter"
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
            <div role="img" aria-label={trendName} aria-hidden={!focused || undefined}>
              <PlotLines wipe={wipe}>
                <line className={styles.trend} {...layout.trend} style={{ stroke: trendColor }} />
              </PlotLines>
            </div>
          )}
          <div className={styles.cloud}>
            {Array.from(layout.points.entries(), ([index, { left, top }]) => {
              const mark = marks[index];
              if (!mark) return null;
              const { point } = mark;
              const name = point.label;
              const description =
                name === undefined
                  ? undefined
                  : `${name}: ${x} ${formatPoint(point.x)}, ${y} ${formatPoint(point.y)}`;
              return (
                <div
                  className={styles.point}
                  key={`${index}-${left}-${top}`}
                  style={{ left: `${left}%`, top: `${top}%` }}
                >
                  <span
                    className={styles.dot}
                    ref={mark.dot}
                    role="img"
                    aria-label={description}
                    aria-hidden={name === undefined || undefined}
                    aria-current={name !== undefined && focused ? "true" : undefined}
                    style={{ backgroundColor: data.mark }}
                  />
                  {name !== undefined && (
                    <span
                      className={left > 70 ? `${styles.name} ${styles.nameBefore}` : styles.name}
                      ref={mark.name}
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
