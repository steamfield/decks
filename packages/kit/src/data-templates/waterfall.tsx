/** A waterfall that builds its opening balance, signed changes and closing balance in three beats. */
import { duration, ease, type gsap, stagger, useTween } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { addLineWipe, PlotLines } from "./plot-lines";
import { invalid, requireAffix, requireClick, requireCount, requireText } from "./validate";
import { bandLabelLimit, categoryLeft, ValuePlot } from "./value-plot";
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
  requireClick(name, at);
  requireText(name, "source", source, 60);
  requireCount(name, "changes", changes, 1, 6);
  const labelLimit = bandLabelLimit(changes.length + 2);
  requireText(name, "start.label", start?.label, labelLimit);
  if (!Number.isFinite(start.value) || start.value <= 0)
    invalid(name, "start.value", "be a finite number above 0", start.value);
  for (const [index, change] of changes.entries()) {
    requireText(name, `changes[${index}].label`, change?.label, labelLimit);
    const { value } = change;
    if (!Number.isFinite(value) || value === 0)
      invalid(name, `changes[${index}].value`, "be a finite nonzero number", value);
  }
  requireText(name, "end", end, labelLimit);
  requireAffix(name, "prefix", prefix);
  requireAffix(name, "suffix", suffix);
}

/**
 * Shows how signed changes turn an opening balance into a closing balance, then emphasizes the driver.
 *
 * @throws When a prop violates the template limits or the running total drops below zero.
 */
