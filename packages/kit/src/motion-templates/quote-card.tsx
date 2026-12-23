import { duration, ease, SplitText, stagger } from "@react-decks/motion";
import { useLayoutEffect, useRef } from "react";
import { ink } from "../theme/theme";
import type { TemplateProps } from "./motion-template-props";
import styles from "./quote-card.module.css";
import { useTemplateMotion } from "./use-template-motion";

export function QuoteCard({ quote, source, at = 0, accent = "cyan" }: TemplateProps<"quote-card">) {
  if (!Number.isSafeInteger(at) || at < 0) throw new Error(`quote-card: invalid at ${at}`);
  if (!quote.trim()) throw new Error(`quote-card: invalid quote ${JSON.stringify(quote)}`);
  if (!source.trim()) throw new Error(`quote-card: invalid source ${JSON.stringify(source)}`);

  const marks = useRef<SVGSVGElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const credit = useRef<HTMLElement>(null);
  const split = useRef<SplitText | null>(null);
  const layout = (
    <figure className={styles.card}>
      <svg ref={marks} viewBox="0 0 90 52" aria-hidden="true" stroke={ink(accent, 3)} fill="none">
        <path pathLength="1" strokeDasharray="1" d="M35 6 C19 12 9 26 10 44 L30 44" />
        <path pathLength="1" strokeDasharray="1" d="M76 6 C60 12 50 26 51 44 L71 44" />
      </svg>
      <blockquote>
        <h2 ref={heading}>{quote}</h2>
      </blockquote>
      <figcaption className="od-body" ref={credit}>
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
    tl.fromTo(
      marks.current.children,
      { strokeDashoffset: 1 },
      { strokeDashoffset: 0, duration: duration.slow, stagger, ease: ease.land },
    );
    tl.fromTo(
      heading.current,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: duration.base, ease: ease.heavy },
      duration.quick,
    );
    // Leave a breath between groups of words, even in scripts without spaces.
    const phrase = 3;
    const weight = (i: number) => i + phrase * Math.floor(i / phrase);
    const spread = duration.base + duration.quick;
    tl.fromTo(
      words,
      { clipPath: "inset(0% 0% 100% 0%)", opacity: 0 },
      {
        clipPath: "inset(0% 0% 0% 0%)",
        opacity: 1,
        duration: duration.base,
        ease: ease.heavy,
        stagger: (i) => (spread * weight(i)) / Math.max(1, weight(words.length - 1)),
      },
      duration.quick,
    );
    tl.fromTo(
      credit.current,
      { autoAlpha: 0, clipPath: "inset(0% 100% 0% 0%)", x: "-0.5em" },
      {
        autoAlpha: 1,
        clipPath: "inset(0% 0% 0% 0%)",
        x: 0,
        duration: duration.slow,
        ease: ease.land,
      },
      duration.quick + spread,
    );
  });
  return layout;
}
