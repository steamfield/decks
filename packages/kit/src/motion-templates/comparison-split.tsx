import { duration, ease, type gsap } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { useRef } from "react";
import { defaultAccent, ink } from "../theme/theme";
import { arrive } from "./arrive";
import styles from "./comparison-split.module.css";
import type { TemplateProps } from "./motion-template-props";
import { slidePlane } from "./slide-plane";
import { useTemplateMotion } from "./use-template-motion";

export function ComparisonSplit({
  left,
  right,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"comparison-split">) {
  if (!Number.isSafeInteger(at) || at < 0)
    throw new Error(`comparison-split: at must be a non-negative whole number, got ${at}`);
  for (const [name, side] of [
    ["left", left],
    ["right", right],
  ] as const) {
    if (!side.title.trim())
      throw new Error(
        `comparison-split: ${name}.title must contain text, got ${JSON.stringify(side.title)}`,
      );
    if (side.points.length === 0 || side.points.length > 4)
      throw new Error(
        `comparison-split: ${name}.points must contain 1 to 4 entries, got ${side.points.length}`,
      );
    for (const [index, point] of side.points.entries())
      if (!point.trim())
        throw new Error(
          `comparison-split: ${name}.points[${index}] must contain text, got ${JSON.stringify(point)}`,
        );
  }

  const { clicks } = useSlide();
  const split = useRef<HTMLDivElement>(null);
  const before = useRef<HTMLDivElement>(null);
  const after = useRef<HTMLDivElement>(null);
  const divider = useRef<HTMLDivElement>(null);
  const panel = (side: typeof left) => (
    <>
      <h2 data-deck-part="title">{side.title}</h2>
      <ul data-deck-part="items">
        {Array.from(side.points.entries(), ([i, point]) => (
          <li data-deck-part="item" key={`point-${i + 1}`}>
            {point}
          </li>
        ))}
      </ul>
    </>
  );
  const layout = (
    <div ref={split} className={styles.split} style={{ "--accent": ink(accent, 3) }}>
      <div data-deck-part="side" data-deck-current={clicks === at ? "" : undefined} ref={before}>
        {panel(left)}
      </div>
      <div data-deck-part="rule" className={styles.divider} aria-hidden="true" ref={divider} />
      <div data-deck-part="side" data-deck-current={clicks > at ? "" : undefined} ref={after}>
        {panel(right)}
      </div>
    </div>
  );

  const frame = 1 / 60;
  const land = (tl: gsap.core.Timeline, side: HTMLDivElement, start: number) => {
    const parts = side.querySelectorAll("h2, li");
    parts.forEach((part, index) => {
      const time = start + duration.base * Math.sqrt(index / (parts.length - 1));
      tl.fromTo(part, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, time);
      tl.fromTo(
        part,
        { clipPath: "inset(-20% -2em 120% -2em)", yPercent: 45 },
        {
          clipPath: "inset(-20% -2em -20% -2em)",
          yPercent: 0,
          duration: duration.slow,
          ease: ease.heavy,
        },
        time,
      );
    });
  };
  useTemplateMotion(
    at,
    (tl) => {
      if (before.current) land(tl, before.current, 0);
    },
    [
      (tl) => {
        if (!after.current) return;
        const start = tl.duration();
        slidePlane(tl, split.current, start);
        arrive(tl, split.current, start);
        tl.fromTo(
          divider.current,
          { scaleY: 0 },
          { scaleY: 1, duration: duration.slow, ease: ease.land },
          start,
        );
        tl.fromTo(
          before.current,
          { x: "0.75em", opacity: 1 },
          { x: 0, opacity: 0.65, duration: duration.long, ease: ease.heavy },
          start,
        );
        tl.fromTo(
          after.current,
          { x: "-0.75em" },
          { x: 0, duration: duration.long, ease: ease.heavy },
          start,
        );
        land(tl, after.current, start + duration.quick);
      },
    ],
  );
  return layout;
}
