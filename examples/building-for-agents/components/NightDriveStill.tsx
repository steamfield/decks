/** The night drive as an SVG: what a slide shows wherever the live scene can't be. */
import { useSlide } from "@steamfield/decks";
import { DUR, FILTER_IDS, filterUrl, SETTLE, TRACE, useStage } from "@steamfield/decks/kit";
import { duration, gsap, useMotionMode, useTween } from "@steamfield/decks/motion";
import { useEffect, useId, useRef } from "react";
import { RIDGE, RIDGE_WINDOW } from "../data/01-cover";
import { MARK_PATH, MARK_SIZE, SUNSET_STOPS } from "../data/brand";
import { FIELD, FRAME, noise, OFF, ON } from "./design";
import styles from "./NightDriveField.module.css";
import markStyles from "./SfMark.module.css";

const floor = FRAME.height - FIELD.horizon;
const ridgePoints = RIDGE.map(
  (h, i) =>
    `${((i / (RIDGE.length - 1)) * FRAME.width).toFixed(1)} ${(FIELD.horizon - h * FIELD.ridgeHeight).toFixed(1)}`,
);
const ridgeLine = `M${ridgePoints.join("L")}`;
const ridgeArea = `M0 ${FIELD.horizon}L${ridgePoints.join("L")}L${FRAME.width} ${FIELD.horizon}Z`;
const stars = Array.from({ length: FIELD.stars }, (_, i) => ({
  x: noise(1, i) * FRAME.width,
  y: noise(2, i) * (FIELD.horizon - FIELD.ridgeHeight),
  r: FIELD.starMin + noise(3, i) * FIELD.starSpan,
  o: noise(4, i) * FIELD.starOpacity,
}));
const fan = Array.from({ length: FIELD.fanCount }, (_, i) => {
  const offset = (i - (FIELD.fanCount - 1) / 2) * FIELD.fanSpacing;
  return `M${FIELD.sunX} ${FIELD.horizon}L${FIELD.sunX + offset} ${FRAME.height}`;
});
const label = `Night drive: the Steamfield mark as a setting sun over a ridgeline drawn from ${RIDGE_WINDOW.days} days of commits across ${RIDGE_WINDOW.repos} product repositories.`;

/**
 * The picture, in the page even when it isn't shown, so it is ready when the slide needs it.
 *
 * @param low - Puts the sun lower on the horizon, as on the closing slide.
 */
