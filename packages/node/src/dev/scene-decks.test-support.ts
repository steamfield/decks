/**
 * A deck of small scenes for the tools that look at a running canvas. They draw with `clear` and
 * `scissor` alone, so they run at full speed without a GPU.
 */

/** Canvas pixels a second, on a canvas 1280 wide, and where the square is at the start. */
export const SQUARE = { speed: 60, start: 20, top: 300, size: 80 } as const;

const scenes = `import { motionMode } from "@react-decks/motion";
import { registerSettleProbe, useSlide } from "@react-decks/runtime";
import { useEffect, useRef, useState } from "react";

const WIDTH = 1280;
const HEIGHT = 720;

/** A red square crossing a white canvas: where it is depends on nothing but the time. */
function drawSquare(gl, seconds) {
  gl.disable(gl.SCISSOR_TEST);
  gl.clearColor(1, 1, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(${SQUARE.start} + ${SQUARE.speed} * seconds, HEIGHT - ${SQUARE.top} - ${SQUARE.size}, ${SQUARE.size}, ${SQUARE.size});
  gl.clearColor(1, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
}

function drawBlack(gl) {
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
}

/** Calls draw every frame with the seconds since its first one, until the returned function runs. */
function loop(draw) {
  let first;
  let id = requestAnimationFrame(function frame(now) {
    first ??= now;
    draw((now - first) / 1000);
    id = requestAnimationFrame(frame);
  });
  return () => cancelAnimationFrame(id);
}

function useLive() {
  const { isActive, renderContext } = useSlide();
  return isActive && renderContext === "slide" && motionMode() === "live";
}

const full = { position: "absolute", inset: 0, width: "100%", height: "100%" };
const Canvas = (props) => <canvas width={WIDTH} height={HEIGHT} style={full} {...props} />;

export const Artwork = () => (
  <div style={{ ...full, background: "repeating-linear-gradient(45deg, #246 0 40px, #8ac 40px 80px)" }} />
);

/** Handles no failure at all. */
export function Loose({ draw = drawSquare, file, busy, pausesForGood }) {
  const canvas = useRef(null);
  const live = useLive();
  useEffect(() => {
    if (!live) return;
    const gl = canvas.current.getContext("webgl");
    if (!gl) return;
    let stop = () => {};
    let gone = false;
    const start = () => { if (!gone) stop = loop((seconds) => draw(gl, seconds)); };
    if (file) fetch(file).then((response) => response.text()).then(start);
    else start();
    const pause = () => document.hidden && stop();
    if (pausesForGood) document.addEventListener("visibilitychange", pause);
    const idle = busy ? registerSettleProbe(() => true, "a scene that never rests") : () => {};
    return () => {
      gone = true;
      stop();
      idle();
      document.removeEventListener("visibilitychange", pause);
    };
  }, [live]);
  return <Canvas ref={canvas} />;
}

export const Black = () => <Loose draw={drawBlack} />;

/** Loads its code when it is shown, as a scene in three.js does, and handles no failure. */
export function Imports() {
  const [Scene, setScene] = useState();
  const live = useLive();
  useEffect(() => {
    if (live) import("../late/late-scene").then((module) => setScene(() => module.LateScene));
  }, [live]);
  return Scene ? <Scene /> : null;
}

/** Shows something else when it can't open, can't draw in time or loses its context. */
export function Careful({ file, fails, logs, words }) {
  const canvas = useRef(null);
  const live = useLive();
  const [state, setState] = useState("still");
  useEffect(() => {
    if (!live) return;
    setState("opening");
    let stop = () => {};
    let gone = false;
    const fail = () => { gone = true; stop(); setState("still"); };
    const late = setTimeout(() => setState((now) => (now === "opening" ? "late" : now)), 1000);
    const gl = canvas.current.getContext("webgl");
    canvas.current.addEventListener("webglcontextlost", fail);
    if (!gl || fails) {
      if (logs) console.error("The renderer could not start.");
      fail();
    } else {
      const ready = file ? fetch(file).then((response) => response.text()) : Promise.resolve();
      ready.then(() => {
        if (gone) return;
        stop = loop((seconds) => { drawSquare(gl, seconds); if (!seconds) setState("live"); });
      });
    }
    return () => { gone = true; stop(); clearTimeout(late); };
  }, [live]);
  return (
    <>
      <Canvas ref={canvas} style={{ ...full, opacity: state === "live" ? 1 : 0 }} />
      {(state === "still" || state === "late") && (words ? <p>The square is not available here.</p> : <Artwork />)}
    </>
  );
}

/** A 2D canvas, which has no context to lose. */
export function Flat() {
  const canvas = useRef(null);
  const live = useLive();
  useEffect(() => {
    if (!live) return;
    const context = canvas.current.getContext("2d");
    return loop((seconds) => {
      context.fillStyle = "white";
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = "red";
      context.fillRect(${SQUARE.start} + ${SQUARE.speed} * seconds, ${SQUARE.top}, ${SQUARE.size}, ${SQUARE.size});
    });
  }, [live]);
  return <Canvas ref={canvas} />;
}

/** A chart on a small 2D canvas, drawn once. */
export function Chart() {
  const canvas = useRef(null);
  useEffect(() => {
    const context = canvas.current.getContext("2d");
    for (const [i, height] of [40, 90, 60].entries()) context.fillRect(20 + i * 50, 120 - height, 30, height);
  }, []);
  return <canvas ref={canvas} width={200} height={120} style={{ position: "absolute", left: 40, top: 40 }} />;
}

/** Opens a canvas whose context is already gone, and leaves it there. */
export const Lost = () => (
  <Loose draw={(gl) => gl.getExtension("WEBGL_lose_context")?.loseContext()} />
);

export function Throws() {
  useEffect(() => { document.createElement("canvas").getContext("webgl"); }, []);
  throw new Error("No model to draw");
}
`;

