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
  const edge = p.x - 853;
  // Both lines share one place. Only the one the light has left showing is read out.
  const swept = p.x > 1286;
  const sweep = Math.min(1, (p.x - 763) / 85, (1810 - p.x) / 85);
  return (
    <div className={`circuit ${styles.opening}`}>
      <Signal x={p.x} />
      <div className={styles.sweep} style={{ left: p.x, transform: `scaleY(${sweep})` }} />
      <div className={styles.key}>
        <Keycap depth={p.depth} />
      </div>
      <h1>
        A key press
        <br />
        <span
          className={styles.initial}
          style={{ clipPath: `inset(-20% 0 -20% ${edge + 20}px)` }}
          aria-hidden={swept}
        >
          starts here.
        </span>
        <span
          style={{ clipPath: `inset(-20% calc(100% - ${edge - 20}px) -20% 0)` }}
          aria-hidden={!swept}
        >
          becomes motion.
        </span>
      </h1>
    </div>
  );
}
