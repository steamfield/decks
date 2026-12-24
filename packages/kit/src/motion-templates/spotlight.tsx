import { duration, ease } from "@react-decks/motion";
import { registerSettleProbe } from "@react-decks/runtime";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { defaultAccent, ink } from "../theme/theme";
import type { TemplateProps } from "./motion-template-props";
import styles from "./spotlight.module.css";
import { useTemplateMotion } from "./use-template-motion";

export function Spotlight({
  src,
  alt,
  x,
  y,
  label,
  at = 0,
  accent = defaultAccent(),
}: TemplateProps<"spotlight">) {
  if (!Number.isSafeInteger(at) || at < 0)
    throw new Error(`spotlight: at must be a non-negative whole number, got ${at}`);
  for (const [field, value] of Object.entries({ src, alt, label }))
    if (!value.trim())
      throw new Error(`spotlight: ${field} must contain text, got ${JSON.stringify(value)}`);
  for (const [field, value] of Object.entries({ x, y }))
    if (!Number.isFinite(value) || value < 0 || value > 1)
      throw new Error(`spotlight: ${field} must be between 0 and 1, got ${value}`);

  const photo = useRef<HTMLImageElement>(null);
  const [imageState, setImageState] = useState<"loading" | "ready" | "failed">("loading");
  const reported = useRef(false);
  useLayoutEffect(() => {
    const image = photo.current;
    if (!image) return;
    let waiting = true;
    const unregister = registerSettleProbe(() => waiting, "image load");
    function finish() {
      waiting = false;
      if (image?.naturalWidth) setImageState("ready");
      else {
        setImageState("failed");
        if (!reported.current) console.warn(`spotlight: could not load ${src}`);
        reported.current = true;
      }
    }
    image.addEventListener("load", finish);
    image.addEventListener("error", finish);
    if (image.complete) finish();
    return () => {
      unregister();
      image.removeEventListener("load", finish);
      image.removeEventListener("error", finish);
    };
  }, [src]);
  const layout = (
    <div
      className={styles.figure}
      style={{
        visibility: imageState === "loading" ? "hidden" : undefined,
        "--x": `${x * 100}%`,
        "--y": `${y * 100}%`,
        color: ink(accent, 3),
      }}
    >
      <div data-deck-part="media" className={styles.image}>
        <img ref={photo} src={src} alt={alt} />
        <div hidden={imageState !== "ready"}>
          <img className={styles.light} src={src} alt="" />
          <svg className={styles.ring} viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="48" fill="none" stroke="currentColor" strokeWidth="4" />
          </svg>
          <span className={styles.leader} aria-hidden="true" />
        </div>
      </div>
      <p hidden={imageState === "loading"} data-deck-part="caption" className={styles.caption}>
        <strong>{label}</strong>
      </p>
      {imageState !== "loading" && <SpotlightEntrance photo={photo} at={at} />}
    </div>
  );

  return layout;
}

function SpotlightEntrance({
  photo,
  at,
}: {
  photo: RefObject<HTMLImageElement | null>;
  at: number;
}) {
  useTemplateMotion(at, (tl) => {
    const image = photo.current?.parentElement;
    const card = image?.parentElement;
    if (!image || !card) return;
    // The light comes up on the whole picture, then closes in on the point.
    tl.fromTo(
      card,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: duration.base, ease: ease.draw },
      0,
    );
    tl.fromTo(image, { scale: 0.93 }, { scale: 1, duration: duration.long, ease: ease.heavy }, 0);
    tl.fromTo(
      image.querySelector("img[alt='']"),
      { "--aperture": "32em" },
      { "--aperture": "1.2em", duration: duration.long, ease: ease.heavy },
      0,
    );
    tl.fromTo(
      image.querySelector("circle"),
      { drawSVG: "0%" },
      { drawSVG: "100%", duration: duration.slow, ease: ease.heavy },
      duration.base,
    );
    tl.fromTo(
      image.querySelector("span"),
      { scaleX: 0 },
      { scaleX: 1, duration: duration.slow, ease: ease.land },
      duration.slow,
    );
    tl.fromTo(
      card.querySelector("strong"),
      { clipPath: "inset(-20% 100% -20% -10%)" },
      { clipPath: "inset(-20% -10% -20% -10%)", duration: duration.slow, ease: ease.land },
      duration.slow,
    );
  });
  return null;
}
