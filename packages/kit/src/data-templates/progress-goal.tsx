/** A single measure and its goal, revealed together in one beat. */
import { duration, ease, useTween } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, useRef } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import { PlotLines } from "./plot-lines";
import styles from "./progress-goal.module.css";
import { invalid, requireAmount, requireText } from "./validate";

function displayRatio(value: number, goal: number): number {
  // Trim division noise before rounding exact half percentage points.
  const ratio = Number((value / goal).toPrecision(15));
  if (value < goal && ratio >= 0.995) return 0.99;
  if (value > 0 && ratio < 0.005) return 0.01;
  return ratio;
}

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

  const ceiling = Math.max(value, goal);
  const frame = useChartFrame();
  const bar = useRef<HTMLDivElement>(null);
  const goalCaption = useRef<HTMLSpanElement>(null);
  const goalTick = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLDivElement>(null);
  const { clicks } = useSlide();
  const progress = useTween({ fraction: 0 });
  const locale = useNumberLocale();
  const valueFormat = numberFormat(value, locale);
  const goalFormat = numberFormat(goal, locale);
  const percentFormat = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 0,
  });
  const affixes = { prefix, suffix };
  const goalText = formatValue(goal, goalFormat, affixes);
  const goalPosition = (goal / ceiling) * 100;
  const amount = value * progress.fraction;
  const fillWidth = (amount / ceiling) * 100;
  const fillColor = ink(accent ?? theme().data.accent, 3);

  useTemplateMotion(at, (tl) => {
    const start = addFrameEntrance(tl, frame);
    const appear = { autoAlpha: 1, duration: duration.quick, ease: ease.snap };
    tl.fromTo(
      [bar.current, goalTick.current, goalCaption.current],
      { autoAlpha: 0 },
      appear,
      start,
    );
    // Establish the target before drawing the amount against it.
    const fillStart = start + appear.duration;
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
            {formatValue(displayRatio(amount, goal), percentFormat)} of goal
          </span>
        </div>
        <div className={styles.track}>
          <div
            className={styles.bar}
            ref={bar}
            role="img"
            aria-label={`${label}: ${formatValue(value, valueFormat, affixes)} of ${goalText} goal, ${formatValue(displayRatio(value, goal), percentFormat)}`}
          >
            <span
              className={styles.fill}
              style={{ width: `${fillWidth}%`, backgroundColor: fillColor }}
              aria-hidden="true"
            />
          </div>
          <PlotLines wipe={goalTick}>
            <line className={styles.marker} x1={goalPosition} x2={goalPosition} y1={-12} y2={112} />
          </PlotLines>
          <span
            className={styles.goal}
            ref={goalCaption}
            style={{
              left: `${goalPosition}%`,
              // The caption hangs inward as its tick approaches either edge.
              translate: `${-goalPosition}% 0`,
            }}
            aria-hidden="true"
          >
            Goal {goalText}
          </span>
        </div>
      </div>
    </ChartFrame>
  );
}
