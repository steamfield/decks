/** A slide with the sky behind its words: the live one where it can run, and its still everywhere else. */
import { registerSettleProbe, useSlide } from "@steamfield/decks";
import { createLiveCanvas, gsap, useLiveCanvas } from "@steamfield/decks/motion";
import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";
import { airMass } from "../data/sky";
import { openSky } from "../scene/sky";
import { isState, viewOf } from "../scene/views";
import styles from "./Sky.module.css";

const STILLS = import.meta.glob<string>("../stills/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

const sky = createLiveCanvas({ name: "The sky", open: openSky });

function useSkyState() {
  const { no, clicks } = useSlide();
  const state = `${no}.${clicks}`;
  if (!isState(state)) throw new Error(`The sky has no view for slide ${no} at click ${clicks}.`);
  return state;
}

export function Sky({ describe, children }: { describe: string[]; children: ReactNode }) {
  const { clicks } = useSlide();
  const view = useSkyState();
  const { state, scene, ref } = useLiveCanvas(sky);

  useLayoutEffect(() => scene?.go(view), [scene, view]);
  useEffect(() => {
    if (scene) return registerSettleProbe(scene.moving, "the sky");
  }, [scene]);

  return (
    <div className={styles.sky}>
      <img
        className={styles.still}
        data-shown={state === "still"}
        src={STILLS[`../stills/${view.replace(".", "-")}.webp`]}
        alt={describe[clicks]}
      />
      <div className={styles.live} ref={ref} aria-hidden="true" />
      <div className={styles.words}>{children}</div>
    </div>
  );
}

/** Words for one click. */
export function Words({ at, place, children }: { at: number; place: string; children: ReactNode }) {
  const { clicks } = useSlide();
  return clicks === at ? <div className={`${styles.say} ${styles[place]}`}>{children}</div> : null;
}

/** A name at the foot of each third of the picture. */
export function Strips({ at, names }: { at: number; names: string[] }) {
  const { clicks } = useSlide();
  if (clicks !== at) return null;
  return (
    <div className={styles.strips}>
      {names.map((name) => (
        <p key={name}>{name}</p>
      ))}
    </div>
  );
}

const show = (bar: HTMLElement, elevation: number) => {
  const air = airMass(Math.max(0, elevation));
  bar.style.setProperty("--air", String(air));
  const label = bar.querySelector("output");
  if (label) label.textContent = `${air < 10 ? air.toFixed(1) : Math.round(air)}×`;
};

/** A bar as long as the air the sunlight crosses, which follows the sun while it sets. */
export function AirInTheWay() {
  const view = useSkyState();
  const { state, scene } = useLiveCanvas(sky);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return;
    if (!scene || state !== "live") return show(element, viewOf(view).sun);
    const follow = () => show(element, scene.sun());
    follow();
    gsap.ticker.add(follow);
    return () => gsap.ticker.remove(follow);
  }, [state, scene, view]);
  return (
    <div className={styles.air} ref={bar}>
      <p>
        <output /> the air of an overhead sun
      </p>
      <div className={styles.bar} />
    </div>
  );
}
