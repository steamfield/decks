import { duration, ease, type gsap, SplitText } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { useLayoutEffect, useRef } from "react";
import { ink, theme } from "../theme/theme";
import { HUE_NAMES, type Hue } from "../theme/theme-resolve";
import type { TemplateProps } from "./motion-template-props";
import { riseWords } from "./rise-words";
import { useTemplateMotion } from "./use-template-motion";
import styles from "./word-swap.module.css";

/**
 * A sentence whose last phrase changes on each click. The lead lines rise through their masks;
 * the next phrase pushes the previous one through the same slot.
 * The last plate takes the accent; with the `palette` tone each plate before it takes the
 * next of the theme's hues, skipping the accent, and with `neutral` they take the muted surface.
 */
export function WordSwap({
  lead,
  words,
  tone = "palette",
  at = 0,
  accent = "cyan",
}: TemplateProps<"word-swap">) {
  if (!Number.isInteger(at) || at < 0)
    throw new Error(`word-swap at must be a nonnegative integer, got ${at}`);
  if (lead.length < 1 || lead.length > 2)
    throw new Error(`word-swap lead must have 1 or 2 lines, got ${JSON.stringify(lead)}`);
  if (words.length < 2 || words.length > 5)
    throw new Error(`word-swap words must have 2 to 5 phrases, got ${JSON.stringify(words)}`);
  for (const [prop, list, limit] of [
    ["lead", lead, 18],
    ["words", words, 16],
  ] as const)
    list.forEach((text, index) => {
      if (!text.trim())
        throw new Error(
          `word-swap ${prop}[${index}] must contain text, got ${JSON.stringify(text)}`,
        );
      if (text.length > limit)
        throw new Error(
          `word-swap ${prop}[${index}] must be at most ${limit} characters, got ${JSON.stringify(text)}`,
        );
    });
  const { clicks } = useSlide();
  // The phrase on the plate for this click; before `at` the heading is still hidden.
  const current = words[Math.min(Math.max(clicks - at, 0), words.length - 1)];
  const heading = useRef<HTMLHeadingElement>(null);
  const leads = useRef<HTMLSpanElement>(null);
  const leadWords = useRef<SplitText | null>(null);

  useLayoutEffect(() => {
    const root = heading.current;
    if (!root) return;
    const parts = SplitText.create(root.querySelectorAll(`.${styles.lead}`), {
      type: "words",
      mask: "words",
      tag: "span",
      aria: "none",
    });
    const chars = Array.from(root.querySelectorAll(`.${styles.word}`), (word) =>
      SplitText.create(word, { type: "chars", tag: "span", aria: "none" }),
    );
    leadWords.current = parts;
    return () => {
      parts.revert();
      for (const split of chars) split.revert();
      leadWords.current = null;
    };
  }, []);
  const last = words.length - 1;
  // Slate is the theme's grey, so the palette is the coloured hues in theme order. Every ramp's
  // step 3 is lighter than its step 1, which clears 3:1 on the canvas, so canvas-coloured letters
  // stay readable on any coloured plate.
  const hues = HUE_NAMES.filter((hue) => hue !== "slate" && hue !== accent);
  const hueOf = (index: number): Hue | undefined =>
    index === last ? accent : tone === "palette" ? hues[index % hues.length] : undefined;
  const plates = () => Array.from(heading.current?.querySelectorAll(`.${styles.plate}`) ?? []);

  function swap(index: number) {
    return (tl: gsap.core.Timeline) => {
      const stack = plates();
      const from = stack[index];
      const to = stack[index + 1];
      if (!from || !to) return;
      const start = tl.duration();
      const push = { duration: duration.slow, ease: ease.heavy };
      tl.fromTo(
        from,
        { yPercent: 0, opacity: 1 },
        { yPercent: -100, opacity: 0, immediateRender: false, ...push },
        start,
      );
      tl.fromTo(to, { yPercent: 100 }, { yPercent: 0, ...push }, start);
      tl.fromTo(
        to,
        { opacity: 0 },
        { opacity: 1, duration: duration.quick, ease: ease.draw },
        start,
      );
    };
  }

  useTemplateMotion(
    at,
    (tl) => {
      riseWords(tl, leads.current, leadWords.current?.words ?? [], 0);
      // The plate starts before the last lead word lands, so the sentence arrives in one move.
      tl.fromTo(
        plates()[0]?.children ?? [],
        { opacity: 0, clipPath: "inset(0% 100% 0% 0%)" },
        { opacity: 1, clipPath: "inset(0% 0% 0% 0%)", duration: duration.slow, ease: ease.heavy },
        duration.quick,
      );
    },
    words.slice(1).map((_, index) => swap(index)),
  );

  return (
    <h2 className={styles.swap} ref={heading} aria-label={`${lead.join(" ")} ${current}`}>
      <span className={styles.leads} ref={leads} aria-hidden="true">
        {Array.from(lead.entries(), ([index, line]) => (
          <span key={`${index}-${line}`} className={styles.lead}>
            {line}
          </span>
        ))}
      </span>
      <span className={styles.slot} aria-hidden="true">
        {Array.from(words.entries(), ([index, word]) => {
          const hue = hueOf(index);
          return (
            <span key={`${index}-${word}`} className={styles.plate}>
              <span
                className={styles.fill}
                style={{ backgroundColor: hue ? ink(hue, 3) : theme().surfaces.muted }}
              />
              <span
                className={styles.word}
                style={hue ? { color: theme().surfaces.canvas } : undefined}
              >
                {word}
              </span>
            </span>
          );
        })}
      </span>
    </h2>
  );
}
