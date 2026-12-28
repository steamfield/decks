import { registerSettleProbe, useSlide } from "@steamfield/decks";
import { useLiveCanvas } from "@steamfield/decks/motion";
import { useLayoutEffect } from "react";
import { inset, radius } from "../data/wheel";
import type { View } from "../scene/drawing";
import { still } from "../scene/still";
import { wheel } from "../scene/wheel";
import styles from "./Wheel.module.css";

interface WheelProps {
  view: View;
  description: string;
  /** One for each click. */
  captions?: string[];
}

/** A slide: its title and a caption on the left, the rolling wheel or its still on the right. */
export function Wheel({ view, description, captions }: WheelProps) {
  const { clicks, frontmatter } = useSlide();
  const { state, scene, ref } = useLiveCanvas(wheel);
  const pin = view === "ellipse" && clicks === 0 ? inset : radius;
  const caption = captions?.[clicks];
  useLayoutEffect(() => {
    if (!scene) return;
    scene.show(view, pin);
    return registerSettleProbe(scene.moving, "Moving the pin");
  }, [scene, view, pin]);
  return (
    <div className={styles.plate}>
      <div className={styles.words}>
        <h1>{String(frontmatter.title)}</h1>
        {caption && <p>{caption}</p>}
      </div>
      <div className={styles.dial} role="img" aria-label={description}>
        <img
          alt=""
          data-shown={state === "still"}
          src={`data:image/svg+xml,${encodeURIComponent(still(view, pin))}`}
        />
        <div ref={ref} aria-hidden="true" />
      </div>
    </div>
  );
}
