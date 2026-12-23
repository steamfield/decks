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

/** The deck automatically waits for finite document animations. */
export function Flight() {
  const flock = useRef<SVGGElement>(null);
  const { clicks, isActive, renderContext } = useSlide();
  const mode = useMotionMode();
  const previous = useRef(-1);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = clicks;
    if (
      !flock.current ||
      mode === "instant" ||
      !shouldTweenStep(from, clicks, isActive, renderContext)
    )
      return;
    const easing = getComputedStyle(flock.current).getPropertyValue("--deck-ease-settle");
    const animations = Array.from(flock.current.children, (bird, index) => {
      const i = index - 6;
      const back = clicks < from;
      return bird.animate(
        [
          { transform: pose(i, from) },
          {
            transform:
              pose(i, (from + clicks) / 2) +
              ` translateY(${(Math.abs(i) - 6) * 12}px) rotate(-18deg) scale(1.24)`,
            offset: 0.46,
          },
          { transform: pose(i, clicks) },
        ],
        {
          duration: (back ? duration.base : duration.slow) * 1000,
          delay: back ? 0 : Math.abs(i) * stagger * 500,
          fill: "backwards",
          easing,
        },
      );
    });
    return () => {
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
