/** Seek SVG outlines on the same click clock as other motion. */
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { MorphSVGPlugin } from "./plugins";
import { stepIndex } from "./stepped";
import { duration, ease } from "./tokens";
import { useTimeline } from "./use-timeline";

function hasDrawableSegment(d: string): boolean {
  return d.trim().length > 0 && MorphSVGPlugin.stringToRawPath(d).length > 0;
}

function beatOf(index: number, at: number): string {
  return `beat${index ? at + index - 1 : 0}`;
}

/**
 * Morph between successive SVG paths, cutting across empty outlines.
 * @throws For an empty path list or an invalid first click.
 */
export function ShapeMorph({ paths, at }: { paths: readonly string[]; at: number }): ReactNode {
  const { clicks } = useSlide();
  const ref = useRef<SVGPathElement>(null);
  const index = stepIndex(clicks, at, paths.length);
  const d = paths[index];
  if (d === undefined) throw new Error("ShapeMorph paths must contain at least one path, got []");
  const key = JSON.stringify(paths);
  const shown = useRef(index);
  useLayoutEffect(() => {
    shown.current = index;
  });
  const timeline = useTimeline(
    (tl, beat) => {
      const path = ref.current;
      if (!path) throw new Error("ShapeMorph path is missing");
      path.setAttribute("d", paths[0] ?? "");
      for (let n = 0; n < at; n++) beat(n);
      paths.slice(1).forEach((to, i) => {
        const from = paths[i] ?? "";
        if (hasDrawableSegment(from) && hasDrawableSegment(to)) {
          tl.fromTo(
            path,
            { attr: { d: from } },
            {
              morphSVG: to,
              duration: duration.slow,
              ease: ease.heavy,
              immediateRender: false,
              onReverseComplete: () => path.setAttribute("d", from),
            },
          );
        }
        beat(at + i);
      });
      // MorphSVG normalizes even a resting path to cubic curves. Outlines on either side of a
      // cut share a time, so the click says which one belongs there.
      tl.eventCallback("onUpdate", () => {
        const outline = paths[shown.current];
        if (outline !== undefined && tl.time() === tl.labels[beatOf(shown.current, at)])
          path.setAttribute("d", outline);
      });
    },
    [at, key],
  );
  useLayoutEffect(() => {
    // A cut moves no time, so the timeline sends no update.
    const tl = timeline.current;
    if (tl && tl.time() === tl.labels[beatOf(index, at)]) ref.current?.setAttribute("d", d);
  }, [at, d, index, timeline]);
  return <path ref={ref} />;
}
