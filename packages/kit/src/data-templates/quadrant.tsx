/** A two-by-two chart that sets the context before placing its focus item. */
import { duration, ease, type gsap, stagger } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type CSSProperties, type ReactNode, useRef } from "react";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { addLineWipe, PlotLines } from "./plot-lines";
import styles from "./quadrant.module.css";
import { addStepBack } from "./step-back";
import { invalid, requireAmount, requireCount, requireIndex, requireText } from "./validate";

function validate({ template, x, y, items, focus = 0, quadrants }: DataProps<"quadrant">): void {
  requireText(template, "x.low", x?.low, 14);
  requireText(template, "x.high", x?.high, 14);
  requireText(template, "y.low", y?.low, 14);
  requireText(template, "y.high", y?.high, 14);
  requireCount(template, "items", items, 2, 8);
  for (const [index, item] of items.entries()) {
    const entry = `items[${index}]`;
    requireText(template, `${entry}.label`, item?.label, 14);
    for (const [axis, value] of Object.entries({ x: item.x, y: item.y })) {
      const prop = `${entry}.${axis}`;
      requireAmount(template, prop, value);
      if (value > 1) invalid(template, prop, "be at most 1", value);
    }
  }
  requireIndex(template, "focus", focus, items.length);
  if (quadrants !== undefined) {
    requireCount(template, "quadrants", quadrants, 4, 4);
    for (const [index, name] of quadrants.entries())
      requireText(template, `quadrants[${index}]`, name, 16);
  }
}

/**
 * Draws the axes and comparison items, then lands the accent item on the next click.
 *
 * @throws {Error} When an axis label, item, focus index or quadrant name violates its limits.
 */
export function Quadrant(props: DataProps<"quadrant">): ReactNode {
  validate(props);
  const { x, y, items, focus = 0, quadrants, at = 0, accent, title, source } = props;
  const data = theme().data;
  const focusColor = ink(accent ?? data.accent, 3);
  const frame = useChartFrame();
  const wipe = useRef<HTMLDivElement>(null);
  const axisEnds = useRef<HTMLDivElement>(null);
  const corners = useRef<HTMLDivElement>(null);
  const marks = useRef<HTMLUListElement>(null);
  const { clicks } = useSlide();
  const emphasized = clicks > at;

  function comparisons() {
    return Array.from(marks.current?.children ?? []).filter((_, index) => index !== focus);
  }

  function build(tl: gsap.core.Timeline) {
    const start = addFrameEntrance(tl, frame);
    const axesDrawn = addLineWipe(tl, wipe, start);
    const appear = { opacity: 1, duration: duration.quick, ease: ease.snap };
    tl.fromTo(Array.from(axisEnds.current?.children ?? []), { opacity: 0 }, appear, start);
    if (corners.current) tl.fromTo(corners.current, { opacity: 0 }, appear, axesDrawn);
    // The axes and names orient the audience before the comparison items arrive.
    const others = comparisons();
    const amount = Math.min(duration.base, stagger * (others.length - 1));
    tl.fromTo(others, { opacity: 0 }, { ...appear, stagger: { amount } }, tl.duration());
  }

  function land(tl: gsap.core.Timeline) {
    const start = tl.duration();
    const timing = { duration: duration.base, ease: ease.snap };
    const item = marks.current?.children[focus];
    const others = comparisons();
    // Dim the competition as the focus arrives, leaving its neighbours' text readable.
    tl.fromTo(
      item?.firstElementChild ?? null,
      { scale: 0.65, opacity: 0 },
      { scale: 1.3, opacity: 1, ...timing },
      start,
    );
    tl.fromTo(item?.lastElementChild ?? null, { opacity: 0 }, { opacity: 1, ...timing }, start);
    addStepBack(
      tl,
      {
        marks: others.map((other) => other.firstElementChild),
        texts: others.map((other) => other.lastElementChild),
      },
      start,
      timing,
    );
  }

  useTemplateMotion(at, build, [land]);

  return (
    <ChartFrame
      frame={frame}
      title={title}
      label={`Quadrant chart, ${items.length} items`}
      source={source}
      hidden={clicks < at}
    >
      <div className={styles.chart}>
        <div className={styles.axisEnds} ref={axisEnds} aria-hidden="true">
          <span className={styles.yHigh}>{y.high}</span>
          <span className={styles.xLow}>{x.low}</span>
          <span className={styles.xHigh}>{x.high}</span>
          <span className={styles.yLow}>{y.low}</span>
        </div>
        <div className={styles.plot}>
          <PlotLines wipe={wipe}>
            <path className={styles.crosshair} d="M0 50H100 M50 0V100" />
          </PlotLines>
          {quadrants && (
            <div className={styles.corners} ref={corners}>
              {Array.from(quadrants.entries(), ([index, name]) => (
                <span key={index}>{name}</span>
              ))}
            </div>
          )}
          <ul className={styles.items} ref={marks} role="presentation">
            {Array.from(items.entries(), ([index, item]) => {
              const focused = index === focus;
              const left = item.x < 0.5 ? 0 : 0.5;
              const right = left + 0.5;
              const top = item.y < 0.5 ? 0.5 : 0;
              const down = (1 - item.y - top) * 2;
              const labelBefore = item.x - left > right - item.x;
              const position: CSSProperties & { "--point-y": number } = {
                "--point-y": down,
                left: `${(labelBefore ? left : item.x) * 100}%`,
                right: `${(1 - (labelBefore ? item.x : right)) * 100}%`,
                top: `${top * 100}%`,
                bottom: `${(0.5 - top) * 100}%`,
                zIndex: focused ? 1 : undefined,
              };
              return (
                <li
                  key={index}
                  className={`${styles.item}${labelBefore ? ` ${styles.labelBefore}` : ""}`}
                  style={position}
                  aria-hidden={focused && !emphasized ? true : undefined}
                >
                  <span
                    className={styles.dot}
                    role="img"
                    aria-label={`${item.label}: ${item.x < 0.5 ? x.low : x.high}, ${item.y < 0.5 ? y.low : y.high}`}
                    aria-current={focused && emphasized ? "true" : undefined}
                    style={{ backgroundColor: focused ? focusColor : undefined }}
                  />
                  <span
                    className={styles.label}
                    aria-hidden="true"
                    style={
                      focused ? { color: focusColor, fontWeight: data["title-weight"] } : undefined
                    }
                  >
                    {item.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </ChartFrame>
  );
}
