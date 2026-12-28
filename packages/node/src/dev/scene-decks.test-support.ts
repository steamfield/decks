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

/** How far the square is after so long. It starts again before it leaves the canvas, after 19 seconds. */
const squareAt = (seconds) => ${SQUARE.start} + (${SQUARE.speed} * seconds) % (WIDTH - ${SQUARE.start + SQUARE.size});

/** A red square crossing a white canvas: where it is depends on nothing but the time. */
function drawSquare(gl, seconds) {
  gl.disable(gl.SCISSOR_TEST);
  gl.clearColor(1, 1, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(squareAt(seconds), HEIGHT - ${SQUARE.top} - ${SQUARE.size}, ${SQUARE.size}, ${SQUARE.size});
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
export function Loose({ draw = drawSquare, file, busy, pausesForGood, clears, complains, warns, style }) {
  const canvas = useRef(null);
  const live = useLive();
  useEffect(() => {
    if (!live) return;
    const gl = canvas.current.getContext("webgl");
    if (!gl) return;
    let stop = () => {};
    let gone = false;
    if (complains) console.error("A texture is missing.");
    if (warns) console.warn("A texture was scaled down.");
    const start = () => { if (!gone) stop = loop((seconds) => draw(gl, seconds)); };
    if (file) fetch(file).then((response) => response.text()).then(start);
    else start();
    const pause = () => document.hidden && stop();
    if (pausesForGood) document.addEventListener("visibilitychange", pause);
    let again;
    const clear = () => {
      stop();
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      clearTimeout(again);
      again = setTimeout(start, 300);
    };
    if (clears) window.addEventListener("resize", clear);
    const idle = busy ? registerSettleProbe(() => true, "a scene that never rests") : () => {};
    return () => {
      gone = true;
      stop();
      idle();
      clearTimeout(again);
      window.removeEventListener("resize", clear);
      document.removeEventListener("visibilitychange", pause);
    };
  }, [live]);
  return <Canvas ref={canvas} style={{ ...full, boxSizing: "border-box", ...style }} />;
}

export const Black = (props) => <Loose draw={drawBlack} {...props} />;

/** Draws nothing for its first two seconds, and tells nobody. */
export const Late = () => (
  <Loose draw={(gl, seconds) => seconds > 2 && drawSquare(gl, seconds)} />
);

/** A block a quarter as wide as the canvas that is on the move for as long as the slide is up. */
export const Drifting = () => (
  <Loose draw={(gl, seconds) => {
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(1, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(15 * seconds, 0, WIDTH / 4, HEIGHT);
    gl.clearColor(0, 0.5, 0.5, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }} />
);

/** Two colours everywhere, however much of the canvas shows. */
export const Striped = () => (
  <Loose draw={(gl) => {
    for (let x = 0; x < WIDTH; x += 40) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x, 0, 40, HEIGHT);
      gl.clearColor(x % 80 ? 1 : 0, 0.5, 0.5, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }} />
);

/** Asks for a file on its click and for another a while later, and shows a bar for each. */
export function Orders() {
  const { clicks } = useSlide();
  const [bars, setBars] = useState(0);
  useEffect(() => {
    if (!clicks) return;
    let later;
    const order = () => fetch("model.txt").then(() => setBars((count) => count + 1));
    order().then(() => { later = setTimeout(order, 300); });
    return () => clearTimeout(later);
  }, [clicks]);
  return <div style={{ position: "absolute", left: 0, bottom: 0, height: 80, width: bars * 50 + "%", background: "teal" }} />;
}

/** Its code can't be loaded. */
export function Missing() {
  useEffect(() => { void import(/* @vite-ignore */ "./gone.js"); }, []);
  return null;
}

/** Loads its code when it is shown, as a scene in three.js does, and handles no failure. */
export function Imports(props) {
  const [Scene, setScene] = useState();
  const live = useLive();
  useEffect(() => {
    if (live) import("../late/late-scene").then((module) => setScene(() => module.LateScene));
  }, [live]);
  return Scene ? <Scene {...props} /> : null;
}

/** Shows something else when it can't open, can't draw in time or loses its context. */
export function Careful({ file, fails, logs, words, removes }) {
  const canvas = useRef(null);
  const live = useLive();
  const [state, setState] = useState("still");
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!live) return;
    setState("opening");
    let stop = () => {};
    let over = false;
    const fail = () => { over = true; stop(); setState("still"); setGone(true); };
    const late = setTimeout(() => setState((now) => (now === "opening" ? "late" : now)), 1000);
    const gl = canvas.current.getContext("webgl");
    canvas.current.addEventListener("webglcontextlost", fail);
    if (!gl || fails) {
      if (logs) console.error("The renderer could not start.");
      fail();
    } else {
      const ready = file ? fetch(file).then((response) => response.text()) : Promise.resolve();
      ready.then(() => {
        if (over) return;
        stop = loop((seconds) => { drawSquare(gl, seconds); if (!seconds) setState("live"); });
      });
    }
    return () => { over = true; stop(); clearTimeout(late); };
  }, [live]);
  return (
    <>
      {!(removes && gone) && <Canvas ref={canvas} style={{ ...full, opacity: state === "live" ? 1 : 0 }} />}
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
      context.fillRect(squareAt(seconds), ${SQUARE.top}, ${SQUARE.size}, ${SQUARE.size});
    });
  }, [live]);
  return <Canvas ref={canvas} />;
}

