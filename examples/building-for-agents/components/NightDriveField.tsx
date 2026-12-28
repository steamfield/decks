/** The night drive behind the cover and the closing slide: the live scene, or its still. */
import { useSlide } from "@steamfield/decks";
import { useLiveCanvas, useMotionMode } from "@steamfield/decks/motion";
import { useLayoutEffect } from "react";
import { nightDrive } from "../scene/live-night-drive";
import styles from "./NightDriveField.module.css";
import { NightDriveStill } from "./NightDriveStill";

/** Slides that have had their sunrise. PlayView unmounts distant slides, so they can't remember. */
const visited = new Set<string>();

/**
 * Fills the window behind a cover with the night drive. The sun rises on a slide's first visit, and
 * is up already on every visit after it.
 *
 * @param low - Puts the still's sun lower on the horizon. The live scene is the same on both slides.
 */
export function NightDriveField({ low = false }: { low?: boolean }) {
  const { id, isActive, isLeaving } = useSlide();
  const isVisit = useMotionMode() === "live" && isActive && !isLeaving;
  const { state, scene, ref } = useLiveCanvas(nightDrive);

  // Counted when the slide is left, so a visit whose scene never got to open is one too.
  useLayoutEffect(() => {
    if (isVisit)
      return () => {
        visited.add(id);
      };
  }, [id, isVisit]);
  useLayoutEffect(() => {
    if (!scene) return;
    if (visited.has(id)) scene.endSunrise();
    else scene.restart();
  }, [scene, id]);

  return (
    <div className={`sf-night ${styles["sf-night"]}${state === "live" ? " is-live" : ""}`}>
      <NightDriveStill shown={state === "still"} low={low} />
      <div ref={ref} className={styles["sf-night-canvas"]} aria-hidden="true" />
    </div>
  );
}
