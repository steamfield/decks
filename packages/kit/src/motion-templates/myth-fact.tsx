import { duration, ease } from "@react-decks/motion";
import { useRef } from "react";
import { defaultAccent, ink } from "../theme/theme";
import { arrive } from "./arrive";
import type { TemplateProps } from "./motion-template-props";
import styles from "./myth-fact.module.css";
import { slidePlane } from "./slide-plane";
import { useTemplateMotion } from "./use-template-motion";

export function MythFact({
  myth,
  fact,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"myth-fact">) {
  if (!Number.isSafeInteger(at) || at < 0)
    throw new Error(`myth-fact: at must be a non-negative whole number, got ${at}`);
  for (const [field, value] of Object.entries({ myth, fact }))
    if (!value.trim())
      throw new Error(`myth-fact: ${field} must contain text, got ${JSON.stringify(value)}`);

  const statements = useRef<HTMLDivElement>(null);
  const claim = useRef<HTMLHeadingElement>(null);
  const strike = useRef<HTMLSpanElement>(null);
  const answer = useRef<HTMLHeadingElement>(null);
  const layout = (
    <div ref={statements} className={styles.statements} style={{ "--accent": ink(accent, 3) }}>
      <h2 data-deck-part="before" ref={claim}>
        <span ref={strike} className={styles.strike}>
          {myth}
        </span>
      </h2>
      <h2 data-deck-part="title" ref={answer}>
        <span className={styles.fact}>{fact}</span>
      </h2>
    </div>
  );

  const frame = 1 / 60;
  const lift = 35;
  // The mask opens past the line box, which accents and tails can cross.
  const hidden = { yPercent: lift, clipPath: "inset(-20% -100% 120% -100%)" };
  const shown = {
    yPercent: 0,
    clipPath: "inset(-20% -100% -20% -100%)",
    duration: duration.slow,
    ease: ease.land,
  };
  useTemplateMotion(
    at,
    (tl) => {
      tl.fromTo(claim.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, 0);
      tl.fromTo(claim.current, hidden, shown, 0);
    },
    [
      (tl) => {
        tl.fromTo(
          strike.current,
          { backgroundSize: "0% 0.06em", opacity: 1 },
          {
            backgroundSize: "100% 0.06em",
            opacity: 0.6,
            duration: duration.slow,
            ease: ease.heavy,
          },
        );
        const crossed = tl.duration();
        slidePlane(tl, statements.current, crossed);
        arrive(tl, statements.current, crossed);
        tl.fromTo(answer.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, crossed);
        tl.fromTo(answer.current, hidden, shown, crossed);
      },
    ],
  );
  return layout;
}