export function NightDriveStill({ shown, low }: { shown: boolean; low: boolean }) {
  const prefix = useId();
  const { entered, drift } = useStillMotion(shown);

  const sink = FIELD.sunSink + (low ? FIELD.sunSize / 4 : 0);
  const top = FIELD.horizon - FIELD.sunSize + sink + (ON - entered.sun) * FIELD.sunRise;
  const sunTransform = `translate(${FIELD.sunX - FIELD.sunSize / 2} ${top}) scale(${FIELD.sunSize / MARK_SIZE})`;
  const cross = Array.from({ length: FIELD.crossCount }, (_, k) => {
    const t = (k + drift.p) / FIELD.crossCount;
    return {
      id: `c${k}`,
      y: FIELD.horizon + floor * t ** FIELD.crossPower,
      o: FIELD.gridFar + (FIELD.gridNear - FIELD.gridFar) * t,
    };
  });

  return (
    <svg
      className={`sf-night-drive ${styles["sf-night-drive"]}`}
      viewBox={FRAME.viewBox}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={`${prefix}-sf-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop className={`sf-sky-top ${styles["sf-sky-top"]}`} offset="0" stopOpacity={OFF} />
          <stop
            className={`sf-sky-mid ${styles["sf-sky-mid"]}`}
            offset={FIELD.skyMidAt}
            stopOpacity={FIELD.skyMidOpacity}
          />
          <stop
            className={`sf-sky-haze ${styles["sf-sky-haze"]}`}
            offset="1"
            stopOpacity={FIELD.skyHazeOpacity}
          />
        </linearGradient>
        <linearGradient id={`${prefix}-sf-sunset`} x1="0" y1="0" x2="0" y2="1">
          {SUNSET_STOPS.map((offset, i) => (
            <stop
              key={offset}
              className={`sf-sun-${i + 1} ${markStyles[`sf-sun-${i + 1}`]}`}
              offset={offset}
            />
          ))}
        </linearGradient>
        <radialGradient id={`${prefix}-sf-halo`}>
          <stop
            className={`sf-sun-halo ${styles["sf-sun-halo"]}`}
            offset="0"
            stopOpacity={FIELD.haloOpacity}
          />
          <stop className={`sf-sun-halo ${styles["sf-sun-halo"]}`} offset="1" stopOpacity={OFF} />
        </radialGradient>
        <linearGradient id={`${prefix}-sf-floor-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop className={`sf-fade-0 ${styles["sf-fade-0"]}`} offset="0" />
          <stop className={`sf-fade-1 ${styles["sf-fade-1"]}`} offset="1" />
        </linearGradient>
      </defs>
      <g className={styles["sf-night-picture"]} style={{ opacity: shown ? ON : OFF }}>
        <rect
          x="0"
          y="0"
          width={FRAME.width}
          height={FIELD.horizon}
          fill={`url(#${prefix}-sf-sky)`}
        />
        {stars.map((star) => (
          <circle
            key={star.x}
            className={`sf-star ${styles["sf-star"]}`}
            cx={star.x}
            cy={star.y}
            r={star.r}
            style={{ opacity: star.o }}
          />
        ))}
        <circle
          cx={FIELD.sunX}
          cy={FIELD.horizon - FIELD.sunSize / 2 + sink}
          r={FIELD.haloRadius}
          fill={`url(#${prefix}-sf-halo)`}
          style={{ opacity: entered.sun }}
        />
        <g transform={sunTransform} style={{ opacity: entered.sun }}>
          <path d={MARK_PATH} fill={`url(#${prefix}-sf-sunset)`} />
        </g>
        <rect
          className={`sf-ground ${styles["sf-ground"]}`}
          x="0"
          y={FIELD.horizon}
          width={FRAME.width}
          height={floor}
        />
        <path className={`sf-ridge-fill ${styles["sf-ridge-fill"]}`} d={ridgeArea} />
        <path
          className={`sf-ridge-line ${styles["sf-ridge-line"]}`}
          d={ridgeLine}
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset={ON - entered.ridge}
          filter={filterUrl(FILTER_IDS.glow)}
        />
        <g style={{ opacity: entered.grid }}>
          {fan.map((d) => (
            <path
              key={d}
              className={`sf-grid-line ${styles["sf-grid-line"]}`}
              d={d}
              style={{ opacity: FIELD.gridFar + FIELD.gridFar }}
            />
          ))}
          {cross.map((line) => (
            <line
              key={line.id}
              className={`sf-grid-line ${styles["sf-grid-line"]}`}
              x1="0"
              x2={FRAME.width}
              y1={line.y}
              y2={line.y}
              style={{ opacity: line.o }}
            />
          ))}
          <line
            className={`sf-horizon ${styles["sf-horizon"]}`}
            x1="0"
            x2={FRAME.width}
            y1={FIELD.horizon}
            y2={FIELD.horizon}
            style={{ opacity: FIELD.horizonOpacity }}
          />
        </g>
        <rect
          x="0"
          y={FIELD.horizon + floor * FIELD.fadeFrom}
          width={FRAME.width}
          height={floor * (ON - FIELD.fadeFrom)}
          fill={`url(#${prefix}-sf-floor-fade)`}
        />
      </g>
    </svg>
  );
}

/** Plays the picture's entrance when its slide arrives, then keeps the road moving. */
function useStillMotion(shown: boolean) {
  const entrance = useRef<gsap.core.Timeline | null>(null);
  const { renderContext } = useSlide();
  const motion = useMotionMode();
  const entered = useTween({ grid: OFF, ridge: OFF, sun: OFF });
  const drift = useTween({ p: OFF });
  const { isActive } = useStage({
    copy: [{ lead: "" }],
    enter: (tl) => {
      entrance.current = tl;
      tl.to(entered, { grid: ON, duration: DUR.scale, ease: SETTLE });
      tl.to(entered, { ridge: ON, duration: DUR.trace, ease: TRACE }, "<");
      tl.to(entered, { sun: ON, duration: DUR.bloom, ease: TRACE }, `<+=${DUR.opacity}`);
    },
    beats: (_tl, beat) => beat(0),
  });

  useEffect(() => {
    const tl = entrance.current;
    if (motion === "instant") tl?.progress(1).pause();
    // The live scene may take over this soon after the picture comes up.
    else if (shown && tl && !tl.paused())
      tl.timeScale(Math.max(1, (tl.duration() - tl.time()) / duration.slow));
  }, [motion, shown]);

  useEffect(() => {
    if (renderContext !== "slide" || motion === "instant") {
      drift.p = OFF;
      return;
    }
    if (!isActive) return;
    const tween = gsap.fromTo(
      drift,
      { p: OFF },
      { p: ON, duration: DUR.bloom, ease: "none", repeat: -1 },
    );
    return () => {
      tween.kill();
    };
  }, [isActive, renderContext, motion, drift]);

  return { entered, drift };
}
