import { duration, ease, SplitText, stagger } from "@react-decks/motion";
import { useLayoutEffect, useRef } from "react";
import { defaultAccent, ink, theme } from "../theme/theme";
import { arrive } from "./arrive";
import type { TemplateProps } from "./motion-template-props";
import { riseWords } from "./rise-words";
import styles from "./section-wipe.module.css";
import { slidePlane } from "./slide-plane";
import { useTemplateMotion } from "./use-template-motion";

export function SectionWipe({
  number,
  title,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"section-wipe">) {
  if (!Number.isSafeInteger(at) || at < 0) throw new Error(`section-wipe: invalid at ${at}`);
  if (!number.trim()) throw new Error(`section-wipe: invalid number ${JSON.stringify(number)}`);
  if (!title.trim()) throw new Error(`section-wipe: invalid title ${JSON.stringify(title)}`);
  const section = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const numeral = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const splits = useRef<SplitText[]>([]);
  useLayoutEffect(() => {
    // The heading takes the label SplitText gives it; the numeral is a plain block, which may not
    // carry a name, so its words stay readable instead.
    const parts = (
      [
        [numeral.current, "none"],
        [heading.current, "auto"],
      ] as const
    ).flatMap(([part, aria]) =>
      part ? [SplitText.create(part, { type: "words", mask: "words", tag: "span", aria })] : [],
    );
    splits.current = parts;
    return () => {
      for (const split of parts) split.revert();
      splits.current = [];
    };
  }, []);
  const layout = (
    <div
      ref={section}
      className={`od-body ${styles.section}`}
      style={{ "--accent": ink(accent, 3) }}
    >
      <div
        data-deck-part="rule"
        ref={panel}
        aria-hidden="true"
        className={styles.panel}
        style={{ backgroundColor: ink(accent, 3) }}
      />
      <div data-deck-part="label" className={styles.number} ref={numeral}>
        {number}
      </div>
      <h2 data-deck-part="title" ref={heading}>
        {title}
      </h2>
    </div>
  );
  useTemplateMotion(at, (tl) => {
    // A sheet of colour crosses the canvas and clears the far edge. The number rises through its
    // mask as the sheet starts to clear, and the title's words follow it up.
    const covered = "inset(0% 0% 0% 0%)";
    tl.fromTo(
      panel.current,
      { clipPath: "inset(0% 100% 0% 0%)" },
      { clipPath: covered, duration: duration.base, ease: ease.draw },
    );
    tl.fromTo(
      panel.current,
      { clipPath: covered },
      {
        clipPath: "inset(0% 0% 0% 100%)",
        duration: duration.slow,
        ease: ease.heavy,
        immediateRender: false,
      },
    );
    if (theme().look === "planes")
      tl.fromTo(
        section.current,
        { "--plane": 1 },
        { "--plane": 0, duration: 1 / 60 },
        duration.base,
      );
    slidePlane(tl, section.current, duration.slow, "--plane-2");
    // The sheet hides the slide at this moment, so what is under it is in place when it clears.
    arrive(tl, section.current, duration.base, "--deck-arrive", 1 / 60);
    arrive(tl, section.current, duration.slow, "--deck-arrive-late");
    const [digits, words] = splits.current;
    const parts = [
      [numeral.current, digits?.words ?? [], duration.base],
      [heading.current, words?.words ?? [], duration.base + stagger],
    ] as const;
    for (const [part, split, start] of parts) {
      tl.fromTo(
        part,
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: duration.base, ease: ease.heavy },
        start,
      );
      riseWords(tl, part, split, start);
    }
  });
  return layout;
}
