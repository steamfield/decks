/** Draw a crossing with DrawSVG and MotionPath. */
import { duration, ease, stagger, useTimeline } from "@steamfield/decks/motion";
import { useRef } from "react";

/** Show the local ferry beside the express route when requested. */
export function PathFollow({ local = false }: { local?: boolean }) {
  const d = local
    ? "M0 0 C240 0 270 -90 470 -90 S790 90 980 90 S1200 0 1320 0"
    : "M0 0 C240 0 270 -165 470 -165 S790 95 980 95 S1200 -65 1320 -65";
  const route = useRef<SVGPathElement>(null);
  const marker = useRef<SVGCircleElement>(null);
  useTimeline((tl, beat) => {
    beat(0);
    const path = route.current;
    if (!path || !marker.current) return;
    const timing = { duration: local ? duration.slow - stagger : duration.slow, ease: ease.draw };
    // Give the express a head start from either end of each leg.
    const departure = local ? `+=${stagger}` : ">";
    tl.fromTo(path, { drawSVG: "0%" }, { drawSVG: "50%", ...timing }, departure);
    tl.to(marker.current, { motionPath: { path, end: 0.5 }, ...timing }, "<");
    if (local) tl.to({}, { duration: duration.base });
    beat(1);
    tl.to(path, { drawSVG: "100%", ...timing }, departure);
    tl.to(marker.current, { motionPath: { path, start: 0.5, end: 1 }, ...timing }, "<");
    if (local) tl.to({}, { duration: duration.base });
    beat(2);
  });
  return (
    <svg
      className="scene"
      viewBox={local ? "0 0 1500 310" : "0 0 1500 520"}
      role="img"
      aria-label="Two legs of the route"
    >
      {local && (
        <text x="90" y="54">
          Local
        </text>
      )}
      <g transform={local ? "translate(90 160)" : "translate(90 300)"}>
        {local && <path d={d} fill="none" stroke="var(--gallery-panel)" strokeWidth="12" />}
        <path
          ref={route}
          d={d}
          fill="none"
          stroke="var(--gallery-accent)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <circle ref={marker} r="20" fill="var(--gallery-warm)" />
      </g>
    </svg>
  );
}
