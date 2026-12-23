import { useSlide } from "@steamfield/decks";
import {
  duration,
  ease,
  gsap,
  shouldTweenStep,
  useMotionMode,
  useTween,
} from "@steamfield/decks/motion";
import { useLayoutEffect, useRef } from "react";
import styles from "./Quiet.module.css";
import { Signal } from "./Signal";

function ring(t: number) {
  return 1 - (1 - t) ** 1.35 * Math.cos(10 * Math.PI * t * (0.55 + 0.45 * t));
}

export function Quiet() {
  const { clicks, isActive, renderContext } = useSlide();
  const mode = useMotionMode();
  const previous = useRef(-1);
  const p = useTween({ height: 1, frames: 0 });
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = clicks;
    if (mode === "instant" || !shouldTweenStep(from, clicks, isActive, renderContext)) {
      p.height = 1 - clicks;
      p.frames = 2 * clicks;
      return;
    }
    const motion = gsap.timeline();
    if (clicks === 0) {
      motion.to(p, { height: 1, frames: 0, duration: duration.base, ease: ease.draw });
    } else {
      motion
        .to(p, { height: 0, duration: duration.long + duration.base, ease: ring })
        .to(
          p,
          { frames: 2, duration: duration.slow - duration.quick / 2, ease: ease.draw },
          duration.long,
        );
    }
    return () => {
      motion.kill();
    };
  }, [clicks, isActive, renderContext, mode, p]);
  const string = Array.from({ length: 241 }, (_, i) => {
    const u = i / 240;
    const wave = Math.sin(Math.PI * u) - 0.12 * Math.sin(3 * Math.PI * u);
    return `${140 + u * 1250},${732 - 150 * p.height * wave}`;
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
