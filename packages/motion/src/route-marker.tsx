/** A drawn route with something travelling at its tip. */
import { type ReactNode, useRef } from "react";
import { stepIndex } from "./stepped";
import { duration, ease } from "./tokens";
import { useTimeline } from "./use-timeline";

/**
 * Draw to stops[0] before click at, then stops[i] on click at + i - 1.
 * @throws {Error} For an invalid starting click, empty route stops or fractions outside [0, 1].
 */
export function RouteMarker({
  d,
  at,
  stops,
  children,
}: {
  d: string;
  at: number;
  stops: readonly number[];
  children?: ReactNode;
}): ReactNode {
  const route = useRef<SVGPathElement>(null);
  const tip = useRef<SVGGElement>(null);
  stepIndex(0, at, stops.length);
  const initial = stops[0];
  if (initial === undefined)
    throw new Error("RouteMarker stops must contain at least one stop, got []");
  for (const [i, value] of stops.entries()) {
    if (!(value >= 0 && value <= 1))
      throw new Error(`RouteMarker stops[${i}] must be between 0 and 1, got ${value}`);
  }
  useTimeline(
    (tl, beat) => {
      const path = route.current;
      const marker = tip.current;
      for (let i = 0; i < at; i++) beat(i);
      if (!path || !marker) return;
      const length = path.getTotalLength();
      const pose = { fraction: initial };
      const paint = () => {
        const point = path.getPointAtLength(length * pose.fraction);
        path.setAttribute("stroke-dashoffset", String(1 - pose.fraction));
        marker.setAttribute("transform", `translate(${point.x} ${point.y})`);
      };
      paint();
      for (const [i, fraction] of stops.slice(1).entries()) {
        tl.to(pose, { fraction, duration: duration.long, ease: ease.land, onUpdate: paint });
        beat(at + i);
      }
    },
    [d, at, stops.join(",")],
  );
  return (
    <>
      <path ref={route} d={d} fill="none" pathLength="1" strokeDasharray="1" />
      <g ref={tip}>{children}</g>
    </>
  );
}
