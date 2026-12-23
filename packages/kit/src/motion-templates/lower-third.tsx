import { duration, ease, stagger } from "@react-decks/motion";
import { useRef } from "react";
import { ink } from "../theme/theme";
import styles from "./lower-third.module.css";
import type { TemplateProps } from "./motion-template-props";
import { useTemplateMotion } from "./use-template-motion";

export function LowerThird({ name, role, at = 0, accent = "cyan" }: TemplateProps<"lower-third">) {
  if (!Number.isInteger(at) || at < 0)
    throw new Error(`lower-third at must be a nonnegative integer, got ${at}`);
  if (!name.trim())
    throw new Error(`lower-third name must contain text, got ${JSON.stringify(name)}`);
  if (!role.trim())
    throw new Error(`lower-third role must contain text, got ${JSON.stringify(role)}`);
  const figure = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const nameLine = useRef<HTMLHeadingElement>(null);
  const roleLine = useRef<HTMLParagraphElement>(null);
  const layout = (
    <figure className={styles.figure} ref={figure} style={{ color: ink(accent, 3) }}>
      <div ref={bar} className={styles.bar} aria-hidden="true" />
      <div className={styles.mask}>
        <h2 ref={nameLine}>{name}</h2>
        <p className="od-body" ref={roleLine}>
          {role}
        </p>
      </div>
    </figure>
  );
  useTemplateMotion(at, (tl) => {
    const pull = { duration: duration.slow, ease: ease.heavy };
    const restingBar = 0.08;
    tl.fromTo(
      figure.current,
      { autoAlpha: 0, clipPath: "inset(0% 100% 0% 0%)" },
      { autoAlpha: 1, clipPath: "inset(0% 0% 0% 0%)", ...pull },
      0,
    );
    tl.fromTo(
      bar.current,
      { scaleX: 0 },
      { scaleX: 0.5, duration: duration.base, ease: ease.heavy },
      0,
    );
    tl.fromTo(nameLine.current, { x: "1em" }, { x: 0, ...pull }, stagger);
    tl.fromTo(
      roleLine.current,
      { x: "2em", clipPath: "inset(0% 100% 0% 0%)" },
      { x: 0, clipPath: "inset(0% 0% 0% 0%)", ...pull },
      duration.quick,
    );
    tl.to(bar.current, { scaleX: restingBar, ...pull }, duration.base);
  });
  return layout;
}
