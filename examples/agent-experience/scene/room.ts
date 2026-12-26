/** A live room: the clock, moves from one state to the next, idle drift and the resolution. */
import { gsap } from "@steamfield/decks/motion";
import { drawHoles, drawSurface } from "./draw";
import { type MoveKind, moveBetween, type Pose, pose, sortSurface } from "./move";
import { createPacer } from "./pacer";
import { createRenderer } from "./renderer";
import { type Light, PAGE, type Scene } from "./scene";

/** Seconds each move takes, and the first sunrise of the talk. */
const SECONDS: Record<MoveKind, number> = { rise: 1.8, reshape: 1.5, walk: 2.2 };
const SUNRISE = 5.5;
/** A page that plays the deck in a frame covers it with a picture until the first state settles. */
const FRAMED = window.parent !== window;
/** What is left of a move when the speaker has already asked for the next one. */
const HURRY = 0.16;
/** How long the view keeps leaning toward a pointer that has stopped moving. */
const LEAN_SECONDS = 2.5;

export interface Room {
  /** Shows the room inside `host`, taking it from wherever it was. Returns a function that removes it. */
  attach(host: HTMLElement): () => void;
  /** Moves to `scene`. `key` names the state, so going back to the last one mid-move turns round. */
  show(key: string, scene: Scene): void;
  /** Replaces a state's measurements with no move. */
  restate(key: string, scene: Scene): void;
}

interface State {
  readonly key: string;
  readonly scene: Scene;
}

interface Move {
  readonly from?: State;
  readonly to: State;
  readonly kind: MoveKind;
  readonly progress: { t: number };
  readonly tween: gsap.core.Tween;
  turned: boolean;
}

/**
 * @param onLost - Called once if the browser takes the graphics context away or cannot keep up.
 * @throws {Error} when WebGL2 or the shader is unavailable, with the driver's message.
 */
export function openRoom(onLost: (cause: Error) => void): Room {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  canvas.tabIndex = -1;
  const renderer = createRenderer(canvas);
  const pacer = createPacer(onLost);
  let host: HTMLElement | undefined;
  let current: State | undefined;
  let move: Move | undefined;
  let next: State | undefined;
  let resting: Pose | undefined;
  const lean = { x: 0, y: 0, toX: 0, toY: 0, until: 0 };

  canvas.addEventListener("webglcontextlost", () => {
    onLost(new Error("The browser took the room's graphics context away."));
  });

  function frame(time: number, elapsed: number) {
    const now = move ? pose(move.from?.scene, move.to.scene, move.kind, move.progress.t) : resting;
    if (!host || !now) return;
    if (move) renderer.holes((context) => drawHoles(context, now));
    const width = Math.max(PAGE.width, (canvas.width / canvas.height) * PAGE.height);
    const height = (width * canvas.height) / canvas.width;
    renderer.render(drift(now, time), {
      view: { width, left: (width - PAGE.width) / 2, top: (height - PAGE.height) / 2 },
      seconds: time,
      grain: 1,
    });
    if (pacer.frame(elapsed)) fit();
  }

  /** The sun and the viewer are never quite still, and the view leans toward a moving pointer. */
  function drift(now: Pose, time: number): Pose {
    if (time > lean.until) {
      lean.toX = 0;
      lean.toY = 0;
    }
    lean.x += (lean.toX - lean.x) * 0.05;
    lean.y += (lean.toY - lean.y) * 0.05;
    const { eye, sun } = now.light;
    const passing = 0.5 + 0.5 * Math.sin(time * 0.23) * Math.sin(time * 0.141 + 2);
    const clouded = (hour: Light) => ({ ...hour, sunlight: hour.sunlight * (0.9 + 0.2 * passing) });
    const [left, right] = now.hours;
    return {
      ...now,
      hours: [clouded(left), clouded(right)],
      light: {
        ...now.light,
        sun: [sun[0] + 0.055 * Math.sin(time * 0.21), sun[1] + 0.022 * Math.sin(time * 0.16 + 1)],
        eye: [
          eye[0] + 70 * Math.sin(time * 0.17) + 150 * lean.x,
          eye[1] + 12 * Math.sin(time * 0.13) + 60 * lean.y,
        ],
      },
    };
  }

  function start(to: State) {
    const kind = moveBetween(current?.scene, to.scene);
    paintWords(current?.scene, to.scene, kind);
    const progress = { t: 0 };
    const tween = gsap.to(progress, {
      t: 1,
      duration: kind === "rise" && to.scene.sunrise && !FRAMED ? SUNRISE : SECONDS[kind],
      ease: "none",
      onComplete: () => finish(to),
      onReverseComplete: () => finish(move?.from ?? to),
    });
    move = { from: current, to, kind, progress, tween, turned: false };
    resting = undefined;
  }

  function finish(at: State) {
    move = undefined;
    rest(at);
    if (next) {
      const to = next;
      next = undefined;
      start(to);
    }
  }

  function rest(at: State) {
    current = at;
    resting = pose(undefined, at.scene, "rise", 1);
    const holes = resting;
    renderer.holes((context) => drawHoles(context, holes));
    paintWords(undefined, at.scene, "rise");
  }

  function paintWords(from: Scene | undefined, to: Scene, kind: MoveKind) {
    const surface = sortSurface(from, to, kind);
    for (const sheet of ["staying", "leaving", "arriving"] as const)
      renderer.words(sheet, (context) => drawSurface(context, surface[sheet]));
  }

  function show(key: string, scene: Scene) {
    const state = { key, scene };
    if (!move) {
      if (current?.key === key) rest(state);
      else start(state);
      return;
    }
    const heading = move.turned ? move.from : move.to;
    const other = move.turned ? move.to : move.from;
    if (key === heading?.key) {
      next = undefined;
      return;
    }
    if (key === other?.key) {
      next = undefined;
      move.turned = !move.turned;
      move.tween.timeScale(1).reversed(move.turned);
      return;
    }
    next = state;
    const left = move.turned ? move.progress.t : 1 - move.progress.t;
    move.tween.timeScale(Math.max(1, (left * move.tween.duration()) / HURRY));
  }

  function restate(key: string, scene: Scene) {
    const state = { key, scene };
    if (next?.key === key) next = state;
    else if (move) {
      if (key !== move.to.key && key !== move.from?.key) return;
      move.tween.kill();
      move = undefined;
      rest(state);
    } else if (current?.key === key) rest(state);
  }

  function fit() {
    if (!host) return;
    const box = host.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    const width = Math.round(pacer.width(box.width * window.devicePixelRatio));
    canvas.width = width;
    canvas.height = Math.round((width * box.height) / box.width);
  }

  const look = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    lean.toX = (event.clientX / window.innerWidth) * 2 - 1;
    lean.toY = (event.clientY / window.innerHeight) * 2 - 1;
    lean.until = gsap.ticker.time + LEAN_SECONDS;
  };
  const resized = new ResizeObserver(fit);

  return {
    attach(to) {
      if (!host) {
        gsap.ticker.add(frame);
        window.addEventListener("pointermove", look);
      }
      resized.disconnect();
      host = to;
      host.append(canvas);
      fit();
      resized.observe(host);
      return () => {
        // The next slide may have taken the room already.
        if (host !== to) return;
        host = undefined;
        resized.disconnect();
        canvas.remove();
        gsap.ticker.remove(frame);
        window.removeEventListener("pointermove", look);
      };
    },
    show,
    restate,
  };
}
