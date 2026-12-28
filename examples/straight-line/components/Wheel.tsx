import { registerSettleProbe, useSlide } from "@steamfield/decks";
import { useLiveCanvas } from "@steamfield/decks/motion";
import { useLayoutEffect } from "react";
import { inset, radius, ring } from "../data/wheel";
import { wheel } from "../scene/wheel";
import { still } from "../scripts/still";
import styles from "./Wheel.module.css";

export function Wheel({ description, caption }: { description: string; caption?: string }) {
  const { no, clicks, frontmatter } = useSlide();
  const { state, scene, ref } = useLiveCanvas(wheel);
  const pin = no === 4 && !clicks ? inset : radius;
  const explanation =
    no === 4
      ? clicks
        ? "At the rim, the ellipse flattens into a straight line."
        : "Halfway along the spoke, the pin traces an ellipse."
      : caption;
  useLayoutEffect(() => {
    if (!scene) return;
    scene.show(no, pin);
    return registerSettleProbe(scene.moving, "Moving the pin");
  }, [scene, no, pin]);
  return (
    <div className={styles.plate}>
      <div className={styles.words}>
        <h1>{String(frontmatter.title)}</h1>
        {explanation && <p>{explanation}</p>}
      </div>
      <small>
        Rolling model　·　Ring to wheel　{ring / radius}∶{radius / radius}
      </small>
      <div className={styles.dial} role="img" aria-label={description}>
        <img
          alt=""
          data-shown={state === "still"}
          src={`data:image/svg+xml,${encodeURIComponent(still(no, pin))}`}
        />
        <div ref={ref} aria-hidden="true" />
      </div>
    </div>
  );
}