export function Measure() {
  useEffect(() => { document.createElement("canvas").getContext("2d").measureText("Title"); }, []);
  return <p>Title</p>;
}

export function Vanishes({ immediately }) {
  const live = useLive();
  const [gone, setGone] = useState(false);
  const canvas = useRef(null);
  useEffect(() => {
    if (!live || gone) return;
    function fail() {
      for (const detail of ["first", "again"])
        console.warn("Wheel stopped.", new Error("No pin\\n" + detail));
      setGone(true);
    }
    if (immediately) return fail();
    const ctx = canvas.current.getContext("2d");
    return loop((seconds) => {
      ctx.fillRect(0, 0, 100, 100);
      if (seconds > 0.25) fail();
    });
  }, [live, gone]);
  return gone ? <Artwork /> : <Canvas ref={canvas} />;
}

export function Clears() {
  const canvas = useRef(null);
  const live = useLive();
  useEffect(() => {
    if (!live) return;
    const ctx = canvas.current.getContext("2d");
    console.warn("A harmless warning");
    return loop((seconds) => {
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      if (seconds < 0.25 || seconds > 1.25) ctx.fillRect(0, 0, 100, 100);
      else if (seconds > 0.75) ctx.fillRect(0, 0, WIDTH, HEIGHT);
    });
  }, [live]);
  return <Canvas ref={canvas} />;
}

export function WrongLine() {
  const { clicks } = useSlide();
  const initial = useRef(clicks);
  return <>
    <Drifting />
    {initial.current !== clicks && <div style={{ ...full, top: 300, height: 7, background: "red" }} />}
  </>;
}

/** Draws half the canvas and leaves the rest clear. */
export const Half = () => (
  <Loose draw={(gl) => {
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, WIDTH / 2, HEIGHT);
    gl.clearColor(1, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }} />
);

/** A canvas of another kind for each click. */
export function Swaps({ kinds }) {
  const { clicks } = useSlide();
  return { "2d": <Flat />, webgl: <Loose />, none: null }[kinds[clicks]];
}

/** Changes a 3D canvas for a 2D one in another element, which joins the page before the first leaves. */
export function Apart() {
  const { clicks } = useSlide();
  return <><div>{clicks > 0 && <Flat />}</div><div>{clicks === 0 && <Loose />}</div></>;
}

