/** The room's camera: one slow move for each slide, each going on from where the last one got to. */
import { createDrift, type DriftPath, type DriftPose } from "@steamfield/decks/motion";

const STILL: DriftPose = { zoom: 1, x: 0, y: 0 };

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

  function follow(next: DriftPath | undefined) {
    path = next;
    poseAt = path ? goOn(shown ?? path.from, path) : () => STILL;
    elapsed = 0;
  }

  return {
    follow,
    land(still) {
      shown = still;
      follow(path);
    },
    step(seconds) {
      elapsed += seconds;
      shown = poseAt(elapsed);
      return shown;
    },
  };
}

/**
 * A slide's move, begun from `start` instead of its own first pose. Hurrying to that pose would show
 * as a zoom of its own, so the camera heads for the far end from where it is, in the share of the
 * time that the distance is of the whole move. It then goes back and forth as the slide would.
 */
function goOn(start: DriftPose, path: DriftPath): (elapsed: number) => DriftPose {
  const { from, to, seconds, easeIn, easeOut } = path;
  const share = Math.max(
    ...(["zoom", "x", "y"] as const).map((key) =>
      Math.abs((to[key] - start[key]) / (to[key] - from[key])),
    ),
  );
  const back = createDrift({ ...path, from: to, to: from });
  const first = share * seconds;
  if (first === 0) return back;
  const out = createDrift({
    from: start,
    to,
    seconds: first,
    easeIn: share * easeIn,
    easeOut: share * easeOut,
  });
  return (elapsed) => (elapsed < first ? out(elapsed) : back(elapsed - first));
}
