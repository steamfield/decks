/** Click-driven numeric interpolation. */
import { useSlide } from "@react-decks/runtime";
import { useLayoutEffect, useRef } from "react";
import { shouldTweenStep } from "./stepped";
import { useStepState } from "./steps";
import { duration, ease, gsap } from "./tokens";
import { useTween } from "./use-tween";

const numberFormat = new Intl.NumberFormat();
const defaultFormat = (value: number) => numberFormat.format(Math.round(value));

/** Count between endpoints while keeping the accessible value stable. */
export function CountUp({
  at,
  from = 0,
  to,
  format = defaultFormat,
}: {
  at: number;
  from?: number;
  to: number;
  format?: (value: number) => string;
}) {
  const state = useStepState(at);
  const { clicks, isActive, renderContext } = useSlide();
  const shown = state !== "before";
  const target = shown ? to : from;
  const value = useTween({ number: target });
  const previous = useRef({ clicks: -1, isActive: false, shown, target });
  const count = useRef<gsap.core.Tween | null>(null);
  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = { clicks, isActive, shown, target };
    // One click on the slide being watched counts. Arriving on it, or jumping, shows the value.
    const step = last.isActive && shouldTweenStep(last.clicks, clicks, isActive, renderContext);
    if (step && last.target === target && count.current) return;
    count.current?.kill();
    count.current = null;
    const classic = document.documentElement.dataset.deckMotionStyle === "classic";
    if (!step || last.shown === shown || (classic && !shown)) {
      value.number = target;
      return;
    }
    count.current = gsap.to(value, {
      number: target,
      duration: shown ? duration.slow : duration.base,
      ease: classic ? ease.settle : ease.land,
    });
  }, [clicks, shown, target, isActive, renderContext, value]);
  useLayoutEffect(
    () => () => {
      count.current?.kill();
      count.current = null;
    },
    [],
  );
  return (
    <span
      data-step-state={state}
      data-step-enter="fade"
      data-step-exit="fade"
      style={{ opacity: 1, visibility: "visible" }}
    >
      <span className="rd-visually-hidden">{format(target)}</span>
      <span aria-hidden="true">{format(value.number)}</span>
    </span>
  );
}
