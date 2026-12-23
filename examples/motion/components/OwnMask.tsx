/** The departure board's companion clock, built from masked words. */
import { duration, ease, rise, SplitText, useTimeline } from "@steamfield/decks/motion";
import { useRef } from "react";

/** Swap the two sailings' departure times on the first click. */
export function OwnMask() {
  const clock = useRef<HTMLDivElement>(null);
  useTimeline((tl, beat) => {
    beat(0);
    if (!clock.current) return;
    const split = SplitText.create(Array.from(clock.current.children), {
      type: "words",
      mask: "words",
    });
    tl.to(split.words.slice(0, 1), {
      yPercent: -rise.clear,
      duration: duration.base,
      ease: ease.heavy,
    });
    tl.fromTo(
      split.words.slice(1),
      { yPercent: rise.clear },
      { yPercent: 0, duration: duration.slow, ease: ease.land },
      duration.quick,
    );
    beat(1);
    return () => split.revert();
  });
  return (
    <div
      ref={clock}
      style={{
        display: "grid",
        marginTop: 44,
        color: "var(--gallery-warm)",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <span style={{ gridArea: "1/1" }}>07:15</span>
      <span style={{ gridArea: "1/1" }}>08:40</span>
    </div>
  );
}
