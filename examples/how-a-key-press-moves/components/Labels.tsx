import { duration, ease, gsap, useTimeline, useTween } from "@steamfield/decks/motion";
import { Keycap } from "./Keycap";
import styles from "./Labels.module.css";
import { Signal } from "./Signal";

const curve = gsap.parseEase(ease.draw);
function position(time: number) {
  return time <= 1 ? time : 1 + curve(time - 1);
}
const stops = [180, 960, 1740];
const graph = Array.from(
  { length: 201 },
  (_, i) => `${180 + 7.8 * i},${732 - 235 * position(i / 100)}`,
);

export function Labels() {
  const p = useTween({ time: 0 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      for (const time of [1, 2]) {
        tl.to(p, { time, duration: duration.long + duration.base, ease: "none" });
        beat(time);
      }
    },
    [p],
  );
  const x = 180 + 780 * p.time;
  const value = position(p.time);
  const y = 732 - 235 * value;
  return (
    <div className={`circuit ${styles.plot}`}>
      <h1>An ease changes the speed.</h1>
      <Signal x={x} />
      <svg
        className={styles.graph}
        width="1920"
        height="1080"
        role="img"
        aria-label="Position over time. The first leg is linear. The second gathers speed and slows down."
      >
        <polyline points={graph.join(" ")} stroke="var(--steel)" strokeWidth="12" fill="none" />
        <polyline
          points={graph
            .slice(0, Math.ceil(p.time * 100))
            .concat(`${x},${y}`)
            .join(" ")}
          stroke="var(--ice)"
          strokeWidth="12"
          fill="none"
        />
        <path d={`M${x} 732V${y}`} stroke="var(--ice)" strokeWidth="5" />
        {stops.map((stop, i) => (
          <g key={stop}>
            <circle cx={stop} cy={732 - i * 235} r="14" fill="var(--od-text)" />
            <text className="mono" x={stop} y="820" textAnchor="middle">
              beat({i})
            </text>
          </g>
        ))}
        <circle cx={x} cy={y} r="24" fill="var(--light)" />
        <text x="175" y="375">
          Position
        </text>
        <text x="1780" y="682">
          Time
        </text>
        <text x="408" y="520">
          Even speed
        </text>
        <text x="1060" y="330">
          ease.draw
        </text>
      </svg>
      <div className={styles.mass} style={{ transform: `translateX(${780 * value}px)` }}>
        <Keycap />
      </div>
    </div>
  );
}
