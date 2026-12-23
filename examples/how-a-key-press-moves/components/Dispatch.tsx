import { duration, ease, useTimeline, useTween } from "@steamfield/decks/motion";
import styles from "./Dispatch.module.css";
import { Signal } from "./Signal";

export function Dispatch() {
  const p = useTween({ x: 300, caught: 0, turn: 0, count: 0 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      tl.to(p, { caught: 1, duration: duration.quick, ease: ease.land })
        .to(p, { x: 825, duration: duration.long, ease: ease.heavy }, 0)
        .to(p, { caught: 0, duration: duration.slow, ease: ease.soft }, duration.quick)
        .to(p, { turn: 1, duration: duration.slow, ease: ease.soft }, duration.base);
      beat(1);
      tl.to(p, { turn: 2, duration: duration.slow, ease: ease.soft })
        .to(p, { x: 1490, duration: duration.long, ease: ease.heavy }, "<")
        .to(p, { count: 1, duration: duration.slow, ease: ease.land }, `>-${duration.base}`);
      beat(2);
    },
    [p],
  );
  return (
    <div className={`circuit ${styles.dispatch}`}>
      <h1>
        Right advances
        <br />
        the click count.
      </h1>
      <div className={styles.drum}>
        <div className={styles.digits} style={{ transform: `translateY(${-p.count * 100}%)` }}>
          1<br />2
        </div>
      </div>
      <Signal x={p.x} />
      <svg
        className={styles.stations}
        width="1100"
        height="400"
        role="img"
        aria-label="The listener catches the press and next sends it on"
      >
        <g transform={`translate(300 200) scale(${1 - p.caught * 0.25} 1)`}>
          {[-1, 1].map((side) => (
            <g key={side} transform={`scale(${side} 1)`}>
              <path
                d="M98 -113Q-25 0 98 113"
                fill="none"
                stroke="var(--steel)"
                strokeWidth="48"
                strokeLinecap="round"
              />
              <path
                d="M98 -113Q-25 0 98 113"
                fill="none"
                stroke="var(--ice)"
                strokeWidth="12"
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>
        <g transform={`translate(825 200) rotate(${p.turn * 120})`}>
          {[0, 120, 240].map((angle) => (
            <g key={angle} transform={`rotate(${angle})`}>
              <path
                d="M0 0Q112 0 137 -88"
                fill="none"
                stroke="var(--steel)"
                strokeWidth="55"
                strokeLinecap="round"
              />
              <path
                d="M0 0Q112 0 137 -88"
                fill="none"
                stroke="var(--ice)"
                strokeWidth="12"
                strokeLinecap="round"
              />
            </g>
          ))}
          <circle r="42" fill="var(--deep)" stroke="var(--ice)" strokeWidth="10" />
        </g>
      </svg>
      {["Listener", "next()", "Store"].map((label, i) => (
        <div key={label} className={`mono ${styles.label}`} style={{ left: [300, 825, 1490][i] }}>
          {label}
        </div>
      ))}
    </div>
  );
}
