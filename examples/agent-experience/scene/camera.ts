/** The room's camera: one slow move for each slide, joined so the picture never jumps between them. */
import { createDrift, type DriftPath, type DriftPose } from "@steamfield/decks/motion";

const STILL: DriftPose = { zoom: 1, x: 0, y: 0 };
/** Seconds the camera takes to get from one slide's move onto the next. The longest walk takes as long. */
const JOIN = 2.2;

export interface Camera {
  /** Begins a slide's move from wherever the camera is, or brings it to rest when there is none. */
  follow(path: DriftPath | undefined): void;
  /** Takes the move over from the slide's own still, which has got as far as `still`. */
  land(still: DriftPose): void;
  /** Moves on by `seconds` and returns where the camera is. */
  step(seconds: number): DriftPose;
}

export function createCamera(): Camera {
  let path: DriftPath | undefined;
  let poseAt: (elapsed: number) => DriftPose = () => STILL;
  let elapsed = 0;
  let shown: DriftPose | undefined;
  /** How far the camera was from the start of this move when the move began. */
  let behind = { zoom: 0, x: 0, y: 0 };

  return {
    follow(next) {
      path = next;
      poseAt = path ? createDrift(path) : () => STILL;
      elapsed = 0;
      const start = poseAt(0);
      const from = shown ?? start;
      behind = { zoom: from.zoom - start.zoom, x: from.x - start.x, y: from.y - start.y };
    },
    land(still) {
      if (path) poseAt = createDrift({ ...path, from: still });
      elapsed = 0;
      behind = { zoom: 0, x: 0, y: 0 };
    },
    step(seconds) {
      elapsed += seconds;
      const pose = poseAt(elapsed);
      const left = 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, elapsed / JOIN));
      shown = {
        zoom: pose.zoom + behind.zoom * left,
        x: pose.x + behind.x * left,
        y: pose.y + behind.y * left,
      };
      return shown;
    },
  };
}
