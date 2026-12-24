/** A two-by-two chart that sets the context before placing its focus item. */
import { duration, ease, type gsap } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type CSSProperties, type ReactNode, useRef } from "react";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, theme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import type { DataProps } from "./data-template-props";
import { PlotLines } from "./plot-lines";
import styles from "./quadrant.module.css";
import { addStepBack } from "./step-back";
import { invalid, requireCount, requireIndex, requireText } from "./validate";

function validate({ template, x, y, items, focus = 0, quadrants }: DataProps<"quadrant">): void {
  for (const [axis, ends] of Object.entries({ x, y })) {
    if (!ends || typeof ends !== "object" || Array.isArray(ends))
      invalid(template, axis, "be { low, high }", ends);
    requireText(template, `${axis}.low`, ends.low, 14);
    requireText(template, `${axis}.high`, ends.high, 14);
  }
  requireCount(template, "items", items, 2, 8);
  for (const [index, item] of items.entries()) {
    const entry = `items[${index}]`;
    if (!item || typeof item !== "object" || Array.isArray(item))
      invalid(template, entry, "be an item with a label, x and y", item);
    requireText(template, `${entry}.label`, item.label, 14);
    for (const [axis, value] of Object.entries({ x: item.x, y: item.y })) {
      if (typeof value !== "number" || !(value >= 0 && value <= 1))
        invalid(template, `${entry}.${axis}`, "be a number from 0 to 1", value);
    }
  }
  requireIndex(template, "focus", focus, items.length);
  if (quadrants !== undefined) {
    if (!Array.isArray(quadrants) || quadrants.length !== 4)
      invalid(
        template,
        "quadrants",
        "be four names: top left, top right, bottom left, bottom right",
        quadrants,
      );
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

  function throwPoint(
    tl: gsap.core.Timeline,
    item: Element,
    start: number,
    size: number,
    flight: number,
  ) {
    tl.fromTo(item, { "--flight": 1 }, { "--flight": 0, duration: flight, ease: ease.draw }, start);
    // The point is at its full size early, so the eye can follow it out of the crossing.
    tl.fromTo(
      item.firstElementChild,
      { scale: 0 },
      { scale: size, duration: duration.base, ease: ease.land },
      start,
    );
    tl.fromTo(
      item.lastElementChild,
      { visibility: "hidden", clipPath: "inset(120% 0 -20%)" },
      {
        visibility: "visible",
        clipPath: "inset(-20% 0 -20%)",
        duration: duration.base,
        ease: ease.draw,
      },
      // A long flight ends in a settle too small to see, which the name overlaps.
      start + Math.min(flight, duration.base + duration.quick),
    );
  }

  function build(tl: gsap.core.Timeline) {
    const start = addFrameEntrance(tl, frame);
    tl.fromTo(
      wipe.current,
      { clipPath: "inset(50%)" },
      { clipPath: "inset(-1%)", duration: duration.slow, ease: ease.land },
      0,
    );
    const labels = [
      ...Array.from(axisEnds.current?.children ?? []),
      ...Array.from(corners.current?.children ?? []),
    ];
    tl.fromTo(
      labels,
      { clipPath: "inset(120% 0 -20%)" },
      { clipPath: "inset(-20% 0 -20%)", duration: duration.base, ease: ease.draw },
      start,
    );
    const others = comparisons();
    for (const [i, item] of others.entries())
      throwPoint(tl, item, start + duration.base * Math.sqrt(i / others.length), 1, duration.base);
  }

  function land(tl: gsap.core.Timeline) {
    const start = tl.duration();
    const timing = { duration: duration.slow, ease: ease.land };
    const item = marks.current?.children[focus];
    const others = comparisons();
    if (item) throwPoint(tl, item, start, 1.3, duration.slow);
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
      template="quadrant"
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
            <div className={styles.corners} ref={corners} aria-hidden="true">
              {Array.from(quadrants.entries(), ([index, name]) => (
                <span key={index}>{name}</span>
              ))}
            </div>
          )}
          <ul className={styles.items} ref={marks} role="presentation">
            {Array.from(items.entries(), ([index, item]) => {
              const focused = index === focus;
              const leftHalf = item.x < 0.5;
              const lowerHalf = item.y < 0.5;
              const left = leftHalf ? 0 : 0.5;
              const right = left + 0.5;
              const top = lowerHalf ? 0.5 : 0;
              const down = (1 - item.y - top) * 2;
              const labelBefore = item.x - left > right - item.x;
              const corner = quadrants?.[(lowerHalf ? 2 : 0) + (leftHalf ? 0 : 1)];
              const xEnd = leftHalf ? x.low : x.high;
              const yEnd = lowerHalf ? y.low : y.high;
              const accessibleName = `${item.label}: ${xEnd}, ${yEnd}${corner ? ` (${corner})` : ""}`;
              const position: CSSProperties & {
                "--point-y": number;
                "--dx": string;
                "--dy": string;
              } = {
                "--point-y": down,
                "--dx": `${(0.5 - item.x) * 100}cqw`,
                "--dy": `${(item.y - 0.5) * 100}cqh`,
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
                    aria-label={accessibleName}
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
