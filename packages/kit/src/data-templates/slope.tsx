/** A slope chart that compares the same categories at two points and focuses one change. */
import { duration, ease, type gsap } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { createRef, type ReactNode, useRef, useState } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import { PlotLines } from "./plot-lines";
import styles from "./slope.module.css";
import { slopeLayout } from "./slope-layout";
import { addStepBack } from "./step-back";
import { invalid, requireAmount, requireCount, requireIndex, requireText } from "./validate";

function validate({ template, from, to, rows, focus = 0 }: DataProps<"slope">) {
  requireText(template, "from", from, 12);
  requireText(template, "to", to, 12);
  requireCount(template, "rows", rows, 2, 7);
  for (const [index, row] of rows.entries()) {
    const path = `rows[${index}]`;
    if (!row) invalid(template, path, "be a row with a label and both values", row);
    requireText(template, `${path}.label`, row.label, 14);
    requireAmount(template, `${path}.from`, row.from);
    requireAmount(template, `${path}.to`, row.to);
  }
  requireIndex(template, "focus", focus, rows.length);
}

/**
 * Reveals both endpoints and their lines, then accents one row and shows its signed change.
 * @throws {Error} When a prop is outside the limits of the template.
 */
export function Slope(props: DataProps<"slope">): ReactNode {
  validate(props);
  const { rows, from, to, source, title, at = 0, focus = 0, accent, prefix, suffix } = props;
  const { data } = theme();
  const accentInk = ink(accent ?? data.accent, 3);
  const frame = useChartFrame();
  const fromHeading = useRef<HTMLDivElement>(null);
  const toHeading = useRef<HTMLDivElement>(null);
  const change = useRef<HTMLSpanElement>(null);
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const [items] = useState(() =>
    slopeLayout(rows).map((position, index) => ({
      ...position,
      index,
      left: createRef<HTMLDivElement>(),
      right: createRef<HTMLDivElement>(),
      plot: createRef<HTMLDivElement>(),
      wipe: createRef<HTMLDivElement>(),
    })),
  );
  const format = (value: number, signed = false) =>
    formatValue(value, numberFormat(value, locale), { prefix, suffix, signed });

  function build(tl: gsap.core.Timeline) {
    addFrameEntrance(tl, frame);
    const open = {
      visibility: "visible",
      clipPath: "inset(-20% 0% -20% 0%)",
      duration: duration.slow,
      ease: ease.heavy,
    };
    tl.fromTo(
      [fromHeading.current, toHeading.current, ...items.map(({ left }) => left.current)],
      { visibility: "hidden", clipPath: "inset(120% 0% -20% 0%)" },
      { ...open },
      0,
    );
    // One advancing edge keeps every line at the same point in time.
    tl.fromTo(
      items.map(({ wipe }) => wipe.current),
      { "--line-wipe": 0 },
      { "--line-wipe": 1, duration: duration.long, ease: ease.heavy },
      0,
    );
    tl.fromTo(
      items.map(({ right }) => right.current),
      { visibility: "hidden", clipPath: "inset(120% 0% -20% 0%)" },
      { ...open, duration: duration.base },
      duration.slow,
    );
  }

  function emphasize(tl: gsap.core.Timeline) {
    const focused = items[focus];
    if (!focused) return;
    const start = tl.duration();
    const timing = { duration: duration.slow, ease: ease.heavy };
    const color = { color: accentInk, ...timing, immediateRender: false };
    const others = items.filter((item) => item !== focused);
    // GSAP writes the start values into each tween's destination options.
    tl.fromTo(focused.plot.current, { color: data.mark }, { ...color }, start);
    tl.fromTo(
      focused.left.current?.firstElementChild ?? null,
      { color: data.label },
      { ...color },
      start,
    );
    tl.fromTo(
      [focused.left.current?.lastElementChild, focused.right.current?.firstElementChild],
      { color: data.value },
      { ...color },
      start,
    );
    addStepBack(
      tl,
      {
        marks: others.map(({ plot }) => plot.current),
        texts: others.flatMap(({ left, right }) => [left.current, right.current]),
      },
      start,
      timing,
    );
    tl.fromTo(
      change.current,
      { visibility: "hidden", clipPath: "inset(120% 0% -20% 0%)" },
      { visibility: "visible", clipPath: "inset(-20% 0% -20% 0%)", ...timing },
      start,
    );
  }

  useTemplateMotion(at, build, [emphasize]);

  return (
    <ChartFrame
      template="slope"
      frame={frame}
      title={title}
      label={`Slope chart, ${rows.length} categories`}
      source={source}
      hidden={clicks < at}
    >
      <div className={styles.chart}>
        <div className={styles.fromHeading} ref={fromHeading}>
          {from}
        </div>
        <div className={styles.toHeading} ref={toHeading}>
          {to}
        </div>
        {items.map((item) => {
          const { index, fromTop, toTop, fromLabelTop, toLabelTop } = item;
          const row = rows[index];
          if (!row) return null;
          const first = format(row.from);
          const last = format(row.to);
          const isFocus = index === focus;
          const delta = isFocus ? format(row.to - row.from, true) : undefined;
          const current = isFocus && clicks > at;
          return (
            <div key={`${index}-${row.label}`} className={styles.row}>
              <div
                className={styles.from}
                ref={item.left}
                style={{ top: `${fromLabelTop}%` }}
                aria-hidden="true"
              >
                <span className={styles.label}>{row.label}</span>
                <span className={styles.value}>{first}</span>
              </div>
              <div
                className={styles.plot}
                ref={item.plot}
                role="img"
                aria-label={`${row.label}: ${first} to ${last}`}
                aria-current={current ? "true" : undefined}
                aria-description={current ? `Change ${delta}` : undefined}
                // The focus stays distinguishable even when two slopes share the same stroke.
                style={{ color: data.mark, opacity: 1, zIndex: isFocus ? 1 : undefined }}
              >
                <PlotLines wipe={item.wipe}>
                  <line className={styles.line} x1={0} y1={fromTop} x2={100} y2={toTop} />
                </PlotLines>
              </div>
              <div
                className={styles.to}
                ref={item.right}
                style={{ top: `${toLabelTop}%` }}
                aria-hidden="true"
              >
                <span className={styles.value}>{last}</span>
                {delta !== undefined && (
                  <span className={styles.value} ref={change} style={{ color: accentInk }}>
                    {delta}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </ChartFrame>
  );
}
