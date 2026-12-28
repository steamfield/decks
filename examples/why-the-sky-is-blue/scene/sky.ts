/** The sky as something that can be shown: it holds a view, moves to the next one and draws it. */
import { AIR } from "./air";
import { makeTarget, openGl, painter, type Target } from "./gl";
import { AGAIN, SKY, THROUGH } from "./shaders";
import { STATES, type State, type View, viewOf } from "./views";

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Seconds a change takes. Going back is quick, because the speaker has seen it. */
const SECONDS = { click: 1.8, sunset: 4.5, slide: 2.2, back: 0.45 };

/** Kilometres are compared by how many times higher, so a climb to orbit doesn't start with a jump. */
function between(a: View, b: View, t: number): View {
  const part = (key: Exclude<keyof View, "planet">) => mix(a[key], b[key], t);
  return {
    planet: b.planet,
    sun: part("sun"),
    aside: part("aside"),
    height: Math.exp(mix(Math.log(a.height), Math.log(b.height), t)),
    up: part("up"),
    field: part("field"),
    exposure: part("exposure"),
    air: part("air"),
    apart: part("apart"),
  };
}

interface Move {
  readonly from: View;
  readonly to: View;
  readonly seconds: number;
  spent: number;
}

/** Opens the sky on a canvas. @throws {Error} When the browser can't draw it. */
export function openSky(canvas: HTMLCanvasElement) {
  const gl = openGl(canvas);
  const paintThrough = painter(gl, THROUGH);
  const paintAgain = painter(gl, AGAIN);
  const paintSky = painter(gl, SKY);
  const tables = {
    earth: undefined as [Target, Target] | undefined,
    mars: undefined as [Target, Target] | undefined,
  };
  let state: State | undefined;
  let view = viewOf("1.0");
  let move: Move | undefined;
  let last = 0;

  function tablesFor(planet: View["planet"]) {
    let made = tables[planet];
    if (!made) {
      made = [makeTarget(gl, 256, 64), makeTarget(gl, 32, 32)];
      paintThrough({ ...AIR[planet] }, made[0]);
      paintAgain({ ...AIR[planet], through: made[0] }, made[1]);
      tables[planet] = made;
    }
    return made;
  }

  function paint(shown: View, seconds: number, dark: number) {
    const [through, again] = tablesFor(shown.planet);
    const [up, aside] = [radians(shown.sun), radians(shown.aside)];
    paintSky({
      ...AIR[shown.planet],
      through,
      again,
      size: [canvas.width, canvas.height],
      sun: [Math.cos(up) * Math.sin(aside), Math.sin(up), -Math.cos(up) * Math.cos(aside)],
      height: shown.height,
      up: radians(shown.up),
      field: radians(shown.field),
      exposure: shown.exposure,
      air: shown.air,
      apart: shown.apart,
      dark,
      time: seconds,
      onMars: shown.planet === "mars" ? 1 : 0,
    });
  }

  /** Where a move has got to. Between planets the picture goes dark, and comes back somewhere else. */
  function during({ from, to, seconds, spent }: Move): [View, number] {
    const t = Math.min(1, spent / seconds);
    if (from.planet === to.planet) return [between(from, to, ease(t)), 0];
    return t < 0.5 ? [from, ease(t * 2)] : [to, 1 - ease(t * 2 - 1)];
  }

  return {
    /** Goes to a slide's state: at once the first time, and by moving there after that. */
    go(next: State) {
      if (next === state) return;
      const step = state ? STATES.indexOf(next) - STATES.indexOf(state) : 0;
      const before = state;
      state = next;
      if (Math.abs(step) !== 1) {
        view = viewOf(next);
        move = undefined;
        return;
      }
      const sameSlide = before?.[0] === next[0];
      const seconds =
        step < 0
          ? SECONDS.back
          : next === "4.1"
            ? SECONDS.sunset
            : sameSlide
              ? SECONDS.click
              : SECONDS.slide;
      move = { from: view, to: viewOf(next), seconds, spent: 0 };
    },
    moving: () => move !== undefined,
    /** Degrees the sun stands above the horizon in the picture on screen. */
    sun: () => view.sun,
    start() {
      move = undefined;
      if (state) view = viewOf(state);
    },
    resize({ width, height, ratio }: { width: number; height: number; ratio: number }) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    },
    draw(seconds: number) {
      if (!state) return false;
      let dark = 0;
      if (move) {
        move.spent += Math.min(0.1, seconds - last);
        [view, dark] = during(move);
        if (move.spent >= move.seconds) {
          view = move.to;
          move = undefined;
        }
      }
      last = seconds;
      paint(view, seconds, dark);
      return true;
    },
  };
}
