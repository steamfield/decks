import { duration, ease } from "@react-decks/motion";
import { registerSettleProbe } from "@react-decks/runtime";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { defaultAccent, ink } from "../theme/theme";
import styles from "./logo-reveal.module.css";
import type { TemplateProps } from "./motion-template-props";
import { useTemplateMotion } from "./use-template-motion";

export function LogoReveal({
  src,
  alt,
  tagline,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"logo-reveal">) {
  if (!Number.isSafeInteger(at) || at < 0) throw new Error(`logo-reveal: invalid at ${at}`);
  if (typeof src !== "string" || !src.trim())
    throw new Error(`logo-reveal: invalid src ${JSON.stringify(src)}`);
  if (typeof alt !== "string" || !alt.trim())
    throw new Error(`logo-reveal: invalid alt ${JSON.stringify(alt)}`);

  const figure = useRef<HTMLElement>(null);
  const [image, setImage] = useState<"loading" | "ready" | "failed">("loading");
  useLayoutEffect(() => {
    if (image !== "loading") return;
    const img = figure.current?.querySelector("img");
    // A cached image can already have dimensions before the browser delivers its load event.
    if (img?.complete && img.naturalWidth > 0 && img.naturalHeight > 0) setImage("ready");
    return registerSettleProbe(() => true, "image load");
  }, [image]);

  function finishImage(img?: HTMLImageElement) {
    const ready = img && img.naturalWidth > 0 && img.naturalHeight > 0;
    if (!ready) console.warn(`logo-reveal: could not load ${src}`);
    // Position the timeline before the browser paints the newly loaded image.
    flushSync(() => setImage(ready ? "ready" : "failed"));
  }

  return (
    <figure
      ref={figure}
      className={styles.logo}
      aria-label={image === "failed" ? alt : undefined}
      style={{ visibility: image === "loading" ? "hidden" : undefined }}
    >
      {image !== "failed" && (
        <>
          <img
            src={src}
            alt={alt}
            onLoad={(event) => finishImage(event.currentTarget)}
            onError={() => finishImage()}
          />
          <hr data-deck-part="rule" style={{ backgroundColor: ink(accent, 3) }} />
        </>
      )}
      {tagline && (
        <p data-deck-part="support" className="od-body">
          {tagline}
        </p>
      )}
      {image !== "loading" && <LogoEntrance figure={figure} at={at} />}
    </figure>
  );
}

function LogoEntrance({ figure, at }: { figure: RefObject<HTMLElement | null>; at: number }) {
  useTemplateMotion(at, (tl) => {
    const card = figure.current;
    if (!card) return;
    const logo = card.querySelector("img");
    const rule = card.querySelector("hr");
    const tagline = card.querySelector("p");
    const frame = 1 / 60;
    tl.fromTo(card, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, 0);

    if (logo)
      tl.fromTo(
        logo,
        {
          rotationY: -90,
          transformPerspective: 1400,
          transformOrigin: "left center",
          clipPath: "inset(0% 100% 0% 0%)",
        },
        { rotationY: 0, clipPath: "inset(0% 0% 0% 0%)", duration: duration.long, ease: ease.heavy },
        0,
      );
    if (rule)
      tl.fromTo(
        rule,
        { scaleX: 0 },
        { scaleX: 1, duration: duration.slow, ease: ease.land },
        duration.base,
      );
    if (tagline)
      tl.fromTo(
        tagline,
        { yPercent: -60, clipPath: "inset(120% -10% -20% -10%)" },
        {
          yPercent: 0,
          clipPath: "inset(-20% -10% -20% -10%)",
          duration: duration.slow,
          ease: ease.heavy,
        },
        logo ? duration.base + duration.quick : 0,
      );
  });
  return null;
}
