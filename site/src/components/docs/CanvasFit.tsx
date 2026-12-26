import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { Poster } from "../../lib/player/example";
import type { StageController } from "../../lib/stage/controller";
import { DeckStage } from "../landing/DeckStage";

type Size = { width: number; height: number };
/** What the deck reports about its own frame: `--deck-scale`, `--deck-w` and `--deck-h`. */
type Fit = Size & { scale: number };

/** Windows a deck meets: the first three are rows of the guide's table, the last is a phone. */
const WINDOWS: (Size & { label: string })[] = [
  { label: "16:9", width: 1920, height: 1080 },
  { label: "4:3", width: 1600, height: 1200 },
  { label: "21:9", width: 2560, height: 1080 },
  { label: "Phone", width: 390, height: 844 },
];
const WIDTHS = { min: 320, max: 2560, step: 10 };

/** Reads the frame's own variables, or null before the deck has drawn it. */
function readFit(page: Document | null | undefined): Fit | null {
  const frame = page?.getElementById("deck-frame");
  if (!frame) return null;
  const read = (name: string) => Number.parseFloat(frame.style.getPropertyValue(name));
  const fit = {
    scale: read("--deck-scale"),
    width: read("--deck-w"),
    height: read("--deck-h"),
  };
  return Number.isFinite(fit.scale + fit.width + fit.height) ? fit : null;
}

/** The width and height of the box the window is drawn in, kept up to date. */
function useBox() {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Size | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setBox({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, box };
}

/**
 * A real deck in a window the reader resizes, with the scale and canvas size the deck worked out
 * for it. The window keeps its real pixel size, so the numbers are the ones a projector would
 * give, and is drawn smaller to fit the page.
 */
export function CanvasFit({ src, poster }: { src: string; poster: Poster }) {
  const name = useId();
  const [size, setSize] = useState<Size>(WINDOWS[0] as Size);
  const [fit, setFit] = useState<Fit | null>(null);
  const [failed, setFailed] = useState(false);
  const { ref, box } = useBox();
  const watching = useRef<MutationObserver>(undefined);
  useEffect(() => () => watching.current?.disconnect(), []);

  const start = (stage: StageController | null) => {
    if (!stage) return;
    stage
      .show(1, 0)
      .then(() => {
        const page = ref.current?.querySelector("iframe")?.contentDocument;
        const frame = page?.getElementById("deck-frame");
        if (!frame) throw new Error("The deck has no #deck-frame to read its scale from.");
        setFit(readFit(page));
        // The deck rewrites these on its frame each time its window changes size.
        watching.current = new MutationObserver(() => setFit(readFit(page)));
        watching.current.observe(frame, { attributes: true, attributeFilter: ["style"] });
      })
      .catch((error: unknown) => {
        // A stage that has gone away rejects what was waiting on it.
        if (!ref.current) return;
        console.error("The canvas tool cannot read its deck.", error);
        setFailed(true);
      });
  };

  const drawn = box ? Math.min(box.width / size.width, box.height / size.height) : 0;
  return (
    <div className="canvas-fit">
      <div className="canvas-fit-room" ref={ref}>
        <div
          className="canvas-fit-window"
          style={{ width: size.width, height: size.height, transform: `scale(${drawn})` }}
        >
          <DeckStage
            src={src}
            poster={poster}
            label={`A slide in a window ${size.width} by ${size.height} pixels`}
            sizes="(min-width: 1024px) 860px, 100vw"
            onController={start}
          />
        </div>
      </div>
      <div className="docs-tool-bar">
        <fieldset className="demo-options">
          <legend>window</legend>
          {WINDOWS.map(({ label, ...preset }) => (
            <label key={label}>
              <input
                type="radio"
                name={name}
                checked={preset.width === size.width && preset.height === size.height}
                onChange={() => setSize(preset)}
              />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <label className="docs-tool-slider">
          Window width
          <input
            type="range"
            {...WIDTHS}
            value={size.width}
            onChange={(event) => setSize({ ...size, width: Number(event.target.value) })}
          />
        </label>
      </div>
      {failed ? (
        <p role="alert" className="docs-tool-readout">
          The deck did not load. <a href={src}>Open it on its own page</a>
        </p>
      ) : (
        <dl className="docs-tool-readout" aria-live="polite">
          <div>
            <dt>Window</dt>
            <dd>
              {size.width} × {size.height}
            </dd>
          </div>
          <div>
            <dt>Scale</dt>
            <dd>{fit ? Number(fit.scale.toFixed(3)) : "…"}</dd>
          </div>
          <div>
            <dt>Canvas</dt>
            <dd>{fit ? `${Math.round(fit.width)} × ${Math.round(fit.height)}` : "…"}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
