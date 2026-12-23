import { duration, ease, useTimeline, useTween } from "@steamfield/decks/motion";
import { Keycap } from "./Keycap";
import styles from "./Opening.module.css";
import { Signal } from "./Signal";

export function Opening() {
  const p = useTween({ depth: 0, x: 763 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      tl.to(p, { depth: 1, duration: duration.base, ease: ease.heavy })
        .to(
          p,
          { x: 1810, duration: duration.long + duration.quick, ease: ease.heavy },
          duration.quick,
        )
        .to(p, { depth: 0, duration: duration.long, ease: ease.soft }, duration.base);
      beat(1);
    },
    [p],
  );
  return (
    <div className={`circuit ${styles.opening}`}>
      <Signal x={p.x} />
      <div className={styles.key}>
        <Keycap depth={p.depth} />
      </div>
      <h1>
        A key press
        <br />
        <span
          className={styles.initial}
          style={{ clipPath: `inset(-20% 0 ${Math.min(120, (p.x - 763) * 1.75)}% 0)` }}
        >
          starts here.
        </span>
        <span style={{ clipPath: `inset(-20% ${Math.max(-3, (1780 - p.x) / 9.2)}% -20% 0)` }}>
          becomes motion.
        </span>
      </h1>
    </div>
  );
}
