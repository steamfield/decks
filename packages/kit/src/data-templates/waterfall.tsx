/** A waterfall that builds its opening balance, signed changes and closing balance in three beats. */
import { duration, ease, type gsap, stagger, useTween } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import { PlotLines } from "./plot-lines";
import { addStepBack } from "./step-back";
import { invalid, requireCount, requireText } from "./validate";
import { bandLabelLimit, categoryLeft, ValuePlot } from "./value-plot";
import styles from "./waterfall.module.css";
import { waterfallLayout } from "./waterfall-layout";

function validate({ start, changes, end }: DataProps<"waterfall">) {
  const name = "waterfall";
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
  const plot = useRef<HTMLOListElement>(null);
  const labelRow = useRef<HTMLDivElement>(null);
  const lines = useRef<HTMLDivElement>(null);
  const progress = useTween(Object.fromEntries(data.map((_, index) => [index, 0])));
  const links = useTween(Object.fromEntries(steps.slice(1).map((_, index) => [index, 0])));
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const formats = useMemo(
    () => data.map(({ value }) => numberFormat(value, locale)),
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
    Array.from(plot.current?.getElementsByClassName(className ?? "") ?? []);
  const format = (index: number, value: number) => {
    const formatter = formats[index];
    const signed = index > 0 && index < last;
    return formatter ? formatValue(value, formatter, { prefix, suffix, signed }) : "";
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

  function addColumn(tl: gsap.core.Timeline, index: number, time: number) {
    if (index > 0) {
      tl.fromTo(
        links,
        { [index - 1]: 0 },
        { [index - 1]: 1, duration: duration.base, ease: ease.heavy },
        time,
      );
    }
    tl.fromTo(
      progress,
      { [index]: 0 },
      { [index]: 1, duration: duration.long, ease: ease.heavy },
      time,
    );
  }

  useTemplateMotion(
    at,
    (tl) => {
      addFrameEntrance(tl, frame);
      addColumn(tl, 0, 0);
    },
    [
      (tl) => {
        const time = tl.duration();
        const lastChange = changes.length - 1;
        const spread = Math.min(duration.base + duration.quick, stagger * 3 * lastChange);
        changes.forEach((_, index) => {
          const rank = index / Math.max(1, lastChange);
          addColumn(tl, index + 1, time + spread * rank * (2 - rank));
        });
      },
      (tl) => {
        const time = tl.duration();
        addColumn(tl, last, time);
        if (changes.length > 1) {
          // Keep the sign colours while bringing the driver forward at full contrast.
          const timing = { duration: duration.slow, ease: ease.heavy };
          const others = (items: Element[]) => items.slice(1, last).filter((_, i) => i !== driver);
          const labels = Array.from(labelRow.current?.children ?? []);
          addStepBack(
            tl,
            {
              marks: others(parts(styles.mark)),
              texts: [...others(parts(styles.value)), ...others(labels)],
            },
            time,
            timing,
          );
        }
      },
    ],
  );

  // A change starts at the live balance, even when Next hurries the opening column.
  let balance = 0;
  const columns = steps.map(({ height, rising }, index) => {
    const grown = height * (progress[index] ?? 0);
    const origin = rising === undefined ? 0 : balance;
    balance = origin + (rising === false ? -grown : grown);
    return { origin, grown, level: balance };
  });
  const connectors = Array.from(columns.slice(0, -1).entries(), ([index, { level }]) => {
    const x = left(index) + connectorWidth / 2;
    const gap = left(index + 1) - connectorWidth / 2 - x;
    return (
      <line
        key={index}
        className={styles.connector}
        x1={x}
        x2={x + gap * (links[index] ?? 0)}
        y1={100 - level}
        y2={100 - level}
        style={{ visibility: links[index] ? undefined : "hidden" }}
      />
    );
  });

  return (
    <ChartFrame
      template="waterfall"
      frame={frame}
      source={source}
      title={title}
      label={`Waterfall chart, ${changes.length} ${changes.length === 1 ? "change" : "changes"}, ${start.label} to ${end}`}
      hidden={clicks < at}
    >
      <ValuePlot
        axis={axis}
        labels={data.map(({ label }) => label)}
        labelRow={labelRow}
        spread="bands"
        ticks={false}
      >
        <div className={styles.connectors}>
          <PlotLines wipe={lines}>{connectors}</PlotLines>
        </div>
        <ol className={styles.steps} ref={plot}>
          {Array.from(steps.entries(), ([index, { bottom, rising }]) => {
            const label = data[index]?.label;
            const value = data[index]?.value ?? 0;
            const click = at + (index === 0 ? 0 : index === last ? 2 : 1);
            const falling = rising === false;
            const { origin = 0, grown = 0 } = columns[index] ?? {};
            const valueBelow = falling && bottom >= valueClearance;
            return (
              <li
                key={`${index}-${label}`}
                className={styles.step}
                style={{ left: `${left(index)}%`, width: `min(${width}%, 5em)` }}
                aria-hidden={clicks < click ? true : undefined}
              >
                <span
                  className={styles.column}
                  style={{
                    height: `${grown}%`,
                    ...(falling ? { top: `${100 - origin}%` } : { bottom: `${origin}%` }),
                  }}
                >
                  <span
                    className={styles.mark}
                    role="img"
                    aria-label={`${label}: ${format(index, value)}`}
                    aria-current={clicks >= at + 2 && index === driver + 1 ? "true" : undefined}
                    style={{
                      backgroundColor:
                        rising === undefined ? undefined : falling ? tokens.fall : gain,
                    }}
                  />
                  <span
                    className={styles.value}
                    style={{
                      ...(valueBelow ? { top: "100%" } : { bottom: "100%" }),
                      // Not opacity: the step-back tween owns that.
                      visibility: progress[index] ? undefined : "hidden",
                    }}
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