/** Fails to render a while after it drew. */
export function Breaks() {
  const live = useLive();
  const [broken, setBroken] = useState(false);
  useEffect(() => (live ? loop((seconds) => seconds > 0.25 && setBroken(true)) : undefined), [live]);
  if (broken) throw new Error("The model is gone");
  return <Flat />;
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

/** A bar that may get stuck on the way to its second click. */
export function Bar({ stuck, interrupted }) {
  const { clicks } = useSlide();
  const canvas = useRef(null);
  const previous = useRef(clicks);
  const visitedStart = useRef(false);
  useEffect(() => {
    const context = canvas.current.getContext("2d");
    const arriving = clicks === 2 && previous.current !== clicks;
    previous.current = clicks;
    if (clicks === 0) visitedStart.current = true;
    const stops = arriving && (stuck || (interrupted && visitedStart.current));
    const paint = (progress) => {
      context.fillStyle = "white";
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = "teal";
      context.fillRect(0, 0, 200 + progress * 800, HEIGHT);
    };
    if (!arriving || stops) return paint(clicks === 2 && !stops ? 1 : 0);
    let done = false;
    const release = registerSettleProbe(() => !done, "bar moving");
    const stop = loop((seconds) => {
      done = seconds >= 1;
      paint(Math.min(seconds, 1));
    });
    return () => { stop(); release(); };
  }, [clicks]);
  return <Canvas ref={canvas} />;
}

export function Throws() {
  useEffect(() => { document.createElement("canvas").getContext("webgl"); }, []);
  throw new Error("No model to draw");
}
`;

const slides = {
  "loose on white": "---\nclicks: 1\n---\n<Loose />",
  "loose on artwork": "<Artwork />\n\n<Loose />",
  careful: "<Careful file='model.txt' />",
  "takes its canvas away": "<Careful removes />",
  "careful in words": "<Careful words />",
  "careful after logging": "<Careful logs />",
  "gives up": "<Careful fails />",
  black:
    "# A headline\n\n<svg width='200' height='200'><circle cx='100' cy='100' r='90' fill='teal' /></svg>\n\n<Black />",
  "black in a rounded card":
    "<div style={{ position: 'absolute', left: 200, top: 200, width: 800, height: 450, borderRadius: 60, overflow: 'hidden' }}><Black /></div>",
  "pauses for good": "<Loose pausesForGood />",
  "clears on a resize": "<Artwork />\n\n<Loose clears />",
  "2d": "<Flat />",
  loads: "<Loose file='model.txt' />",
  busy: "---\nclicks: 1\n---\n<Loose busy />\n\n<Step at={1}>One click in</Step>",
  "loads on a click": "---\nclicks: 1\n---\n<Loose />\n\n<Orders />",
  imports: "<Imports />",
  "chart and late": "<Chart />\n\n<Imports file='model.txt' />",
  "imports nothing": "<Missing />",
  "black with a border": "<Black style={{ border: '8px solid teal', background: 'orange' }} />",
  complains: "The deploy failed to start.\n\n<Loose complains />",
  "in a pill":
    "<div style={{ position: 'absolute', left: 100, top: 300, width: 1000, height: 160, borderRadius: 9999, overflow: 'hidden' }}><Striped /></div>",
  "chart and black": "<Black />\n\n<Chart />",
  lost: "<Lost />",
  throws: "<Throws />",
  "no canvas": "# Only words",
  stuck: "---\nclicks: 2\n---\n<Bar stuck />",
  arrives: "---\nclicks: 2\n---\n<Bar />",
  interrupted: "---\nclicks: 2\n---\n<Bar interrupted />",
  late: "---\nclicks: 2\n---\n<Late />",
  drifts: "---\nclicks: 2\n---\n<Drifting />",
  measures: "<Measure />",
  vanishes: "<Vanishes />",
  "fails opening": "<Vanishes immediately />",
  clears: "<Clears />",
  covered: "<Flat />\n\n<Artwork />",
  partial:
    "<Striped />\n\n<div style={{ position: 'absolute', inset: '0 50% 0 0', background: 'blue' }} />",
  "wrong line": "---\nclicks: 2\n---\n<WrongLine />",
  "chart and gone": "<Chart />\n\n<Careful fails removes />",
  "chart and lost": "<Chart />\n\n<Careful removes words />",
  "chart and never opened": "<Chart />\n\n<Vanishes immediately />",
  "3d then 2d apart": "---\nclicks: 1\n---\n<Apart />",
  "covered by a moving one": "<Loose />\n\n<div className='turns' />",
  "under a scrim":
    "<Flat />\n\n<div style={{ position: 'absolute', inset: 0, background: 'rgb(0 0 0 / 0.8)' }} />",
  "over a moving backdrop": "<div className='turns' />\n\n<Half />",
  "beside a loop": "---\nclicks: 2\n---\n<Striped />\n\n<div className='loops' />",
  warns: "<Loose warns />",
  "2d then 3d": "---\nclicks: 1\n---\n<Swaps kinds={['2d', 'webgl']} />",
  "3d then 2d": "---\nclicks: 1\n---\n<Swaps kinds={['webgl', '2d']} />",
  "nothing then 3d": "---\nclicks: 1\n---\n<Swaps kinds={['none', 'webgl']} />",
  breaks: "<Breaks />",
  fades: "<div className='fades'>\n\n# Fades\n\n<Artwork />\n\n<Loose />\n\n</div>",
} as const;

/** Click counts in deck order, as supplied by the CLI. */
export const sceneClicks = Object.values(slides).map((slide) =>
  Number(slide.match(/^clicks: (\d+)/m)?.[1] ?? 0),
);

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
      'import { Loose } from "../components/Scenes"; export const LateScene = (props) => <Loose {...props} />;',
    "styles/index.css": `body { background: white }
      .fades * { transition: all 1s linear }
      .turns { position: absolute; inset: -100%; animation: turn 4s linear infinite;
        background: conic-gradient(red, yellow, lime, aqua, blue, magenta, red) }
      @keyframes turn { to { rotate: 1turn } }
      .loops { position: absolute; top: 200px; width: 100px; height: 200px; background: black;
        animation: cross 7s linear infinite }
      @keyframes cross { to { translate: 1100px 0 } }`,
  };
}
