import { duration, ease, rise, SplitText, stagger } from "@react-decks/motion";
import { useLayoutEffect, useRef } from "react";
import { defaultAccent, ink } from "../theme/theme";
import { arrive } from "./arrive";
import type { TemplateProps } from "./motion-template-props";
import { riseWords } from "./rise-words";
import { slidePlane } from "./slide-plane";
import styles from "./title-reveal.module.css";
import { useTemplateMotion } from "./use-template-motion";

export function TitleReveal({
  title,
  subtitle,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"title-reveal">) {
  if (!Number.isInteger(at) || at < 0)
    throw new Error(`title-reveal at must be a nonnegative integer, got ${at}`);
  if (!title.trim())
    throw new Error(`title-reveal title must contain text, got ${JSON.stringify(title)}`);
  const figure = useRef<HTMLElement>(null);
  const headline = useRef<HTMLHeadingElement>(null);
  const rule = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLSpanElement>(null);
  const words = useRef<SplitText | null>(null);
  useLayoutEffect(() => {
    if (!headline.current) return;
    const split = SplitText.create(headline.current, { type: "words", mask: "words", tag: "span" });
    words.current = split;
    return () => {
      split.revert();
      words.current = null;
    };
  }, []);
  const layout = (
    <figure className={styles.figure} ref={figure} style={{ color: ink(accent, 3) }}>
      <h2 data-deck-part="title" ref={headline}>
        {title}
      </h2>
      {subtitle && (
        <>
          <div data-deck-part="rule" className={styles.rule} ref={rule} aria-hidden="true" />
          <figcaption data-deck-part="support" className="od-body">
            <span ref={caption}>{subtitle}</span>
          </figcaption>
        </>
      )}
    </figure>
  );
  useTemplateMotion(at, (tl) => {
    tl.fromTo(
      figure.current,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: duration.base, ease: ease.heavy },
      0,
    );
    slidePlane(tl, figure.current, 0);
    arrive(tl, figure.current, 0);
    const last = riseWords(tl, headline.current, words.current?.words ?? [], 0);
    if (rule.current)
      tl.fromTo(
        rule.current,
        { scaleX: 0 },
        { scaleX: 1, duration: duration.slow, ease: ease.heavy },
        last + duration.quick,
      );
    if (caption.current)
      tl.fromTo(
        caption.current,
        { yPercent: rise.clear },
        { yPercent: 0, duration: duration.slow, ease: ease.land },
        last + duration.quick + stagger,
      );
  });
  return layout;
}
