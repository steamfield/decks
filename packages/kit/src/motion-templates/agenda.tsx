import { duration, ease } from "@react-decks/motion";
import { useRef } from "react";
import { defaultAccent, ink } from "../theme/theme";
import styles from "./agenda.module.css";
import { arrive } from "./arrive";
import type { TemplateProps } from "./motion-template-props";
import { slidePlane } from "./slide-plane";
import { useTemplateMotion } from "./use-template-motion";

export function Agenda({
  items,
  current,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"agenda">) {
  if (!Number.isSafeInteger(at) || at < 0) throw new Error(`agenda: invalid at ${at}`);
  if (!items.length || items.length > 7)
    throw new Error(`agenda: invalid items ${JSON.stringify(items)}`);
  items.forEach((item, index) => {
    if (!item.trim()) throw new Error(`agenda: invalid items[${index}] ${JSON.stringify(item)}`);
  });
  if (!Number.isInteger(current) || current < 1 || current > items.length)
    throw new Error(`agenda: invalid current ${current}`);
  const list = useRef<HTMLOListElement>(null);
  const layout = (
    <ol data-deck-part="items" ref={list} className={`od-body ${styles.agenda}`}>
      {Array.from(items.entries(), ([index, item]) => {
        const section = index + 1;
        return (
          <li
            data-deck-part="item"
            key={section}
            aria-current={section === current ? "step" : undefined}
            style={{ color: section === current ? ink(accent, 3) : undefined }}
          >
            <span data-deck-part="marker" className={styles.marker} aria-hidden="true">
              {section < current ? "✓" : String(section).padStart(2, "0")}
            </span>
            {section < current && <span className={styles.done}>Completed: </span>}
            <span>{item}</span>
          </li>
        );
      })}
    </ol>
  );
  useTemplateMotion(at, (tl) => {
    if (!list.current) return;

    const rows = Array.from(list.current.children);
    const frame = 1 / 60;
    const spread = duration.base + duration.quick;
    const rowHeight = 100;
    rows.forEach((row, index) => {
      const selected = index === current - 1;
      const start = spread * Math.sqrt(index / Math.max(1, rows.length - 1));
      tl.fromTo(row, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, selected ? 0 : start);
      tl.fromTo(
        row.lastElementChild,
        { clipPath: "inset(-20% 100% -20% -10%)", x: "-0.45em" },
        { clipPath: "inset(-20% -10% -20% -10%)", x: 0, duration: duration.slow, ease: ease.heavy },
        start,
      );
      if (selected) {
        slidePlane(tl, row, start);
        arrive(tl, row, start);
        // Keep the moving number in its own lane until it meets the selected row.
        tl.fromTo(
          row.firstElementChild,
          { yPercent: -rowHeight * index, scale: 0 },
          { yPercent: 0, scale: 1, duration: duration.slow, ease: ease.heavy },
          0,
        );
        tl.fromTo(
          row.firstElementChild,
          { x: "-1.6em" },
          { x: 0, duration: duration.slow, ease: ease.land },
          index ? spread : 0,
        );
        tl.fromTo(row, { x: "-0.75em" }, { x: 0, duration: duration.slow, ease: ease.land }, start);
      } else {
        tl.fromTo(
          row.firstElementChild,
          { clipPath: "inset(-20% -20% 120% -20%)" },
          { clipPath: "inset(-20% -20% -20% -20%)", duration: duration.slow, ease: ease.land },
          start,
        );
      }
    });
  });
  return layout;
}
