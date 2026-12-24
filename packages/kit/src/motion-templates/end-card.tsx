import { duration, ease, SplitText, stagger } from "@react-decks/motion";
import { useLayoutEffect, useRef } from "react";
import { defaultAccent, ink } from "../theme/theme";
import { arrive } from "./arrive";
import styles from "./end-card.module.css";
import type { TemplateProps } from "./motion-template-props";
import { riseWords } from "./rise-words";
import { slidePlane } from "./slide-plane";
import { useTemplateMotion } from "./use-template-motion";

export function EndCard({
  title,
  link,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"end-card">) {
  if (!Number.isSafeInteger(at) || at < 0) throw new Error(`end-card: invalid at ${at}`);
  if (!title.trim()) throw new Error(`end-card: invalid title ${JSON.stringify(title)}`);
  const card = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const rule = useRef<HTMLSpanElement>(null);
  const address = useRef<HTMLAnchorElement>(null);
  const words = useRef<SplitText | null>(null);
  const split = useRef<SplitText | null>(null);
  const layout = (
    <div className={styles.card} ref={card} style={{ "--lit": ink(accent, 3) }}>
      <h2 data-deck-part="title" ref={heading}>
        {title}
      </h2>
      <span
        data-deck-part="rule"
        className={styles.rule}
        aria-hidden="true"
        ref={rule}
        style={{ backgroundColor: ink(accent, 3) }}
      />
      {link && (
        <a data-deck-part="support" className="od-body" href={link} ref={address}>
          {link}
        </a>
      )}
    </div>
  );
  useLayoutEffect(() => {
    if (!heading.current) return;
    const parts = SplitText.create(heading.current, { type: "words", mask: "words", tag: "span" });
    words.current = parts;
    return () => {
      parts.revert();
      words.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    if (!address.current) return;
    const chars = SplitText.create(address.current, { type: "chars", tag: "span" });
    split.current = chars;
    return () => chars.revert();
  }, []);
  useTemplateMotion(at, (tl) => {
    slidePlane(tl, card.current, 0);
    arrive(tl, card.current, 0);
    tl.fromTo(
      heading.current,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: duration.base, ease: ease.heavy },
      0,
    );
    const last = riseWords(tl, heading.current, words.current?.words ?? [], 0);
    const reach =
      rule.current?.offsetWidth && address.current
        ? Math.max(1, address.current.offsetWidth / rule.current.offsetWidth)
        : 1;
    tl.fromTo(
      rule.current,
      { scaleX: 0 },
      { scaleX: reach, duration: duration.slow, ease: ease.heavy },
      last,
    );
    if (address.current && split.current) {
      tl.to(rule.current, { scaleX: 1, duration: duration.base, ease: ease.draw });
      const { chars } = split.current;
      tl.fromTo(
        address.current,
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: duration.base, ease: ease.heavy },
        duration.base + stagger,
      );
      tl.fromTo(
        chars,
        { opacity: 0, clipPath: "inset(0% 0% 100% 0%)" },
        {
          opacity: 1,
          clipPath: "inset(0% 0% 0% 0%)",
          duration: duration.base,
          stagger: {
            amount: Math.min(duration.base + duration.quick, stagger * (chars.length - 1)),
            ease: ease.heavy,
          },
          ease: ease.heavy,
        },
        duration.base + stagger,
      );
    }
  });
  return layout;
}
