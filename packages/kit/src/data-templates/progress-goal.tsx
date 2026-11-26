/** A single measure and its goal, revealed together in one beat. */
import { duration, ease, useTween } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, useMemo, useRef } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import { addLineWipe, PlotLines } from "./plot-lines";
import styles from "./progress-goal.module.css";
import { invalid, requireAmount, requireText } from "./validate";
import { valueAxis } from "./value-axis";
import { ValuePlot } from "./value-plot";

/** Reveals a goal and then grows the fill and counts to the actual value.
 * @throws When the label, value or goal violates the template's limits.
 */
export function ProgressGoal({
  template,
  label,
  value,
  goal,
  at = 0,
  accent,
  title,
  source,
  prefix = "",
  suffix = "",
}: DataProps<"progress-goal">): ReactNode {
  requireText(template, "label", label, 24);
  requireAmount(template, "value", value);
  if (!Number.isFinite(goal) || goal <= 0)
    invalid(template, "goal", "be a finite number above 0", goal);

  const max = Math.max(value, goal);
  const axis = useMemo(() => valueAxis([0, max]), [max]);
  const frame = useChartFrame();
  const track = useRef<HTMLDivElement>(null);
  const goalCaption = useRef<HTMLSpanElement>(null);
  const goalWipe = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLDivElement>(null);
  const { clicks, renderContext } = useSlide();
  // An already-built pose can paint before the timeline publishes its initial seek.
  const finishedOnMount = clicks >= at && (clicks > 0 || renderContext !== "slide");
  const progress = useTween({ fraction: finishedOnMount ? 1 : 0 });
  const locale = useNumberLocale();
  const valueFormat = useMemo(() => numberFormat(value, locale), [value, locale]);
  const goalFormat = useMemo(() => numberFormat(goal, locale), [goal, locale]);
  const percentFormat = useMemo(
    () => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }),
    [locale],
  );
  const affixes = { prefix, suffix };
  const goalText = formatValue(goal, goalFormat, affixes);
  // Trim floating-point noise so an exact half percentage point rounds up.
  const ratio = Number((value / goal).toPrecision(15));
  const goalPosition = (goal / axis.ceiling) * 100;
  const amount = value * progress.fraction;
  const fillWidth = (value / axis.ceiling) * 100 * progress.fraction;
  const fillColor = ink(accent ?? theme().data.accent, 3);

  useTemplateMotion(at, (tl) => {
    const start = addFrameEntrance(tl, frame);
    const appear = { autoAlpha: 1, duration: duration.quick, ease: ease.snap };
    tl.fromTo([track.current, goalCaption.current], { autoAlpha: 0 }, appear, start);
    // Establish the target before drawing the amount against it.
    const fillStart = addLineWipe(tl, goalWipe, start);
    tl.fromTo(summary.current, { autoAlpha: 0 }, appear, fillStart);
    // One tween keeps the fill and both counters in step in either direction.
    tl.fromTo(
      progress,
      { fraction: 0 },
      { fraction: 1, duration: duration.slow, ease: ease.snap },
      fillStart,
    );
  });

  return (
    <ChartFrame
      frame={frame}
      title={title}
      source={source}
      label="Progress toward a goal"
      hidden={clicks < at}
    >
      <div className={styles.chart}>
        <div className={styles.summary} ref={summary} aria-hidden="true">
          <div className={styles.amount}>
            <span className={styles.value}>{formatValue(amount, valueFormat, affixes)}</span>
            <span>{label}</span>
          </div>
          <span className={styles.percent}>
            {formatValue(ratio * progress.fraction, percentFormat)} of goal
          </span>
        </div>
        <div className={styles.plot}>
          <ValuePlot axis={axis} labels={[]} spread="points" ticks={false}>
            <div
              className={styles.track}
              ref={track}
              role="img"
              aria-label={`${label}: ${formatValue(value, valueFormat, affixes)} of ${goalText}, ${formatValue(ratio, percentFormat)}`}
            >
              <span
                className={styles.fill}
                style={{ width: `${fillWidth}%`, backgroundColor: fillColor }}
                aria-hidden="true"
              />
            </div>
            <PlotLines wipe={goalWipe}>
              <line
                className={styles.marker}
                x1={goalPosition}
                x2={goalPosition}
                y1={-12}
                y2={112}
              />
            </PlotLines>
            <span
              className={styles.goal}
              ref={goalCaption}
              style={{ left: `${goalPosition}%`, translate: `${-goalPosition}% 0` }}
              aria-hidden="true"
            >
              Goal {goalText}
            </span>
          </ValuePlot>
        </div>
      </div>
    </ChartFrame>
  );
}
