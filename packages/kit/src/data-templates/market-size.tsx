/** A market sizing chart that reveals nested circles from largest to smallest. */
import { duration, ease, type gsap, useTween } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { createRef, type ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react";
import { numberFormat, useNumberLocale } from "../motion-templates/format-number";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { formatValue } from "./format-value";
import styles from "./market-size.module.css";
import { CIRCLE_LEFT, LABEL_LEFT, marketSizeLayout, marketSizeShift } from "./market-size-layout";
import { PlotLines } from "./plot-lines";
import { addStepBack } from "./step-back";
import { invalid, requireCount, requireText } from "./validate";

function validate({ template, markets }: DataProps<"market-size">) {
  requireCount(template, "markets", markets, 2, 3);
  let previous = Infinity;
  for (const [index, market] of markets.entries()) {
    const prop = `markets[${index}]`;
    requireText(template, `${prop}.label`, market?.label, 20);
    const { label, value } = market;
    if (!Number.isFinite(value) || value <= 0)
      invalid(template, `${prop}.value`, "be a finite number above 0", value);
    if (value >= previous)
      invalid(
        template,
        `${prop}.value for ${JSON.stringify(label)}`,
        "be smaller than the previous market",
        value,
      );
    previous = value;
  }
}

/**
 * Reveals one area-scaled market per click, accenting the last circle as it grows.
 *
 * @throws {Error} When a market violates the template limits or is out of order.
 */
export function MarketSize(props: DataProps<"market-size">): ReactNode {
  validate(props);
  const { data } = theme();
  const { at = 0, accent = data.accent, title, source, markets, prefix, suffix } = props;
  const [placement, setPlacement] = useState<{ shift: number; labelHeights: number[] }>({
    shift: 0,
    labelHeights: [],
  });
  const layout = marketSizeLayout(
    markets.map(({ value }) => value),
    placement.labelHeights,
  );
  const frame = useChartFrame();
  const list = useRef<HTMLOListElement>(null);
  const [parts] = useState(() =>
    markets.map(() => ({
      wipe: createRef<HTMLDivElement>(),
      text: createRef<HTMLDivElement>(),
      name: createRef<HTMLSpanElement>(),
    })),
  );
  const progress = useTween(Object.fromEntries(markets.map((_, index) => [index, 0])));
  const { clicks } = useSlide();
  const locale = useNumberLocale();
  const formats = useMemo(
    () => markets.map(({ value }) => numberFormat(value, locale)),
    [markets, locale],
  );
  const accentInk = ink(accent, 3);
  const last = markets.length - 1;
  useLayoutEffect(() => {
    const field = list.current;
    if (!field) return;
    const boxes = parts.map(({ text }) => text.current);
    const measure = () => {
      const { width, height } = field.getBoundingClientRect();
      if (!width || !height) return;
      const labels = boxes.map((box) => box?.getBoundingClientRect());
      const labelWidth = Math.max(...labels.map((label) => label?.width ?? 0));
      // Reserve the widest final label across all beats so the circles never shift on click.
      const shift = marketSizeShift(width, height, labelWidth);
      const labelHeights = labels.map((label) => ((label?.height ?? 0) / height) * 100);
      setPlacement((current) =>
        current.shift === shift &&
        current.labelHeights.length === labelHeights.length &&
        current.labelHeights.every((labelHeight, index) => labelHeight === labelHeights[index])
          ? current
          : { shift, labelHeights },
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(field);
    for (const box of boxes) if (box) observer.observe(box);
    return () => observer.disconnect();
  }, [parts]);

  function grow(tl: gsap.core.Timeline, index: number, start: number) {
    const part = parts[index];
    if (!part) return;
    const timing = { duration: duration.long, ease: ease.heavy };
    tl.fromTo(progress, { [index]: 0 }, { [index]: 1, ...timing }, start);
    tl.fromTo(
      part.wipe.current,
      { clipPath: `inset(-1em ${100 - CIRCLE_LEFT}% -1em ${CIRCLE_LEFT}%)` },
      {
        clipPath: `inset(-1em ${100 - LABEL_LEFT}% -1em ${CIRCLE_LEFT - 1}%)`,
        duration: duration.slow,
        ease: ease.draw,
      },
      start + duration.quick,
    );
    tl.fromTo(
      part.name.current,
      { visibility: "hidden", clipPath: "inset(120% 0 -20%)" },
      {
        visibility: "visible",
        clipPath: "inset(-20% 0 -20%)",
        duration: duration.base,
        ease: ease.draw,
      },
      start + duration.base,
    );
    if (index === last) {
      // The outer fills are already muted. Keep their outlines and dim their text separately.
      addStepBack(
        tl,
        { marks: [], texts: parts.slice(0, last).map(({ text }) => text.current) },
        start,
        timing,
      );
    }
  }

  useTemplateMotion(
    at,
    (tl) => grow(tl, 0, addFrameEntrance(tl, frame)),
    parts
      .slice(1)
      .map((_, index) => (tl: gsap.core.Timeline) => grow(tl, index + 1, tl.duration())),
  );

  // A new disc starts at the centre of its parent and settles onto their shared base.
  // Use the live parent so a second press cannot put a child outside it.
  const circles: { diameter: number; bottom: number }[] = [];
  for (const [index, { height }] of layout.entries()) {
    const parent = circles[index - 1];
    const fraction = progress[index] ?? 0;
    const diameter = height * fraction;
    const bottom = parent ? parent.bottom + ((parent.diameter - diameter) * (1 - fraction)) / 2 : 0;
    circles.push({ diameter, bottom });
  }

  return (
    <ChartFrame
      template="market-size"
      frame={frame}
      title={title}
      source={source}
      label={`Market size chart, ${markets.length} nested markets`}
      hidden={clicks < at}
    >
      <div className={styles.plot}>
        <ol className={styles.markets} ref={list} style={{ translate: `${placement.shift}% 0` }}>
          {layout.map(({ labelTop }, index) => {
            const market = markets[index];
            const format = formats[index];
            const part = parts[index];
            if (!market || !format || !part) return null;
            const { label, value } = market;
            const circle = circles[index];
            if (!circle) return null;
            const grown = (progress[index] ?? 0) ** 2;
            const focused = index === last;
            const shown = clicks >= at + index;
            const display = (amount: number) => formatValue(amount, format, { prefix, suffix });
            const finalValue = display(value);
            return (
              <li key={value} className={styles.market} aria-hidden={!shown || undefined}>
                <span
                  className={focused ? styles.circle : `${styles.circle} ${styles.outline}`}
                  style={{
                    height: `${circle.diameter}%`,
                    bottom: `${circle.bottom}%`,
                    left: `${CIRCLE_LEFT}%`,
                  }}
                >
                  <span
                    className={styles.fill}
                    role="img"
                    aria-label={`${label}: ${finalValue}`}
                    aria-current={focused && shown && grown === 1 ? "true" : undefined}
                    style={{
                      backgroundColor: focused ? accentInk : data.mark,
                      opacity: focused ? 1 : Number(data["step-back"]),
                    }}
                  />
                </span>
                <PlotLines wipe={part.wipe}>
                  <line
                    className={styles.leader}
                    x1={CIRCLE_LEFT}
                    y1={100 - circle.bottom - circle.diameter}
                    x2={LABEL_LEFT - 1}
                    y2={labelTop}
                  />
                </PlotLines>
                <div
                  className={styles.text}
                  ref={part.text}
                  aria-hidden="true"
                  style={{
                    top: `${labelTop}%`,
                    left: `${LABEL_LEFT}%`,
                    visibility: grown === 0 ? "hidden" : undefined,
                  }}
                >
                  <span className={styles.name} ref={part.name}>
                    {label}
                  </span>
                  <span
                    className={styles.value}
                    data-value={finalValue}
                    style={{ color: focused ? accentInk : undefined }}
                  >
                    <span>{display(value * grown)}</span>
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </ChartFrame>
  );
}
