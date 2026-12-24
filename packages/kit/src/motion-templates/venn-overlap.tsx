import { duration, ease } from "@react-decks/motion";
import { useRef } from "react";
import { defaultAccent, ink } from "../theme/theme";
import type { TemplateProps } from "./motion-template-props";
import { useTemplateMotion } from "./use-template-motion";
import styles from "./venn-overlap.module.css";

export function VennOverlap({
  sets,
  overlap,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"venn-overlap">) {
  if (!Number.isSafeInteger(at) || at < 0) throw new Error(`venn-overlap: invalid at ${at}`);
  if (sets.length !== 2 && sets.length !== 3)
    throw new Error(`venn-overlap: invalid sets ${JSON.stringify(sets)}`);
  sets.forEach((label, i) => {
    if (!label.trim()) throw new Error(`venn-overlap: invalid sets[${i}] ${JSON.stringify(label)}`);
  });
  if (!overlap.trim()) throw new Error(`venn-overlap: invalid overlap ${JSON.stringify(overlap)}`);

  const regions = useRef<HTMLDivElement>(null);
  const shared = useRef<HTMLHeadingElement>(null);
  const layout = (
    <div className={`od-body ${styles.diagram} ${sets.length === 3 ? styles.three : ""}`}>
      <div ref={regions} style={{ color: ink(accent, 3), "--accent": ink(accent, 1) }}>
        {Array.from(sets.entries(), ([i, label]) => (
          <div key={`${i}-${label}`} data-deck-part="item" className={styles.region}>
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r="49"
                fill="currentColor"
                style={{ fillOpacity: 0.1 + i * 0.06 }}
                stroke="currentColor"
                strokeWidth="0.45"
              />
            </svg>
            <p data-deck-part="label" className="od-body">
              {label}
            </p>
          </div>
        ))}
      </div>
      <h2 data-deck-part="label" ref={shared} className={styles.shared}>
        {overlap}
      </h2>
    </div>
  );
  useTemplateMotion(at, (tl) => {
    if (!regions.current) return;
    const frame = 1 / 60;
    const spread = sets.length === 3 ? 54 : 38;
    Array.from(regions.current.children).forEach((region, i) => {
      const start = duration.quick * Math.sqrt(i / (sets.length - 1));
      tl.fromTo(region, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, start);
      tl.fromTo(
        region,
        { xPercent: [-spread, spread, 0][i], yPercent: i === 2 ? 24 : 0, scale: 0 },
        { xPercent: 0, yPercent: 0, scale: 1, duration: duration.long, ease: ease.heavy },
        start,
      );
      tl.fromTo(
        region.lastElementChild,
        { clipPath: "inset(-20% -10% 120% -10%)" },
        {
          clipPath: "inset(-20% -10% -20% -10%)",
          duration: duration.slow,
          ease: ease.land,
        },
        start + duration.quick,
      );
      tl.fromTo(
        region.querySelector("circle"),
        { fillOpacity: 0 },
        { fillOpacity: 0.1 + i * 0.06, duration: duration.slow, ease: ease.draw },
        duration.base,
      );
    });
    tl.fromTo(shared.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, duration.slow);
    tl.fromTo(
      shared.current,
      { clipPath: "inset(-20% -10% 120% -10%)" },
      {
        clipPath: "inset(-20% -10% -20% -10%)",
        duration: duration.slow,
        ease: ease.land,
      },
      duration.slow,
    );
  });
  return layout;
}
