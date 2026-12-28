/** Which state is on the wall, the move that is under way, and what a key pressed during it does. */
import { gsap } from "@steamfield/decks/motion";
import { type MoveKind, moveBetween, type Pose, pose } from "./move";
import type { Scene } from "./scene";

/** Seconds each move takes, and the first sunrise of the talk. */
const SECONDS: Record<MoveKind, number> = { rise: 1.8, reshape: 1.5, walk: 2.2 };
const SUNRISE = 5.5;
/** A page that plays the deck in a frame covers it with a picture until the first state settles. */
const FRAMED = window.parent !== window;
/** What is left of a move when the speaker has already asked for the next one. */
const HURRY = 0.16;

/** Draws what a state or a move puts on the wall. */
export interface Painter {
  holes(pose: Pose): void;
  /** Called at each end of a move: `from` is undefined for a state at rest. */
  surface(from: Scene | undefined, to: Scene, kind: MoveKind): void;
}

export interface Moves {
  /** Moves to `scene`. `key` names the state, so going back to the last one mid-move turns round. */
  show(key: string, scene: Scene): void;
  /** Ends the move under way, and puts the state last asked for on the wall as it is. */
  land(): void;
  /** Replaces a state's measurements with no move. */
  restate(key: string, scene: Scene): void;
  /** The pose to draw now, or undefined before the first state. Redraws the holes while they move. */
  pose(): Pose | undefined;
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

/** Plays the talk's states on one wall, a move at a time, on gsap's clock. */
export function createMoves(painter: Painter): Moves {
  let current: State | undefined;
  let move: Move | undefined;
  let next: State | undefined;
  let resting: Pose | undefined;

  function start(to: State) {
    const kind = moveBetween(current?.scene, to.scene);
    painter.surface(current?.scene, to.scene, kind);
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
    painter.holes(resting);
    painter.surface(undefined, at.scene, "rise");
  }

  /** gsap keeps a tween's direction in the sign of its time scale, so the two are set together. */
  function run({ tween, turned }: Move, rate: number) {
    tween.timeScale(rate).reversed(turned);
  }

  return {
    show(key, scene) {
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
      if (other && key === other.key) {
        next = undefined;
        move.turned = !move.turned;
        run(move, 1);
        // Both keys came within one frame: there is nothing to play back, so gsap reports no end.
        if (move.turned && move.progress.t === 0) {
          move.tween.kill();
          finish(other);
        }
        return;
      }
      next = state;
      const left = move.turned ? move.progress.t : 1 - move.progress.t;
      run(move, Math.max(1, (left * move.tween.duration()) / HURRY));
    },

    land() {
      if (!move) return;
      const to = next ?? (move.turned ? move.from : move.to) ?? move.to;
      next = undefined;
      move.tween.kill();
      finish(to);
    },

    restate(key, scene) {
      const state = { key, scene };
      if (next?.key === key) next = state;
      else if (move) {
        if (key !== move.to.key && key !== move.from?.key) return;
        move.tween.kill();
        finish(state);
      } else if (current?.key === key) rest(state);
    },

    pose() {
      if (!move) return resting;
      const now = pose(move.from?.scene, move.to.scene, move.kind, move.progress.t);
      painter.holes(now);
      return now;
    },
  };
}
