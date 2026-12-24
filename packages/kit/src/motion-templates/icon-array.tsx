import { duration, ease } from "@react-decks/motion";
import { useRef } from "react";
import { defaultAccent, ink, theme } from "../theme/theme";
import styles from "./icon-array.module.css";
import type { TemplateProps } from "./motion-template-props";
import { useTemplateMotion } from "./use-template-motion";

const person =
  "M12 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM9 9h6c2 0 3.2 1.2 3.5 3l1 6h-2.6l-1-5v14h-3.1L12 20l-.8 7H8.1V13l-1 5H4.5l1-6C5.8 10.2 7 9 9 9Z";

export function IconArray({
  filled,
  total,
  label,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"icon-array">) {
  if (!Number.isSafeInteger(at) || at < 0) throw new Error(`icon-array: invalid at ${at}`);
  if (!Number.isInteger(total) || total < 1 || total > 100)
    throw new Error(`icon-array: invalid total ${total}`);
  if (!Number.isInteger(filled) || filled < 0 || filled > total)
    throw new Error(`icon-array: invalid filled ${filled}`);
  if (!label.trim()) throw new Error(`icon-array: invalid label ${JSON.stringify(label)}`);

  const grid = useRef<SVGSVGElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const columns = Math.ceil(Math.sqrt(total));
  const muted = theme().text.dim;
  const highlight = ink(accent, 3);
  const layout = (
    <div className={styles.array}>
      <svg
        data-deck-part="media"
        ref={grid}
        role="img"
        aria-label={`${filled} of ${total} highlighted`}
        viewBox={`0 0 ${columns * 24} ${Math.ceil(total / columns) * 30}`}
      >
        {Array.from({ length: total }, (_, index) => {
          const x = (index % columns) * 24;
          const y = Math.floor(index / columns) * 30;
          return (
            <path key={`${x},${y}`} transform={`translate(${x} ${y})`} d={person} fill={muted} />
          );
        })}
      </svg>
      <h2 data-deck-part="title" ref={heading}>
        {label}
      </h2>
    </div>
  );
  useTemplateMotion(at, (tl) => {
    if (!grid.current) return;

    const frame = 1 / 60;
    const people = Array.from(grid.current.children);
    tl.fromTo(grid.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, 0);
    tl.fromTo(
      people,
      { scale: 0, transformOrigin: "50% 100%" },
      {
        scale: 1,
        duration: duration.slow,
        ease: ease.land,
        stagger: { amount: duration.base, ease: ease.heavy },
      },
      0,
    );
    if (filled) {
      const wave = people.slice(0, filled);
      const sweep = { amount: duration.slow, ease: ease.heavy };
      tl.fromTo(
        wave,
        { attr: { fill: muted } },
        { attr: { fill: highlight }, duration: duration.base, ease: ease.draw, stagger: sweep },
        duration.base,
      );
      tl.fromTo(
        wave,
        { yPercent: 0 },
        {
          yPercent: -8,
          duration: duration.quick,
          ease: ease.draw,
          stagger: { ...sweep, repeat: 1, yoyo: true },
        },
        duration.base,
      );
    }
    const caption = filled ? duration.slow : duration.base;
    tl.fromTo(heading.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, caption);
    tl.fromTo(
      heading.current,
      { xPercent: 6, clipPath: "inset(-20% 100% -20% -10%)" },
      {
        xPercent: 0,
        clipPath: "inset(-20% -10% -20% -10%)",
        duration: duration.slow,
        ease: ease.land,
      },
      caption,
    );
  });
  return layout;
}
