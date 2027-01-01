/** Where a slow camera move is at any moment: out to one pose, back to the other, and round again. */

/** How a slide is framed: 1, 0, 0 is the slide as it is laid out. */
export interface DriftPose {
  /** Size about the middle of the slide. 1.05 is 5% larger. */
  readonly zoom: number;
  /** How far the picture is moved right and down, in slide pixels. */
  readonly x: number;
  readonly y: number;
}

/** A move from one pose to another, and back for as long as the slide is up. */
export interface DriftPath {
  readonly from: DriftPose;
  readonly to: DriftPose;
  /** Seconds from one pose to the other, one way. */
  readonly seconds: number;
  /** Seconds it takes to get up to speed when it sets off, each way. */
  readonly easeIn: number;
  /** Seconds it slows down for before it arrives, each way. */
  readonly easeOut: number;
}

/** What `driftFor` chooses a slide's move from. */
export interface DriftRange {
  /** Zoom at the far end, where the picture isn't moved. 1 unless set. */
  readonly wide?: number;
  /** Zoom at the near end. 1.05 unless set. */
  readonly close?: number;
  /** How far the picture is moved across and down at the near end, whichever way. 24, 12 unless set. */
  readonly pan?: readonly [x: number, y: number];
  /** 60 unless set. */
  readonly seconds?: number;
  /** A twentieth of `seconds` unless set, or what `easeOut` leaves of it. */
  readonly easeIn?: number;
  /** Three quarters of `seconds` unless set, or what `easeIn` leaves of it. */
  readonly easeOut?: number;
}

/**
 * The corners the near end leans to, in the order slides take them. Coming out of one and going in
 * to its opposite is the same pan twice, so no two in a row are opposite.
 */
const LEANS = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
] as const;

/**
 * The move for one slide of a deck. Odd slides go in and even slides come back out from where the
 * slide before was headed. Each pair leans toward another corner.
 */
export function driftFor(
  slide: number,
  { wide = 1, close = 1.05, pan = [24, 12], seconds = 60, ...set }: DriftRange = {},
): DriftPath {
  // A time that can't be used is left for `createDrift` to name, and the other ease ignores it.
  const room = (taken = 0) => (Number.isFinite(taken) ? Math.max(0, seconds - taken) : seconds);
  const easeIn = set.easeIn ?? Math.min(seconds / 20, room(set.easeOut));
  const easeOut = set.easeOut ?? Math.min(seconds * 0.75, room(set.easeIn));
  const [across, down] = LEANS[Math.floor((slide - 1) / 2) % LEANS.length] ?? LEANS[0];
  const far = { zoom: wide, x: 0, y: 0 };
  const near = { zoom: close, x: across * pan[0], y: down * pan[1] };
  const [from, to] = slide % 2 ? [far, near] : [near, far];
  return { from, to, seconds, easeIn, easeOut };
}

/**
 * Prepares a move, for the component or for a scene that has its own camera.
 *
 * @returns The pose so many seconds after the move began.
 * @throws {Error} When a pose or a time can't be used, naming it.
 */
export function createDrift(path: DriftPath): (elapsed: number) => DriftPose {
  check(path);
  const { from, to, seconds } = path;
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return (elapsed) => {
    const trip = Math.floor(elapsed / seconds);
    const gone = progress(path, elapsed - trip * seconds);
    const t = trip % 2 ? 1 - gone : gone;
    return {
      zoom: mix(from.zoom, to.zoom, t),
      x: mix(from.x, to.x, t),
      y: mix(from.y, to.y, t),
    };
  };
}

/** The share of one trip that is done. Speed rises and falls as a half cosine, so neither end jolts. */
function progress({ seconds, easeIn, easeOut }: DriftPath, at: number): number {
  const topSpeed = 1 / (seconds - easeIn / 2 - easeOut / 2);
  const left = seconds - at;
  if (at < easeIn) return topSpeed * ramp(at, easeIn);
  if (left < easeOut) return 1 - topSpeed * ramp(left, easeOut);
  return topSpeed * (at - easeIn / 2);
}

/** Distance covered `at` seconds into a ramp from rest to a speed of 1. */
function ramp(at: number, length: number): number {
  return at / 2 - (length / (2 * Math.PI)) * Math.sin((Math.PI * at) / length);
}

function check({ from, to, seconds, easeIn, easeOut }: DriftPath): void {
  for (const [name, pose] of Object.entries({ from, to })) {
    for (const key of ["zoom", "x", "y"] as const)
      if (!Number.isFinite(pose[key]))
        throw new Error(`Drift ${name}.${key} must be a number, got ${pose[key]}`);
    if (pose.zoom <= 0) throw new Error(`Drift ${name}.zoom must be above 0, got ${pose.zoom}`);
  }
  if (!Number.isFinite(seconds) || seconds <= 0)
    throw new Error(`Drift seconds must be above 0, got ${seconds}`);
  for (const [name, value] of Object.entries({ easeIn, easeOut }))
    if (!Number.isFinite(value) || value < 0)
      throw new Error(`Drift ${name} must be 0 or more seconds, got ${value}`);
  // Eases worked out from `seconds` can come to a rounding error more than it.
  if (easeIn + easeOut > seconds + 1e-9)
    throw new Error(
      `Drift easeIn and easeOut must fit in its ${seconds} seconds, got ${easeIn} and ${easeOut}`,
    );
}
