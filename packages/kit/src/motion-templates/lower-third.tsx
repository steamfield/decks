import { duration, ease } from "@react-decks/motion";
import { useRef } from "react";
import { defaultAccent, ink } from "../theme/theme";
import styles from "./lower-third.module.css";
import type { TemplateProps } from "./motion-template-props";
import { useTemplateMotion } from "./use-template-motion";

export function LowerThird({
  name,
  role,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"lower-third">) {
  if (!Number.isInteger(at) || at < 0)
    throw new Error(`lower-third at must be a nonnegative integer, got ${at}`);
  if (!name.trim())
    throw new Error(`lower-third name must contain text, got ${JSON.stringify(name)}`);
  if (!role.trim())
    throw new Error(`lower-third role must contain text, got ${JSON.stringify(role)}`);
  const figure = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const roleLine = useRef<HTMLParagraphElement>(null);
  const layout = (
    <figure className={styles.figure} ref={figure} style={{ color: ink(accent, 3) }}>
      <div ref={bar} className={styles.bar} aria-hidden="true" />
      <div className={styles.mask}>
        <h2>{name}</h2>
        <p className="od-body" ref={roleLine}>
          {role}
        </p>
      </div>
    </figure>
  );
  useTemplateMotion(at, (tl) => {
    const frame = 1 / 60;
    tl.fromTo(figure.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, 0);
    // One edge controls the plate aperture and the solid block covering the name.
    tl.fromTo(
      figure.current,
      { "--edge": "100%" },
      { "--edge": "0%", duration: duration.slow, ease: ease.heavy },
      0,
    );
    tl.fromTo(
      figure.current,
      { "--slab": 1 },
      { "--slab": 0, duration: duration.slow, ease: ease.draw },
      duration.quick,
    );
    tl.fromTo(
      bar.current,
      { scaleX: 0 },
      { scaleX: 1, duration: duration.slow, ease: ease.land },
      0,
    );
    tl.fromTo(
      roleLine.current,
      { yPercent: 100, clipPath: "inset(0% 0% 100% 0%)" },
      { yPercent: 0, clipPath: "inset(0% 0% 0% 0%)", duration: duration.slow, ease: ease.land },
      duration.base,
    );
  });
  return layout;
}
