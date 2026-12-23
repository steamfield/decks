/** Drive a paused timeline from the slide's click position. */
import { useSlide } from "@react-decks/runtime";
import { type DependencyList, type RefObject, useLayoutEffect, useRef } from "react";
import { shouldTweenStep } from "./stepped";
import { duration, gsap } from "./tokens";

type Build = (tl: gsap.core.Timeline, beat: (n: number) => void) => void | (() => void);

function construct(build: Build) {
  const tl = gsap.timeline({ paused: true });
  let last = -1;
  let previous = tl.recent();
  let cleanup: (() => void) | undefined;
  try {
    const result = build(tl, (n) => {
      if (n !== last + 1 || (n === 0 && tl.getChildren().length > 0)) {
        throw new Error(`Invalid label beat${n}; expected beat${last + 1} first`);
      }
      tl.addLabel(`beat${n}`);
      const recent = tl.recent();
      if (
        recent !== previous &&
        tl.labels[`beat${last}`] === tl.labels[`beat${n}`] &&
        "duration" in recent &&
        recent.duration() === 0
      ) {
        throw new Error(
          `beat${last} and beat${n} share a zero-duration tween. Give it a duration or use tl.set with a gap.`,
        );
      }
      previous = recent;
      last = n;
    });
    if (typeof result === "function") cleanup = result;
    if (last < 0) throw new Error("Missing label beat0");
    return { tl, last, cleanup };
  } catch (error) {
    tl.kill();
    cleanup?.();
    throw error;
  }
}

type Travel = { tween: gsap.core.Tween; velocity: number };

function move(tl: gsap.core.Timeline, from: number, to: number, incoming?: number) {
  const end = tl.labels[`beat${to}`] ?? 0;
  const start = tl.labels[`beat${from}`] ?? 0;
  const delta = end - tl.time();
  const rate = Math.abs(tl.timeScale()) || 1;
  const back = to < from;
  const seconds = Math.min(
    Math.abs(delta) / rate,
    end === start ? Infinity : Math.abs(end - start) / rate,
    back ? duration.base : Infinity,
  );
  if (!seconds) {
    tl.seek(end, false);
    return;
  }
  const average = delta / seconds;
  // Integrate a smoothstep from the incoming velocity to a cruising speed.
  // A very fast approach needs a shorter ramp to avoid passing the new target.
  const ratio = incoming === undefined ? 1 : incoming / average;
  // On reversal, even coasting at the old speed for the whole ramp must
  // stay inside the label we are turning away from.
  const room = ratio < 0 ? Math.abs(start - tl.time()) / Math.abs(delta) : 1;
  const ramp = Math.min(0.4, room / Math.abs(ratio));
  const cruise = (1 - (ratio * ramp) / 2) / (1 - ramp / 2);
  const travel: Travel = {
    velocity: incoming ?? average * (back ? 4 : 1),
    tween: tl.tweenTo(end, {
      duration: seconds,
      overwrite: true,
      ease: (p: number) => {
        const q = 1 - p;
        if (incoming === undefined && back) {
          // Leave the settled tail quickly, then give earlier tweens time to unwind.
          travel.velocity = average * (1 + 3 * q ** 4 * (1 - 6 * p));
          return p + 3 * p * q ** 5;
        }
        const t = ramp ? Math.min(1, p / ramp) : 1;
        const blend = t * t * (3 - 2 * t);
        travel.velocity = average * (ratio + (cruise - ratio) * blend);
        return cruise * p + (ratio - cruise) * ramp * (t - t ** 3 + t ** 4 / 2);
      },
    }),
  };
  return travel;
}

/**
 * Build after child refs mount. A build may return a cleanup for resources such as split text.
 * @throws When beat labels are missing, out of order or separated only by a zero-duration tween.
 */
export function useTimeline(
  build: Build,
  deps: DependencyList = [],
): RefObject<gsap.core.Timeline | null> {
  const { clicks, isActive, renderContext } = useSlide();
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const state = useRef<{ current: number; last: number; travel?: Travel | undefined }>({
    current: -1,
    last: -1,
  });
  const builder = useRef(build);
  useLayoutEffect(() => {
    builder.current = build;
  });
  useLayoutEffect(() => {
    const { tl, last, cleanup } = construct(builder.current);
    timeline.current = tl;
    state.current = { current: -1, last };
    return () => {
      state.current.travel?.tween.kill();
      tl.kill();
      timeline.current = null;
      cleanup?.();
    };
  }, [...deps]);
  useLayoutEffect(() => {
    const tl = timeline.current;
    if (!tl) return;
    const s = state.current;
    const target = Math.min(clicks, s.last);
    const from = Math.min(s.current, s.last);
    const animate = shouldTweenStep(s.current, clicks, isActive, renderContext);
    s.current = clicks;
    if (animate && s.travel && tl.labels[`beat${from}`] === tl.labels[`beat${target}`]) return;
    const incoming = s.travel && s.travel.tween.progress() < 1 ? s.travel.velocity : undefined;
    s.travel?.tween.kill();
    s.travel = undefined;
    if (animate) s.travel = move(tl, from, target, incoming);
    else tl.seek(`beat${target}`, false);
  }, [clicks, isActive, renderContext, ...deps]);
  return timeline;
}
