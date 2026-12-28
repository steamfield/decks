/** Motion checks on a sampled step, without access to the rendering engine. */
import type { MotionTrack, Pose, StepTrace } from "./motion-trace";

/** An observed interval in milliseconds and one adjustment to try. */
export interface MotionFinding {
  kind: "still" | "overlap" | "together" | "delay" | "long" | "slow-back" | "jump" | "same-time";
  elements: string[];
  start: number;
  stop: number;
  try: string;
}

// A span counts whole ticks, so motion that ends on its limit can read one tick over it.
const tick = 17;

function travel(a: Pose, b: Pose) {
  // A newly mounted or invisible mark has no previous visible position.
  if (!a.opacity || !b.opacity || a.text !== b.text) return 0;
  return Math.hypot(b.x - a.x, b.y - a.y, b.width - a.width, b.height - a.height);
}

function jump({ path, label }: MotionTrack): MotionFinding[] {
  // The visible fragment of a clipped exit understates its total travel.
  if (path.at(-1)?.opacity === 0 || path[0]?.opacity === 0) return [];
  let total = 0,
    largest = 0,
    start = 0,
    stop = 0;
  for (const [i, b] of path.entries()) {
    const a = path[i - 1];
    if (!a) continue;
    const distance = travel(a, b);
    total += distance;
    if (distance > largest) {
      largest = distance;
      start = Math.max(0, Math.round(((Math.round((b.time * 60) / 1000) - 1) * 1000) / 60));
      stop = b.time;
    }
  }
  // Font rounding and subpixel changes can account for an entire tiny path.
  if (largest < 1 || largest * 3 <= total) return [];
  return [
    { kind: "jump", elements: [label], start, stop, try: "Spread the change across more frames." },
  ];
}

function timing(trace: StepTrace, tracks: MotionTrack[]): MotionFinding[] {
  const { span, surfaces, from, to } = trace;
  const back = from.slide > to.slide || (from.slide === to.slide && from.click > to.click);
  const findings: MotionFinding[] = [];
  const elements = tracks.map((t) => t.label);
  if (span > (back ? 300 : 1500) + tick)
    findings.push({
      kind: back ? "slow-back" : "long",
      elements,
      start: 0,
      stop: span,
      try: back ? "Shorten Back to 300 ms." : "Shorten the beat to 1500 ms.",
    });
  if (!tracks.length) {
    if (!surfaces.length && from.slide === to.slide && from.click !== to.click)
      findings.push({
        kind: "still",
        elements,
        start: 0,
        stop: span,
        try: "Remove the click or reveal something visible.",
      });
    return findings;
  }
  const first = Math.min(...tracks.map((t) => t.start));
  const last = Math.max(...tracks.map((t) => t.start));
  if (first > 200 && !surfaces.length && trace.transition !== "snapshot")
    findings.push({
      kind: "delay",
      elements,
      start: 0,
      stop: first,
      try: "Start a visible change within 200 ms.",
    });
  // Back has 300 ms for everything, so its marks return together.
  if (
    !back &&
    tracks.length >= 3 &&
    last - first <= tick &&
    (trace.transition !== "snapshot" || first > 0)
  )
    findings.push({
      kind: "together",
      elements,
      start: first,
      stop: last,
      try: "Stagger the entrances to guide attention.",
    });
  return findings;
}

// One terminal cross-fade can put dozens of lines over each other at once.
// Keep each pair on the trace, but give the author one interval to fix.
function collisions({ overlaps, span, from, to }: StepTrace): MotionFinding[] {
  const groups: MotionFinding[] = [];
  const opening = from.slide === to.slide && from.click === to.click;
  for (const { elements, start, stop } of overlaps) {
    if (start < 0 || (opening && stop > span)) continue;
    const last = groups.at(-1);
    if (last && start <= last.stop + tick) {
      last.stop = Math.max(last.stop, stop);
      last.elements = [...new Set([...last.elements, ...elements])];
    } else {
      groups.push({
        kind: "overlap",
        elements,
        start,
        stop,
        try: "Fade the outgoing text sooner or separate the two lines.",
      });
    }
  }
  return groups;
}

/** Identifies visible defects. A slide swap itself is a snapshot change, not element travel. */
export function motionFindings(trace: StepTrace): MotionFinding[] {
  const { from, to, tracks } = trace;
  const click = from.slide === to.slide && from.click !== to.click;
  const moving = click ? tracks : tracks.filter((t) => t.stop > 0);
  const findings = timing(trace, moving);
  findings.push(...collisions(trace));
  // A morphing click swaps the page at once and lets the browser's snapshots do the moving.
  const snapshot = trace.transition === "snapshot";
  // A canvas may have moved with the click, and inspect can't see that it did.
  const measured = !trace.surfaces.length;
  if (click && !snapshot && measured && moving.length && moving.every((t) => t.stop === 0)) {
    findings.push({
      kind: "same-time",
      start: 0,
      stop: 0,
      elements: moving.map((t) => t.label),
      try: "Give the two poses distinct beat times.",
    });
  }
  const jumps = new Map<number, MotionFinding>();
  for (const track of moving) {
    for (const change of jump(track)) {
      if (snapshot && change.start === 0) continue;
      const group = jumps.get(change.stop);
      if (group) group.elements.push(track.label);
      else jumps.set(change.stop, change);
    }
  }
  findings.push(...jumps.values());
  return findings;
}
