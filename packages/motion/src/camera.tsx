/** Frame content in local coordinates so slide fitting never changes a shot. */
import { interpolateZoom, type ZoomView } from "d3-interpolate";
import { type ReactNode, useRef } from "react";
import styles from "./camera.module.css";
import { stepIndex } from "./stepped";
import { duration, ease } from "./tokens";
import { useTimeline } from "./use-timeline";

type Pose = { readonly x: number; readonly y: number; readonly zoom: number };

/** A shot centred on a point or an element inside the camera. */
export type CameraStop = Pose | { readonly target: string; readonly zoom?: number };

const coverage = 0.7;
const maxFit = 4;
const millisecondsPerSecond = 1000;
const travelRate = 2;
const longest = 2 * duration.slow;

function targetOf(layer: HTMLElement, selector: string, index: number) {
  const message = `Camera stops[${index}].target "${selector}"`;
  let element: Element | null;
  try {
    element = layer.querySelector(selector);
  } catch (cause) {
    throw new Error(`${message} is not a valid selector`, { cause });
  }
  if (!element) throw new Error(`${message} matched nothing`);
  return element;
}

function measure(layer: HTMLElement, target: Element, width: number, height: number): Pose {
  const origin = layer.getBoundingClientRect();
  // Both rectangles include the current camera transform as well as the slide scale.
  const scale = origin.width / layer.offsetWidth || 1;
  const rect = target.getBoundingClientRect();
  return {
    x: (rect.left - origin.left + rect.width / 2) / scale,
    y: (rect.top - origin.top + rect.height / 2) / scale,
    zoom: Math.min(
      maxFit,
      coverage * scale * Math.min(width / (rect.width || 1), height / (rect.height || 1)),
    ),
  };
}

function flight(from: Pose, to: Pose, width: number) {
  const view = ({ x, y, zoom }: Pose): ZoomView => [x, y, width / zoom];
  const path = interpolateZoom(view(from), view(to));
  const seconds = Math.min(
    longest,
    duration.slow + path.duration / millisecondsPerSecond / travelRate,
  );
  return {
    seconds,
    at(t: number) {
      if (t === 0) return from;
      if (t === 1) return to;
      const [x, y, span] = path(t);
      return { x, y, zoom: width / span };
    },
  };
}

/** `last` keeps the shot of a stop whose element has left the content since the tour began. */
function frames(
  box: HTMLElement,
  layer: HTMLElement,
  stops: readonly CameraStop[],
  last?: readonly Pose[],
) {
  const width = box.clientWidth || 1;
  const height = box.clientHeight || 1;
  const poses = stops.map((stop, i) => {
    if (!("target" in stop)) return stop;
    const known = last?.[i];
    if (known && !layer.querySelector(stop.target)) return known;
    const pose = measure(layer, targetOf(layer, stop.target, i), width, height);
    return { ...pose, zoom: stop.zoom ?? pose.zoom };
  });
  const flights = poses.flatMap((to, i) => {
    const from = poses[i - 1];
    return from ? [flight(from, to, width)] : [];
  });
  return {
    poses,
    flights,
    paint(position: number) {
      const i = Math.floor(position);
      const pose = flights[i]?.at(position - i) ?? poses[i];
      if (!pose) return;
      const dx = width / 2 - pose.x * pose.zoom;
      const dy = height / 2 - pose.y * pose.zoom;
      layer.style.transform = `translate(${dx}px, ${dy}px) scale(${pose.zoom})`;
    },
  };
}

function validate(stops: readonly CameraStop[], at: number) {
  stepIndex(0, at, stops.length);
  if (!stops.length) throw new Error("Camera stops must contain at least one stop, got []");
  for (const [index, stop] of stops.entries()) {
    if ("target" in stop) {
      if (stop.zoom === undefined) continue;
    } else {
      for (const key of ["x", "y"] as const) {
        if (!Number.isFinite(stop[key]))
          throw new Error(`Camera stops[${index}].${key} must be finite, got ${stop[key]}`);
      }
    }
    if (stop.zoom === undefined || !Number.isFinite(stop.zoom) || stop.zoom <= 0)
      throw new Error(`Camera stops[${index}].zoom must be finite and positive, got ${stop.zoom}`);
  }
}

/**
 * Tour points or selectors, fitting each requested element to 70% of the frame up to 4x.
 * @throws For invalid clicks, empty stops, invalid coordinates or zoom, or unmatched selectors.
 */
export function Camera({
  stops,
  at,
  children,
}: {
  stops: readonly CameraStop[];
  at: number;
  children?: ReactNode;
}): ReactNode {
  validate(stops, at);
  const viewport = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  // Inline MDX arrays are recreated on clicks. Only a change of shot should rebuild travel.
  const key = JSON.stringify(stops);
  useTimeline(
    (tl, beat) => {
      const box = viewport.current;
      const inner = layer.current;
      if (!box || !inner) throw new Error("Camera frame is missing");
      let shots = frames(box, inner, stops);
      const cursor = { position: 0 };
      const paint = () => shots.paint(cursor.position);
      paint();
      tl.eventCallback("onUpdate", paint);
      for (let n = 0; n < at; n++) beat(n);
      shots.flights.forEach(({ seconds }, i) => {
        tl.to(cursor, { position: i + 1, duration: seconds, ease: ease.heavy });
        beat(at + i);
      });
      if (typeof ResizeObserver === "undefined") return;
      const reframe = () => {
        shots = frames(box, inner, stops, shots.poses);
        paint();
      };
      const find = () =>
        stops.map((stop) => ("target" in stop ? inner.querySelector(stop.target) : null));
      let targets = find();
      const sizes = new ResizeObserver(reframe);
      const watch = () => {
        sizes.disconnect();
        for (const element of [box, inner, ...targets]) if (element) sizes.observe(element);
      };
      watch();
      const content = new MutationObserver(() => {
        const found = find();
        if (found.every((element, i) => element === targets[i])) return;
        targets = found;
        // Observing an element reports its size once, which reframes the shot.
        watch();
      });
      content.observe(inner, { childList: true, subtree: true });
      // An image can move a target without resizing it. Load events do not bubble.
      inner.addEventListener("load", reframe, true);
      return () => {
        sizes.disconnect();
        content.disconnect();
        inner.removeEventListener("load", reframe, true);
      };
    },
    [at, key],
  );
  return (
    <div ref={viewport} className={styles.viewport}>
      <div ref={layer}>{children}</div>
    </div>
  );
}