export function Waterfall(props: DataProps<"waterfall">) {
  validate(props);
  const tokens = theme().data;
  const {
    at = 0,
    accent = tokens.accent,
    title,
    source,
    start,
    changes,
    end,
    prefix = "",
    suffix = "",
  } = props;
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
  const { panel } = frame;
  const plot = useRef<HTMLOListElement>(null);
  const labelRow = useRef<HTMLDivElement>(null);
  const changeWipe = useRef<HTMLDivElement>(null);
  const closingWipe = useRef<HTMLDivElement>(null);
  const progress = useTween(Object.fromEntries(data.map((_, index) => [index, 0])));
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const formats = useMemo(
    () => data.map(({ value }) => numberFormat(Math.abs(value), locale)),
    [data, locale],
  );
  const gain = ink(accent, 3);
  const last = data.length - 1;
  const left = (index: number) => categoryLeft(index, data.length, "bands");
  // A column takes 52 percent of its band before the width cap.
  const width = 52 / data.length;
  // A tenth of the plot leaves about one value line before the browser measures it.
  const [{ connectorWidth, valueClearance }, setGeometry] = useState({
    connectorWidth: width,
    valueClearance: 10,
  });
  const parts = (className: string | undefined) =>
    Array.from(panel.current?.getElementsByClassName(className ?? "") ?? []);
  const format = (index: number, value: number) => {
    const rising = steps[index]?.rising;
    const sign = rising === undefined ? "" : rising ? "+" : "−";
    return `${sign}${prefix}${formats[index]?.format(value) ?? ""}${suffix}`;
  };

  useLayoutEffect(() => {
    const list = plot.current;
    const column = list?.firstElementChild;
    const value = list?.querySelector<HTMLElement>(`.${styles.value}`);
    if (!list || !column || !value) return;
    // Compare the capped width and one line of value text in plot percentages.
    const measure = () => {
      const plotWidth = list.getBoundingClientRect().width;
      if (plotWidth <= 0 || list.offsetHeight <= 0) return;
      const connectorWidth = (column.getBoundingClientRect().width / plotWidth) * 100;
      const gap = Number.parseFloat(getComputedStyle(value).marginBlockStart);
      const valueClearance = ((value.offsetHeight + gap) / list.offsetHeight) * 100;
      setGeometry((current) =>
        current.connectorWidth === connectorWidth && current.valueClearance === valueClearance
          ? current
          : { connectorWidth, valueClearance },
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    observer.observe(column);
    observer.observe(value);
    return () => observer.disconnect();
  }, []);

  function addColumn(tl: gsap.core.Timeline, index: number, time: number, seconds: number) {
    const timing = { duration: seconds, ease: ease.snap };
    tl.fromTo(
      parts(styles.column)[index] ?? null,
      { height: "0%" },
      { height: `${steps[index]?.height ?? 0}%`, ...timing },
      time,
    );
    tl.fromTo(
      [parts(styles.mark)[index], parts(styles.value)[index]],
      { opacity: 0 },
      { opacity: 1, ...timing },
      time,
    );
    // Tween progress so GSAP's rounding cannot turn a small amount into zero.
    tl.fromTo(progress, { [index]: 0 }, { [index]: 1, ...timing }, time);
  }

  function addConnector(tl: gsap.core.Timeline, index: number, time: number, seconds: number) {
    tl.fromTo(
      parts(styles.connector)[index] ?? null,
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
      if (changes.length > 1) {
        // Keep the sign colours while bringing the driver forward at full contrast.
        const timing = { immediateRender: false, duration: duration.base, ease: ease.snap };
        const others = (items: Element[]) => items.slice(1, last).filter((_, i) => i !== driver);
        const labels = Array.from(labelRow.current?.children ?? []);
        const textOpacity = Number(tokens["text-step-back"]);
        tl.fromTo(
          others(parts(styles.mark)),
          { opacity: 1 },
          { opacity: Number(tokens["step-back"]), ...timing },
          time,
        );
        tl.fromTo(
          [...others(parts(styles.value)), ...others(labels)],
          { opacity: 1 },
          { opacity: textOpacity, ...timing },
          time,
        );
      }
    },
  ]);

  const connectors = Array.from(steps.slice(0, -1).entries(), ([index, step]) => {
    // An outgoing connector leaves a fall at its lower edge, where that change ends.
    const level = step.rising === false ? step.bottom : step.bottom + step.height;
    return (
      <line
        key={index}
        className={styles.connector}
        x1={left(index) + connectorWidth / 2}
        x2={left(index + 1) - connectorWidth / 2}
        y1={100 - level}
        y2={100 - level}
        style={{ opacity: 0 }}
      />
    );
  });

  return (
    <ChartFrame frame={frame} source={source} title={title}>
      <ValuePlot
        axis={axis}
        labels={data.map(({ label }) => label)}
        labelRow={labelRow}
        spread="bands"
        ticks={false}
      >
        <PlotLines wipe={changeWipe}>{connectors.slice(0, -1)}</PlotLines>
        <PlotLines wipe={closingWipe}>{connectors.at(-1)}</PlotLines>
        <ol className={styles.steps} ref={plot}>
          {Array.from(steps.entries(), ([index, { bottom, height, rising }]) => {
            const label = data[index]?.label;
            const value = Math.abs(data[index]?.value ?? 0);
            const click = at + (index === 0 ? 0 : index === last ? 2 : 1);
            const falling = rising === false;
            const valueBelow = falling && bottom >= valueClearance;
            return (
              <li
                key={`${index}-${label}`}
                className={styles.step}
                style={{ left: `${left(index)}%`, width: `min(${width}%, 5em)` }}
                aria-hidden={clicks < click ? true : undefined}
                aria-current={clicks >= at + 2 && index === driver + 1 ? "true" : undefined}
              >
                <span
                  className={styles.column}
                  style={falling ? { top: `${100 - bottom - height}%` } : { bottom: `${bottom}%` }}
                >
                  <span
                    className={styles.mark}
                    role="img"
                    aria-label={`${label}, ${format(index, value)}`}
                    style={{
                      backgroundColor:
                        rising === undefined ? undefined : falling ? tokens.fall : gain,
                    }}
                  />
                  <span
                    className={styles.value}
                    style={valueBelow ? { top: "100%" } : { bottom: "100%" }}
                    aria-hidden="true"
                  >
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
