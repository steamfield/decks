import { duration, ease } from "@react-decks/motion";
import { registerSettleProbe } from "@react-decks/runtime";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { arrive } from "./arrive";
import type { TemplateProps } from "./motion-template-props";
import styles from "./photo-reveal.module.css";
import { slidePlane } from "./slide-plane";
import { useTemplateMotion } from "./use-template-motion";

export function PhotoReveal({ src, alt, caption, credit, at = 0 }: TemplateProps<"photo-reveal">) {
  if (!Number.isSafeInteger(at) || at < 0) throw new Error(`photo-reveal: invalid at ${at}`);
  if (typeof src !== "string" || !src.trim())
    throw new Error(`photo-reveal: invalid src ${JSON.stringify(src)}`);
  if (typeof alt !== "string" || !alt.trim())
    throw new Error(`photo-reveal: invalid alt ${JSON.stringify(alt)}`);
  if (typeof caption !== "string" || !caption.trim())
    throw new Error(`photo-reveal: invalid caption ${JSON.stringify(caption)}`);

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
    if (!ready) console.warn(`photo-reveal: could not load ${src}`);
    // Position the timeline before the browser paints the newly loaded image.
    flushSync(() => setImage(ready ? "ready" : "failed"));
  }

  return (
    <figure
      ref={figure}
      className={styles.photo}
      aria-label={image === "failed" ? alt : undefined}
      style={{ visibility: image === "loading" ? "hidden" : undefined }}
    >
      {image !== "failed" && (
        <>
          <img
            data-deck-part="media"
            src={src}
            alt={alt}
            onLoad={(event) => finishImage(event.currentTarget)}
            onError={() => finishImage()}
          />
          <div className={styles.scrim} aria-hidden="true" />
        </>
      )}
      <div data-deck-part="caption" className={styles.caption}>
        <h2 data-deck-part="title">{caption}</h2>
        {credit && (
          <p data-deck-part="support" className="od-body">
            {credit}
          </p>
        )}
      </div>
      {image !== "loading" && <PhotoEntrance figure={figure} at={at} />}
    </figure>
  );
}

function PhotoEntrance({ figure, at }: { figure: RefObject<HTMLElement | null>; at: number }) {
  useTemplateMotion(at, (tl) => {
    const card = figure.current;
    if (!card) return;
    const image = card.querySelector("img");
    slidePlane(tl, card, duration.quick);
    arrive(tl, card, duration.quick);
    const scrim = card.querySelector('[aria-hidden="true"]');
    const credit = card.querySelector("p");
    const frame = 1 / 60;
    tl.fromTo(card, { autoAlpha: 0 }, { autoAlpha: 1, duration: frame }, 0);

    if (image) {
      // The frame and crop share a curve so the moving frame always stays inside the picture.
      const push = { duration: duration.long + duration.base, ease: ease.heavy };
      tl.fromTo(card, { clipPath: "inset(50% 8%)" }, { clipPath: "inset(0% 0%)", ...push }, 0);
      tl.fromTo(image, { scale: 0.9 }, { scale: 1, ...push }, 0);
    }
    if (scrim)
      tl.fromTo(
        scrim,
        { yPercent: 100 },
        { yPercent: 0, duration: duration.slow, ease: ease.land },
        duration.quick,
      );
    tl.fromTo(
      card.querySelector("h2"),
      { clipPath: "inset(-20% -10% 120% -10%)", yPercent: 35 },
      {
        clipPath: "inset(-20% -10% -20% -10%)",
        yPercent: 0,
        duration: duration.slow,
        ease: ease.land,
      },
      image ? duration.base + duration.quick : 0,
    );
    if (credit)
      tl.fromTo(
        credit,
        { clipPath: "inset(-20% -10% 120% -10%)", yPercent: 35 },
        {
          clipPath: "inset(-20% -10% -20% -10%)",
          yPercent: 0,
          duration: duration.slow,
          ease: ease.land,
        },
        duration.slow,
      );
  });
  return null;
}
