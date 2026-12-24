import { duration, ease, type gsap } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { useRef } from "react";
import { defaultAccent, ink, theme } from "../theme/theme";
import type { TemplateProps } from "./motion-template-props";
import styles from "./process-flow.module.css";
import { useTemplateMotion } from "./use-template-motion";

/** Reveals a connected sequence, keeping the newest step in focus. */
export function ProcessFlow({
  steps,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"process-flow">) {
  if (!Number.isSafeInteger(at) || at < 0)
    throw new Error(`process-flow: at must be a non-negative whole number, got ${at}`);
  if (steps.length === 0 || steps.length > 5)
    throw new Error(`process-flow: steps must contain 1 to 5 entries, got ${steps.length}`);
  for (const [index, label] of steps.entries())
    if (!label.trim())
      throw new Error(
        `process-flow: steps[${index}] must contain text, got ${JSON.stringify(label)}`,
      );

  const { clicks } = useSlide();
  const current = Math.min(clicks - at, steps.length - 1);
  const { borders, data, text } = theme();
  const quiet = Math.max(0.6, Number(data["text-step-back"]));
  const lit = ink(accent, 3);
  const list = useRef<HTMLOListElement>(null);
  const layout = (
    <ol
      data-deck-part="items"
      ref={list}
      className={styles.flow}
      style={{ color: lit, "--lit": lit }}
    >
      {Array.from(steps.entries(), ([i, label]) => (
        <li
          data-deck-part="item"
          key={`step-${i + 1}`}
          aria-current={i === current ? "step" : undefined}
        >
          {i > 0 && <span data-deck-part="rule" className={styles.connector} aria-hidden="true" />}
          <div data-deck-part="panel" className={styles.box}>
            <span data-deck-part="marker" aria-hidden="true">
              {String(i + 1).padStart(2, "0")}
            </span>
            <strong data-deck-part="label">{label}</strong>
          </div>
        </li>
      ))}
    </ol>
  );

  const lightStep = (index: number) => (tl: gsap.core.Timeline) => {
    const item = list.current?.children[index];
    const box = item?.lastElementChild;
    if (!box) return;

    const start = tl.duration();
    const frame = 1 / 60;
    if (index > 0)
      tl.fromTo(
        item.firstElementChild,
        { scaleX: 0 },
        { scaleX: 1, duration: duration.base, ease: ease.heavy },
        start,
      );
    const pull = start + (index > 0 ? duration.quick : 0);
    tl.fromTo(box, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, pull);
    tl.fromTo(
      box,
      // The card slides out from the end of its connector, so its own edge leads.
      { xPercent: -100, clipPath: "inset(0 0% 0 100%)" },
      {
        xPercent: 0,
        clipPath: "inset(0 0% 0 0%)",
        duration: duration.slow,
        ease: ease.heavy,
      },
      pull,
    );
    tl.fromTo(
      box.children,
      { x: "-0.8em" },
      { x: 0, duration: duration.slow, ease: ease.land },
      pull + duration.quick,
    );
    const previous = item.previousElementSibling?.lastElementChild;
    if (previous) {
      const timing = { duration: duration.slow, ease: ease.heavy, immediateRender: false };
      tl.fromTo(previous, { color: lit }, { color: borders.axis, ...timing }, pull);
      tl.fromTo(
        previous.firstElementChild,
        { color: text.primary },
        { color: text.muted, ...timing },
        "<",
      );
      tl.fromTo(previous.lastElementChild, { opacity: 1 }, { opacity: quiet, ...timing }, pull);
    }
  };
  useTemplateMotion(
    at,
    lightStep(0),
    steps.slice(1).map((_, i) => lightStep(i + 1)),
  );
  return layout;
}
