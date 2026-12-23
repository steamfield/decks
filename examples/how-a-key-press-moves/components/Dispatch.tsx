import { useSlide } from "@steamfield/decks";
import {
  duration,
  ease,
  gsap,
  shouldTweenStep,
  useMotionMode,
  useTimeline,
  useTween,
} from "@steamfield/decks/motion";
import { useLayoutEffect, useRef } from "react";
import styles from "./Dispatch.module.css";
import { Signal } from "./Signal";

function useRotor() {
  const { clicks, isActive, renderContext } = useSlide();
  const mode = useMotionMode();
  const previous = useRef(-1);
  const rotor = useTween({ angle: 0 });
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = clicks;
    const rest = 30 * clicks;
    if (mode === "instant" || !shouldTweenStep(from, clicks, isActive, renderContext)) {
      rotor.angle = rest;
      return;
    }
    // The three identical vanes give us an equivalent pose every 120 degrees.
    const nearest = rest + 120 * Math.round((rotor.angle - rest) / 120);
    const back = clicks < from;
    const spin = gsap.to(rotor, {
      angle: back ? nearest : nearest + 120,
      delay: !back && clicks === 1 ? duration.base : 0,
      duration: back ? duration.base : duration.slow,
      ease: ease.draw,
    });
    return () => {
      spin.kill();
    };
  }, [clicks, isActive, renderContext, mode, rotor]);
  return rotor.angle;
}

export function Dispatch() {
  const angle = useRotor();
  const p = useTween({ x: 300, caught: 0, count: 0 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      tl.to(p, { caught: 1, duration: duration.quick, ease: ease.land })
        .to(p, { x: 825, duration: duration.long, ease: ease.heavy }, 0)
        .to(p, { caught: 0, duration: duration.slow, ease: ease.soft }, duration.quick);
      beat(1);
      tl.to(p, { x: 1490, duration: duration.long, ease: ease.heavy }).to(
        p,
        { count: 1, duration: duration.slow, ease: ease.land },
        `>-${duration.base}`,
      );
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
        <g transform={`translate(825 200) rotate(${angle})`}>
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
