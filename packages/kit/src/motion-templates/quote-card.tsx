import { duration, ease, SplitText, stagger } from "@react-decks/motion";
import { useLayoutEffect, useRef } from "react";
import { defaultAccent, ink } from "../theme/theme";
import { arrive } from "./arrive";
import type { TemplateProps } from "./motion-template-props";
import styles from "./quote-card.module.css";
import { slidePlane } from "./slide-plane";
import { useTemplateMotion } from "./use-template-motion";

export function QuoteCard({
  quote,
  source,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"quote-card">) {
  if (!Number.isSafeInteger(at) || at < 0) throw new Error(`quote-card: invalid at ${at}`);
  if (!quote.trim()) throw new Error(`quote-card: invalid quote ${JSON.stringify(quote)}`);
  if (!source.trim()) throw new Error(`quote-card: invalid source ${JSON.stringify(source)}`);

  const card = useRef<HTMLElement>(null);
  const marks = useRef<SVGSVGElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const credit = useRef<HTMLElement>(null);
  const split = useRef<SplitText | null>(null);
  const layout = (
    <figure className={styles.card} ref={card} style={{ "--accent": ink(accent, 3) }}>
      <svg
        data-deck-part="mark"
        ref={marks}
        viewBox="0 0 90 52"
        aria-hidden="true"
        stroke={ink(accent, 3)}
        fill="none"
      >
        <path pathLength="1" strokeDasharray="1" d="M35 6 C19 12 9 26 10 44 L30 44" />
        <path pathLength="1" strokeDasharray="1" d="M76 6 C60 12 50 26 51 44 L71 44" />
      </svg>
      <blockquote>
        <h2 data-deck-part="title" ref={heading}>
          {quote}
        </h2>
      </blockquote>
      <figcaption data-deck-part="support" className="od-body" ref={credit}>
        {source}
      </figcaption>
    </figure>
  );
  useLayoutEffect(() => {
    if (!heading.current) return;
    const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });
    const words = SplitText.create(heading.current, {
      type: "words",
      tag: "span",
      // SplitText consumes these boundaries without adding visible spaces in scripts such as Japanese.
      prepareText: (text) =>
        Array.from(segmenter.segment(text), ({ segment }) => segment).join("\u200b"),
      wordDelimiter: { delimiter: "\u200b", replaceWith: "" },
    });
    split.current = words;
    return () => words.revert();
  }, []);
  useTemplateMotion(at, (tl) => {
    const words = split.current?.words;
    if (!words || !marks.current) return;
    slidePlane(tl, card.current, 0);
    slidePlane(tl, card.current, duration.base, "--plane-2");
    tl.fromTo(
      marks.current.children,
      { strokeDashoffset: 1 },
      { strokeDashoffset: 0, duration: duration.slow, stagger, ease: ease.land },
    );
    arrive(tl, card.current, 0);
    arrive(tl, card.current, duration.base, "--deck-arrive-late");
    const frame = 1 / 60;
    tl.fromTo(heading.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, duration.quick);

    // Punctuation lands with the preceding word. Only the next word takes the pause.
    const run = 4;
    const pause = 3;
    let length = 0;
    let time = 0;
    let breathe = false;
    const starts = words.map((word) => {
      const text = word.textContent.trim();
      if (!text) return time;
      if (/^\p{P}+$/u.test(text)) {
        breathe = true;
        return time;
      }
      if (length) time += breathe ? 1 + pause : 1;
      length = breathe ? 1 : length + 1;
      breathe = length >= run && text.length > 3;
      return time;
    });
    const spread = duration.base + duration.quick;
    const unit = spread / Math.max(1, time);
    const delay = (index: number) => (starts[index] ?? 0) * unit;
    // The masks open past the line box, which accents and tails can cross, and a full stop is wider than its own tight box.
    tl.fromTo(
      words,
      { clipPath: "inset(-20% -1em 120% -1em)" },
      {
        clipPath: "inset(-20% -1em -20% -1em)",
        duration: duration.base,
        ease: ease.heavy,
        stagger: delay,
      },
      duration.quick,
    );
    const source = duration.quick + spread;
    tl.fromTo(credit.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, source);
    tl.fromTo(
      credit.current,
      { clipPath: "inset(0% 100% 0% 0%)", x: "-0.5em" },
      { clipPath: "inset(0% 0% 0% 0%)", x: 0, duration: duration.slow, ease: ease.land },
      source,
    );
  });
  return layout;
}
