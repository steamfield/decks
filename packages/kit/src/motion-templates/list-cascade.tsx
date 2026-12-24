import { duration, ease, type gsap } from "@react-decks/motion";
import { useRef } from "react";
import { defaultAccent, ink, theme } from "../theme/theme";
import { arrive } from "./arrive";
import styles from "./list-cascade.module.css";
import type { TemplateProps } from "./motion-template-props";
import { slidePlane } from "./slide-plane";
import { useTemplateMotion } from "./use-template-motion";

export function ListCascade({
  items,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"list-cascade">) {
  if (!Number.isSafeInteger(at) || at < 0) throw new Error(`list-cascade: invalid at ${at}`);
  if (!items.length || items.length > 6)
    throw new Error(`list-cascade: invalid items ${JSON.stringify(items)}`);
  items.forEach((item, index) => {
    if (!item.trim())
      throw new Error(`list-cascade: invalid items[${index}] ${JSON.stringify(item)}`);
  });
  const list = useRef<HTMLOListElement>(null);
  const layout = (
    <ol
      data-deck-part="items"
      ref={list}
      className={`od-body ${styles.list}`}
      style={{ "--accent": ink(accent, 3) }}
    >
      {Array.from(items.entries(), ([index, item]) => (
        <li data-deck-part="item" key={at + index}>
          <span
            data-deck-part="marker"
            className={styles.marker}
            aria-hidden="true"
            style={{ backgroundColor: ink(accent, 3) }}
          />
          <span>{item}</span>
        </li>
      ))}
    </ol>
  );
  function reveal(index: number) {
    return (tl: gsap.core.Timeline) => {
      const row = list.current?.children.item(index);
      if (!row) return;
      const start = tl.duration();

      const frame = 1 / 60;
      tl.fromTo(row, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, start);
      slidePlane(tl, row, start);
      arrive(tl, row, start);
      tl.fromTo(
        row.firstElementChild,
        { scaleX: 0 },
        { scaleX: 1, duration: duration.slow, ease: ease.land },
        start,
      );
      tl.fromTo(
        row.lastElementChild,
        { yPercent: 55, clipPath: "inset(-20% -10% 120% -10%)" },
        {
          yPercent: 0,
          clipPath: "inset(-20% -10% -20% -10%)",
          duration: duration.slow,
          ease: ease.heavy,
        },
        // A plane has to cross most of the slide before there is ground under the words.
        start + (theme().look === "planes" ? duration.base : duration.quick),
      );
      const previous = row.previousElementSibling;
      if (previous) {
        // The entrance owns the children’s transforms even if the next click comes early.
        tl.fromTo(
          previous,
          { x: 0 },
          { x: "-0.45em", duration: duration.slow, ease: ease.heavy, immediateRender: false },
          start,
        );
        tl.fromTo(
          previous.children,
          { opacity: 1 },
          { opacity: 0.64, duration: duration.slow, ease: ease.heavy, immediateRender: false },
          start,
        );
      }
    };
  }
  useTemplateMotion(
    at,
    reveal(0),
    items.slice(1).map((_, index) => reveal(index + 1)),
  );
  return layout;
}
