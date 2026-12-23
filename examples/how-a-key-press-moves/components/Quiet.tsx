import { duration, ease, useTimeline, useTween } from "@steamfield/decks/motion";
import styles from "./Quiet.module.css";
import { Signal } from "./Signal";

export function Quiet() {
  const p = useTween({ time: 0, frames: 0 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      tl.to(p, { time: 1, duration: duration.long, ease: "none" }).to(p, {
        frames: 2,
        duration: duration.slow - duration.quick,
        ease: ease.draw,
      });
      beat(1);
    },
    [p],
  );
  const amplitude = 183 * Math.exp(-4 * p.time) * (1 - p.time);
  const string = Array.from({ length: 241 }, (_, i) => {
    const u = i / 240;
    const wave =
      Math.sin(Math.PI * u) * Math.cos(8 * Math.PI * p.time) +
      0.12 * Math.sin(3 * Math.PI * u) * Math.cos(24 * Math.PI * p.time);
    return `${140 + u * 1250},${732 - amplitude * wave}`;
  }).join(" ");
  return (
    <div className={`circuit ${styles.quiet}`}>
      <h1>
        Decks waits for
        <br />
        two quiet frames.
      </h1>
      <Signal x={1390 + 190 * p.frames} />
      <svg
        className={`string ${styles.string}`}
        width="1920"
        height="1080"
        role="img"
        aria-label="A plucked string comes to rest. Two frames pass."
      >
        <polyline
          vectorEffect="non-scaling-stroke"
          points={string}
          fill="none"
          stroke="var(--ice)"
          strokeWidth="9"
        />
        {[1, 2].map((i) => (
          <g key={i} transform={`translate(${1390 + i * 190} 732)`}>
            <circle
              r="64"
              fill={p.frames >= i ? "var(--ice)" : "var(--od-canvas)"}
              stroke="var(--ice)"
              strokeWidth="7"
            />
            <text y="-108" textAnchor="middle" fill="var(--od-text)">
              {i}
            </text>
          </g>
        ))}
      </svg>
      <div className={`mono ${styles.promise}`}>await window.__deck.settled()</div>
    </div>
  );
}
