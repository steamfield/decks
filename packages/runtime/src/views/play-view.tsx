import { type ReactElement, useEffect } from "react";
import { SlideFrame } from "../canvas/slide-frame";
import { useDeckContext, useDeckSelector } from "../hooks";
import { SlideHost } from "../slides/slide-host";
import { BlankScreen } from "./blank-screen";
import { ControlTray } from "./control-tray";
import { LaserPointer } from "./laser-pointer";
import "./play-view.css";

export function PlayView(): ReactElement {
  const { source, modules, store } = useDeckContext();
  const slide = useDeckSelector((state) => state.nav.slide);
  const leaving = useDeckSelector((state) => state.leaving?.slide);
  const hideTray = useDeckSelector((state) => state.embedded || state.bridge);
  useEffect(() => {
    // Mounted slides already requested their modules. An idle retry of a rejected
    // neighbour would race the fallback and the presenter's explicit retry.
    const initial = store.getState().nav.slide;
    const preload = () => {
      for (const { id, no } of source.manifest.slides) {
        if (Math.abs(no - initial) <= 1) continue;
        void modules
          .get(id)
          ?.load()
          .catch(() => {
            // SlideHost reports the failure if this slide is mounted.
          });
      }
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(preload);
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(preload, 0);
    return () => window.clearTimeout(id);
  }, [modules, source, store]);
  return (
    <div className="rd-play-view">
      <SlideFrame main>
        {source.manifest.slides
          .filter(({ no }) => no === leaving || Math.abs(no - slide) <= 1)
          .map(({ no }) => (
            <SlideHost key={no} no={no} context="slide" />
          ))}
        <LaserPointer />
      </SlideFrame>
      <BlankScreen />
      {!hideTray && <ControlTray />}
    </div>
  );
}
