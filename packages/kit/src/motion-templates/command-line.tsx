import { duration, ease, SplitText, stagger } from "@react-decks/motion";
import { useLayoutEffect, useRef } from "react";
import { defaultAccent, ink } from "../theme/theme";
import styles from "./command-line.module.css";
import type { TemplateProps } from "./motion-template-props";
import { useTemplateMotion } from "./use-template-motion";

export function CommandLine({
  command,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"command-line">) {
  if (!Number.isInteger(at) || at < 0)
    throw new Error(`command-line at must be a nonnegative integer, got ${at}`);
  if (!command.trim())
    throw new Error(`command-line command must contain text, got ${JSON.stringify(command)}`);
  if (command.length > 48)
    throw new Error(
      `command-line command must be at most 48 characters, got ${JSON.stringify(command)}`,
    );
  const bar = useRef<HTMLDivElement>(null);
  const code = useRef<HTMLElement>(null);
  const split = useRef<SplitText | null>(null);
  useLayoutEffect(() => {
    if (!code.current) return;
    // A <code> may not carry a name, so the characters stay readable instead of being labelled.
    const chars = SplitText.create(code.current, { type: "chars", tag: "span", aria: "none" });
    split.current = chars;
    return () => {
      chars.revert();
      split.current = null;
    };
  }, []);
  const layout = (
    <div data-deck-part="panel" className={styles.bar} ref={bar}>
      <span className={styles.prompt} aria-hidden="true" style={{ color: ink(accent, 3) }}>
        $
      </span>
      <code ref={code}>{command}</code>
    </div>
  );
  useTemplateMotion(at, (tl) => {
    tl.fromTo(
      bar.current,
      { clipPath: "inset(0% 100% 0% 0%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: duration.slow, ease: ease.land },
      0,
    );
    const chars = split.current?.chars ?? [];
    // Pause at argument boundaries and break long flags into shorter runs.
    const burst = 6;
    let units = 0;
    const starts = chars.map((char, index) => {
      if (char.previousSibling?.nodeType === Node.TEXT_NODE) units += burst;
      else if (index % burst === 0 && index) units += burst / 2;
      return units++;
    });
    const unit = Math.min(stagger, duration.long / units);
    chars.forEach((char, index) => {
      const start = duration.quick + (starts[index] ?? 0) * unit;
      const end = duration.quick + (starts[index + 1] ?? units) * unit;
      tl.fromTo(
        char,
        { opacity: 0, clipPath: "inset(0% 100% 0% 0%)" },
        { opacity: 1, clipPath: "inset(0% -100% 0% 0%)", duration: unit, ease: ease.draw },
        start,
      );
      tl.set(char, { "--caret": 1 }, start);
      tl.set(char, { "--caret": 0 }, end);
    });
  });
  return layout;
}
