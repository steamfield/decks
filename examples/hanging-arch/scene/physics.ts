/**
 * The simulation. A run always starts from the same places and moves on by equal steps, so the same
 * number of steps gives the same picture on every visit.
 */
import type RAPIER from "@dimforge/rapier3d-compat";
import { BRACKET, FLOOR, HANG, springer, WALL } from "./set";
import {
  CURVES,
  type CurveName,
  corners,
  DEPTH,
  nth,
  type Point,
  RADIUS,
  STONES,
  type Stone,
  THICKNESS,
} from "./shape";

type Rapier = typeof RAPIER;
export const STEP = 1 / 240;
export const KEYSTONE = (STONES - 1) / 2;
/** A body's place: x, y, z, then its rotation as a quaternion x, y, z, w. */
export type Pose = [number, number, number, number, number, number, number];

export type RunName = "fold" | "swing" | "stand" | "load" | "sway";
export interface Run {
  poses: Pose[];
  /** True once nothing has moved for a while, or when the run has gone on for long enough. */
  rested: boolean;
  step(): void;
  free(): void;
}

const LONGEST: Record<RunName, number> = {
  fold: 7,
  swing: 7,
  stand: 3,
  load: 7,
  sway: Number.POSITIVE_INFINITY,
};
const SWING_DRAG = { swing: 1.4, sway: 0.4 };
/** Stones cut to touch exactly start out overlapping by a rounding error, and the engine throws them apart. */
const JOINT = 0.998;
const DENSITY = 2300; // kg per cubic metre, limestone

export const upright = ({ x, y, angle }: Pick<Stone, "x" | "y" | "angle">): Pose => [
  x,
  y,
  0,
  0,
  0,
  Math.sin(angle / 2),
  Math.cos(angle / 2),
];

/** A stone leaning at `angle` with its outside down, as it is once the standing row has turned over. */
const over = (x: number, y: number, angle: number): Pose => [
  x,
  y,
  0,
  Math.cos(angle / 2),
  Math.sin(angle / 2),
  0,
  0,
];
export const hung = ({ x, y, angle }: Pick<Stone, "x" | "y" | "angle">): Pose =>
  over(x, HANG - y, -angle);

/** The hanging row pulled to one side: where it would rest if gravity leaned over by `lean` radians. */
export function pulledAside(lean: number): Pose[] {
  const { length } = nth(CURVES.chain, 0);
  const slopes = (across: number, down: number) =>
    CURVES.chain.map((_, i) =>
      Math.atan2(down + (i - KEYSTONE) * Math.cos(lean), across + (i - KEYSTONE) * Math.sin(lean)),
    );
  // Two unknown forces at the middle, found by nudging each until the far end lands on its bracket.
  let [across, down] = [CURVES.chain.length / 5, 0];
  const miss = (a: number, d: number): Point => {
    const s = slopes(a, d);
    return [
      s.reduce((t, v) => t + length * Math.cos(v), 0) - 2 * RADIUS,
      s.reduce((t, v) => t + length * Math.sin(v), 0),
    ];
  };
  for (let i = 0; i < 40; i++) {
    const [m, a, d] = [miss(across, down), miss(across + 1e-5, down), miss(across, down + 1e-5)];
    const [ax, ay, dx, dy] = [
      (a[0] - m[0]) / 1e-5,
      (a[1] - m[1]) / 1e-5,
      (d[0] - m[0]) / 1e-5,
      (d[1] - m[1]) / 1e-5,
    ];
    const det = ax * dy - ay * dx;
    across -= (0.7 * (m[0] * dy - m[1] * dx)) / det;
    down -= (0.7 * (ax * m[1] - ay * m[0])) / det;
  }
  let [x, y] = [-RADIUS, HANG];
  return slopes(across, down).map((angle) => {
    const pose = over(
      x + (length / 2) * Math.cos(angle),
      y + (length / 2) * Math.sin(angle),
      angle,
    );
    x += length * Math.cos(angle);
    y += length * Math.sin(angle);
    return pose;
  });
}

/** A heavier block for one side of the arch. It lies on one stone, a finger's width clear of it to begin with. */
export const WEIGHT = { side: 0.6, on: KEYSTONE - 4 };
export function weightPose(clear = 0.01): Pose {
  const { x, y, angle } = nth(CURVES.chain, WEIGHT.on);
  const out = THICKNESS / 2 + WEIGHT.side / 2 + clear;
  return upright({ x: x - out * Math.sin(angle), y: y + out * Math.cos(angle), angle });
}

const prismPoints = (outline: Point[], back: number, front: number) =>
  new Float32Array(outline.flatMap(([x, y]) => [x, y, back, x, y, front]));

