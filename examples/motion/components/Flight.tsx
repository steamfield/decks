/** Web Animations on a flock of folded wings. */
import { useSlide } from "@steamfield/decks";
import { duration, shouldTweenStep, stagger, useMotionMode } from "@steamfield/decks/motion";
import { useLayoutEffect, useRef } from "react";

const birds = Array.from({ length: 13 }, (_, i) => i - 6);

function pose(i: number, click: number) {
  const x = 430 + click * 420 - Math.abs(i) * 44;
  const y = 330 + i * 42 + Math.sin(i * 0.55 + click * 2) * 19;
  const angle = Math.cos(i * 0.55 + click * 2) * 18;
  return `translate(${x}px, ${y}px) rotate(${angle}deg)`;
}

function fly(bird: Element, i: number, from: string, to: string, back: boolean) {
  const start = new DOMMatrix(from);
  const end = new DOMMatrix(to);
  const x = (start.e + end.e) / 2;
  const y = (start.f + end.f) / 2 + (Math.abs(i) - 6) * 12;
  const frames: Keyframe[] = back
    ? [{ transform: from, easing: "cubic-bezier(.2,.6,.3,1)" }]
    : [
        { transform: from, easing: "ease-out" },
        { transform: `${from} translateX(-18px) rotate(6deg)`, offset: 0.15, easing: "ease-in" },
        {
          transform: `translate(${x}px, ${y}px) rotate(-18deg) scale(1.18)`,
          offset: 0.48,
          easing: "cubic-bezier(.17,.7,.21,1)",
        },
      ];
  return bird.animate([...frames, { transform: to }], {
    duration: (back ? duration.base : duration.slow + duration.quick) * 1000,
    delay: back ? 0 : Math.abs(i) * stagger * 650,
    fill: "backwards",
  });
}

/** The deck automatically waits for finite document animations. */
export function Flight() {
  const flock = useRef<SVGGElement>(null);
  const { clicks, isActive, renderContext } = useSlide();
  const mode = useMotionMode();
  const previous = useRef(-1);
  const visible = useRef<string[]>([]);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = clicks;
    const starts = visible.current;
    visible.current = [];
    if (
      !flock.current ||
      mode === "instant" ||
      !shouldTweenStep(from, clicks, isActive, renderContext)
    )
      return;
    const nodes = Array.from(flock.current.children);
    const animations = nodes.map((bird, index) => {
      const i = index - 6;
      return fly(bird, i, starts[index] ?? pose(i, from), pose(i, clicks), clicks < from);
    });
    return () => {
      // React may already have written the next resting transform under the effects.
      visible.current = nodes.map((bird, index) =>
        animations[index]?.playState === "finished"
          ? pose(index - 6, clicks)
          : getComputedStyle(bird).transform,
      );
      for (const animation of animations) animation.cancel();
    };
  }, [clicks, mode, isActive, renderContext]);
  return (
    <svg viewBox="0 0 1500 660" role="img" aria-label="A flock in flight">
      <g ref={flock}>
        {birds.map((i) => (
          <g key={i} style={{ transform: pose(i, clicks) }}>
            <path
              d="M-52 -27 L55 0 L-25 5 Z"
              fill={i ? "var(--gallery-accent)" : "var(--gallery-warm)"}
            />
            <path d="M-25 5 L55 0 L-44 27 Z" fill="var(--gallery-ink)" />
          </g>
        ))}
      </g>
    </svg>
  );
}
