import { duration, ease, Step, useTimeline, useTween } from "@steamfield/decks/motion";
import styles from "./Reveal.module.css";
import { Signal } from "./Signal";

export function Reservations({ first = 0, second = 0 }: { first?: number; second?: number }) {
  return (
    <>
      <h1>Steps reserve space before they appear.</h1>
      {[first, second].map((lift, i) => {
        const x = i === 0 ? 132 : 1012;
        return (
          <div className={styles.place} style={{ left: x }} key={x}>
            <div className="mono">{i === 0 ? "at={1}" : "at={2}"}</div>
            <svg width="780" height="320" role="img" aria-label="Reserved line">
              <path d="M0 158H780" stroke="var(--edge)" strokeDasharray="14 16" strokeWidth="5" />
              <path
                d={`M0 158Q390 ${158 + 270 * (1 - lift)} 780 158`}
                fill="none"
                stroke={lift > 0 ? "var(--ice)" : "var(--od-text-muted)"}
                strokeWidth="9"
              />
            </svg>
          </div>
        );
      })}
      <div className={styles.below}>Press Left to undo the last reveal.</div>
    </>
  );
}

export function Reveal() {
  const p = useTween({ x: 150, first: 0, second: 0 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      tl.to(p, { x: 912, first: 1, duration: duration.long, ease: ease.soft });
      beat(1);
      tl.to(p, { x: 1792, second: 1, duration: duration.long, ease: ease.soft });
      beat(2);
    },
    [p],
  );
  return (
    <div className={`circuit reservations ${styles.reveal}`}>
      <Signal x={p.x} />
      <Reservations first={p.first} second={p.second} />
      <div className={styles.copy}>
        <Step enter="mask" at={1}>
          Catch ArrowRight.
        </Step>
      </div>
      <div className={styles.copy} style={{ left: 1012 }}>
        <Step enter="mask" at={2}>
          Call next().
        </Step>
      </div>
    </div>
  );
}
