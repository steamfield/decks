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
  // Rounding the counter up to the target would claim success before the fill gets there.
  const rounded = formatValue(amount, valueFormat, affixes);
  const counter =
    amount < goal && rounded === goalText && value >= goal
      ? formatValue(
          amount,
          new Intl.NumberFormat(locale, {
            ...valueFormat.resolvedOptions(),
            roundingMode: "trunc",
          }),
          affixes,
        )
      : rounded;
  const fillWidth = (amount / ceiling) * 100;
  const fillColor = ink(accent ?? theme().data.accent, 3);

  useTemplateMotion(at, (tl) => {
    const fillStart = addFrameEntrance(tl, frame);
    const closed = { clipPath: "inset(120% 0 -20%)", visibility: "hidden" };
    const open = {
      clipPath: "inset(-20% 0 -20%)",
      visibility: "visible",
      duration: duration.base,
      ease: ease.draw,
    };
    tl.fromTo(
      bar.current,
      { scaleY: 0 },
      { scaleY: 1, duration: duration.base, ease: ease.draw },
      0,
    );
    tl.fromTo(
      goalTick.current,
      { scaleY: 0 },
      { scaleY: 1, duration: duration.base, ease: ease.draw },
      0,
    );
    tl.fromTo(goalCaption.current, closed, open, 0);
    tl.fromTo(summary.current, closed, open, fillStart);
    tl.fromTo(
      progress,
      { fraction: 0 },
      { fraction: 1, duration: duration.long, ease: ease.heavy },
      fillStart,
    );
    // Only the length of the tick reacts. Its position always means the same amount.
    const reaction = value >= goal ? 1.22 : 0.88;
    const approach = fillStart + (duration.slow * goal) / ceiling;
    tl.to(
      goalTick.current,
      { scaleY: reaction, duration: duration.base, ease: ease.draw },
      Math.max(duration.base, approach - duration.quick),
    );
    tl.to(goalTick.current, { scaleY: 1, duration: duration.base, ease: ease.draw }, ">");
  });

  return (
    <ChartFrame
      template="progress-goal"
      frame={frame}
      title={title}
      source={source}
      label="Progress toward a goal"
      hidden={clicks < at}
    >
      <div className={styles.chart}>
        <div className={styles.summary} ref={summary} aria-hidden="true">
          <div className={styles.amount}>
            <span className={styles.value} data-value={formatValue(value, valueFormat, affixes)}>
              <span>{counter}</span>
            </span>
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