/** `from` has a pose for each stone, and one more for the weight when the run has it. */
export function startRun(rapier: Rapier, name: RunName, from: Pose[]): Run {
  const world = new rapier.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = STEP;
  world.numSolverIterations = 8;
  world.integrationParameters.contact_natural_frequency = 120;
  const hanging = name === "swing" || name === "sway";
  const curve: CurveName = name === "fold" ? "circle" : "chain";
  const row = CURVES[curve];

  const bodies = from.map(([x, y, z, qx, qy, qz, qw], i) => {
    const { side } = WEIGHT;
    const body = world.createRigidBody(
      rapier.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z)
        .setRotation({ x: qx, y: qy, z: qz, w: qw })
        .setLinearDamping(hanging ? SWING_DRAG[name] : 0)
        .setAngularDamping(hanging ? SWING_DRAG[name] : 0.1),
    );
    const cut = i < STONES && corners(nth(row, i)).map(([x, y]): Point => [x * JOINT, y]);
    const hull = cut
      ? rapier.ColliderDesc.convexHull(prismPoints(cut, -DEPTH / 2, DEPTH / 2))
      : rapier.ColliderDesc.cuboid(side / 2, side / 2, side / 2);
    if (!hull) throw new Error(`Stone ${i} of the ${curve} curve has no volume`);
    // The hanging stones hold on to each other through the cord and never touch.
    world.createCollider(
      hull.setDensity(DENSITY).setFriction(0.7).setRestitution(0.05).setSensor(hanging),
      body,
    );
    return body;
  });

  if (hanging) {
    // Turned over like the stones, because both sides of a joint share one axis.
    const post = world.createRigidBody(
      rapier.RigidBodyDesc.fixed().setRotation({ x: 1, y: 0, z: 0, w: 0 }),
    );
    const pin = (a: RAPIER.RigidBody, ax: number, ay: number, b: RAPIER.RigidBody, bx: number) =>
      world.createImpulseJoint(
        rapier.JointData.revolute(
          { x: ax, y: ay, z: 0 },
          { x: bx, y: 0, z: 0 },
          { x: 0, y: 0, z: 1 },
        ),
        a,
        b,
        true,
      );
    const half = nth(row, 0).length / 2;
    pin(post, -RADIUS, -HANG, nth(bodies, 0), -half);
    for (let i = 1; i < STONES; i++) pin(nth(bodies, i - 1), half, 0, nth(bodies, i), -half);
    pin(post, RADIUS, -HANG, nth(bodies, STONES - 1), half);
  } else {
    const solid = (points: Float32Array) => {
      const hull = rapier.ColliderDesc.convexHull(points);
      if (!hull) throw new Error("A support has no volume");
      world.createCollider(hull.setFriction(0.7));
    };
    for (const side of [-1, 1] as const) {
      solid(prismPoints(springer(curve, side), -DEPTH / 2, DEPTH / 2));
      const [inner, outer] = [side * BRACKET.inner, side * BRACKET.outer];
      solid(
        prismPoints(
          [
            [inner, BRACKET.bottom],
            [inner, BRACKET.top],
            [outer, BRACKET.top],
            [outer, BRACKET.bottom],
          ],
          WALL,
          0.42,
        ),
      );
    }
    world.createCollider(
      rapier.ColliderDesc.cuboid(20, 1, 20)
        .setTranslation(0, FLOOR - 1, 0)
        .setFriction(0.8),
    );
    world.createCollider(
      rapier.ColliderDesc.cuboid(20, 20, 1)
        .setTranslation(0, 0, WALL - 1)
        .setFriction(0.4),
    );
  }

  let steps = 0;
  let quiet = 0;

  const run: Run = {
    poses: from.map((pose) => [...pose] as Pose),
    rested: false,
    step() {
      if (run.rested) return;
      if (name === "sway") {
        const time = steps * STEP;
        const push = 0.34 * Math.sin(time * 1.9) * Math.min(1, time / 3);
        for (const body of bodies) {
          body.resetForces(true);
          body.addForce({ x: push * body.mass(), y: 0, z: 0 }, true);
        }
      }
      world.step();
      steps++;
      let fastest = 0;
      bodies.forEach((body, i) => {
        const [p, q, v, w] = [body.translation(), body.rotation(), body.linvel(), body.angvel()];
        run.poses[i] = [p.x, p.y, p.z, q.x, q.y, q.z, q.w];
        fastest = Math.max(fastest, Math.hypot(v.x, v.y, v.z), Math.hypot(w.x, w.y, w.z) * 0.2);
      });
      quiet = fastest < (hanging ? 0.05 : 0.02) ? quiet + 1 : 0;
      if (quiet > 60 || steps * STEP >= LONGEST[name]) run.rested = true;
    },
    free: () => world.free(),
  };
  return run;
}