const slides = {
  "loose on white": "<Loose />",
  "loose on artwork": "<Artwork />\n\n<Loose />",
  careful: "<Careful file='model.txt' />",
  "careful in words": "<Careful words />",
  "careful after logging": "<Careful logs />",
  "gives up": "<Careful fails />",
  black:
    "# A headline\n\n<svg width='200' height='200'><circle cx='100' cy='100' r='90' fill='teal' /></svg>\n\n<Black />",
  "black in a rounded card":
    "<div style={{ position: 'absolute', left: 200, top: 200, width: 800, height: 450, borderRadius: 60, overflow: 'hidden' }}><Black /></div>",
  "pauses for good": "<Loose pausesForGood />",
  "2d": "<Flat />",
  loads: "<Loose file='model.txt' />",
  busy: "---\nclicks: 1\n---\n<Loose busy />\n\n<Step at={1}>One click in</Step>",
  imports: "<Imports />",
  "chart and black": "<Black />\n\n<Chart />",
  lost: "<Lost />",
  throws: "<Throws />",
  "no canvas": "# Only words",
  fades: "<div className='fades'>\n\n# Fades\n\n<Artwork />\n\n<Loose />\n\n</div>",
} as const;

export type SceneName = keyof typeof slides;

/** The slide number a scene is on. */
export const slideWith = (name: SceneName) => Object.keys(slides).indexOf(name) + 1;

/** The deck's files. A CLI test takes only the slides it needs, since each run builds them. */
export function sceneDeck(names: readonly SceneName[] = Object.keys(slides) as SceneName[]) {
  return {
    ...Object.fromEntries(
      names.map((name, i) => [
        // The first takes the place of the slide every fixture deck starts with.
        i
          ? `slides/${String(i + 1).padStart(2, "0")}-${name.replaceAll(" ", "-")}.mdx`
          : "slides/01-first.mdx",
        slides[name],
      ]),
    ),
    "public/model.txt": "a model",
    "components/Scenes.tsx": scenes,
    "late/late-scene.tsx":
      'import { Loose } from "../components/Scenes"; export const LateScene = () => <Loose />;',
    "styles/index.css": "body { background: white } .fades * { transition: all 1s linear }",
  };
}
