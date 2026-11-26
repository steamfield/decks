/** A waterfall that builds its opening balance, signed changes and closing balance in three beats. */
import { duration, ease, type gsap, stagger, useTween } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { useMemo, useRef } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { addLineWipe, PlotLines } from "./plot-lines";
import { invalid, requireAffix, requireClick, requireCount, requireText } from "./validate";
import { categoryLeft, ValuePlot } from "./value-plot";
import styles from "./waterfall.module.css";
import { waterfallLayout } from "./waterfall-layout";

function validate({
  at = 0,
  source,
  start,
  changes,
  end,
  prefix = "",
  suffix = "",
}: DataProps<"waterfall">) {
  const name = "waterfall";
  const labelLimit = 6;
  requireClick(name, at);
  requireText(name, "source", source, 60);
  requireText(name, "start.label", start.label, labelLimit);
  if (!Number.isFinite(start.value) || start.value <= 0)
    invalid(name, "start.value", "be a finite number above 0", start.value);
  requireCount(name, "changes", changes, 1, 6);
  changes.forEach(({ label, value }, index) => {
    requireText(name, `changes[${index}].label`, label, labelLimit);
    if (!Number.isFinite(value) || value === 0)
      invalid(name, `changes[${index}].value`, "be a finite nonzero number", value);
  });
  requireText(name, "end", end, labelLimit);
  requireAffix(name, "prefix", prefix);
  requireAffix(name, "suffix", suffix);
}

/**
 * Shows how signed changes turn an opening balance into a closing balance, then accents the driver.
 *
 * @throws When a prop violates the template limits or the running total drops below zero.
 */
export function Waterfall(props: DataProps<"waterfall">) {
  validate(props);
  const { at = 0, accent = "cyan", source, start, changes, end, prefix = "", suffix = "" } = props;
  const axis = useMemo(
    () =>
      waterfallLayout(
        start.value,
        changes.map(({ value }) => value),
      ),
    [start.value, changes],
  );
  const { steps, driver } = axis;
  const data = useMemo(
    () => [start, ...changes, { label: end, value: axis.end }],
    [start, changes, end, axis.end],
  );
  const frame = useChartFrame();
  const changeWipe = useRef<HTMLDivElement>(null);
  const closingWipe = useRef<HTMLDivElement>(null);
  const columns = useRef<(HTMLSpanElement | null)[]>([]);
  const lines = useRef<(SVGLineElement | null)[]>([]);
  const progress = useTween(Object.fromEntries(data.map((_, index) => [index, 0])));
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const formats = useMemo(
    () => data.map(({ value }) => numberFormat(Math.abs(value), locale)),
    [data, locale],
  );
  const plain = theme().text.muted;
  const rose = ink("rose", 3);
  const last = data.length - 1;
  const left = (index: number) => categoryLeft(index, data.length, "bands");
  const width = 64 / data.length;
  const format = (index: number, value: number) => {
    const rising = steps[index]?.rising;
    const sign = rising === undefined ? "" : rising ? "+" : "−";
    return `${sign}${prefix}${formats[index]?.format(value) ?? ""}${suffix}`;
  };

  function addColumn(tl: gsap.core.Timeline, index: number, time: number, seconds: number) {
    const timing = { duration: seconds, ease: ease.snap };
    tl.fromTo(
      columns.current[index] ?? null,
      { height: "0%", opacity: 0 },
      { height: `${steps[index]?.height ?? 0}%`, opacity: 1, ...timing },
      time,
    );
    // Tween progress so GSAP's rounding cannot turn a small amount into zero.
    tl.fromTo(progress, { [index]: 0 }, { [index]: 1, ...timing }, time);
  }

  function addConnector(tl: gsap.core.Timeline, index: number, time: number, seconds: number) {
    tl.fromTo(
      lines.current[index] ?? null,
      { opacity: 0 },
      { opacity: 1, duration: seconds, ease: ease.snap },
      time,
    );
  }

  useTemplateMotion(at, (tl) => addColumn(tl, 0, addFrameEntrance(tl, frame), duration.slow), [
    (tl) => {
      const time = tl.duration();
      addLineWipe(tl, changeWipe, time);
      // All changes overlap inside one spread, so the last never waits for the earlier ones.
      const gap = Math.min(stagger * 3, duration.base / Math.max(1, changes.length - 1));
      changes.forEach((_, index) => {
        addColumn(tl, index + 1, time + index * gap, duration.slow);
        // A connector leaves its column at the finished total, so wait for that edge to arrive.
        const settled = index === 0 ? time : time + (index - 1) * gap + duration.slow;
        addConnector(
          tl,
          index,
          settled,
          index === 0 ? duration.quick : Math.min(duration.quick, gap),
        );
      });
    },
    (tl) => {
      const time = tl.duration();
      addLineWipe(tl, closingWipe, time);
      addColumn(tl, last, time, duration.base);
      addConnector(tl, last - 1, time, duration.quick);
      // Focus starts with the closing total. Delaying its initial styles preserves beat 2.
      const timing = { immediateRender: false, duration: duration.base, ease: ease.snap };
      tl.fromTo(
        columns.current[driver + 1] ?? null,
        { backgroundColor: steps[driver + 1]?.rising ? plain : rose },
        { backgroundColor: ink(accent, 3), ...timing },
        time,
      );
      const others = columns.current.slice(1, last).filter((_, index) => index !== driver);
      if (others.length) tl.fromTo(others, { opacity: 1 }, { opacity: 0.4, ...timing }, time);
    },
  ]);

  const connectors = Array.from(steps.slice(0, -1).entries(), ([index, step]) => {
    // An outgoing connector leaves a fall at its lower edge, where that change ends.
    const level = step.rising === false ? step.bottom : step.bottom + step.height;
    return (
      <line
        key={index}
        ref={(line) => {
          lines.current[index] = line;
        }}
        className={styles.connector}
        x1={left(index) + width / 2}
        x2={left(index + 1) - width / 2}
        y1={100 - level}
        y2={100 - level}
        style={{ opacity: 0 }}
      />
    );
  });

  return (
    <ChartFrame frame={frame} accent={accent} source={source}>
      <ValuePlot axis={axis} labels={data.map(({ label }) => label)} spread="bands">
        <PlotLines wipe={changeWipe}>{connectors.slice(0, -1)}</PlotLines>
        <PlotLines wipe={closingWipe}>{connectors.at(-1)}</PlotLines>
        <ol className={styles.steps}>
          {Array.from(steps.entries(), ([index, { bottom, height, rising }]) => {
            const label = data[index]?.label;
            const value = Math.abs(data[index]?.value ?? 0);
            const click = at + (index === 0 ? 0 : index === last ? 2 : 1);
            const falling = rising === false;
            return (
              <li
                key={`${index}-${label}`}
                className={styles.step}
                style={{ left: `${left(index)}%`, width: `${width}%` }}
                aria-label={`${label}: ${format(index, value)}`}
                aria-hidden={clicks < click ? true : undefined}
                aria-current={clicks >= at + 2 && index === driver + 1 ? "true" : undefined}
              >
                <span
                  className={styles.column}
                  ref={(column) => {
                    columns.current[index] = column;
                  }}
                  style={{
                    ...(falling ? { top: `${100 - bottom - height}%` } : { bottom: `${bottom}%` }),
                    backgroundColor: falling ? rose : plain,
                    opacity: 0,
                  }}
                  aria-hidden="true"
                >
                  <span className={styles.value}>
                    {format(index, value * (progress[index] ?? 0))}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </ValuePlot>
    </ChartFrame>
  );
}
