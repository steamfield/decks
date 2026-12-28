/**
 * Runs the deck's simulations without a browser and prints what the slides and notes claim about them:
 * how thin each curve can be before it falls, and that every run ends in the same place twice.
 *
 *   bun examples/hanging-arch/scripts/check-physics.ts
 */
import RAPIER from "@dimforge/rapier3d-compat";
import {
  KEYSTONE,
  type Pose,
  pulledAside,
  type RunName,
  STEP,
  startRun,
  upright,
  weightPose,
} from "../scene/physics";
import { CURVES, type CurveName, corners, DEPTH, endFace, RADIUS } from "../scene/shape";

await RAPIER.init();

const height = (pose: Pose | undefined) => pose?.[1] ?? Number.NaN;

/** How far the top of a row has dropped after some seconds under its own weight. */
function crownDrop(curve: CurveName, ratio: number, seconds: number): number {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = STEP;
  world.numSolverIterations = 8;
  world.integrationParameters.contact_natural_frequency = 120;
  const bodies = CURVES[curve].map((stone) => {
    const [x, y, z, , , qz, qw] = upright(stone);
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z)
        .setRotation({ x: 0, y: 0, z: qz, w: qw }),
    );
    const outline = corners(stone, ratio * RADIUS).flatMap(([across, up]) => [
      ...[across * 0.998, up, -DEPTH / 2],
      ...[across * 0.998, up, DEPTH / 2],
    ]);
    const hull = RAPIER.ColliderDesc.convexHull(new Float32Array(outline));
    if (!hull) throw new Error(`A stone of the ${curve} curve has no volume at ${ratio}`);
    world.createCollider(hull.setFriction(0.7).setDensity(2300), body);
    return body;
  });
  for (const side of [-1, 1] as const) {
    // A block whose top is the face of the row's end joint.
    const angle = endFace(curve, side);
    const half = 0.3;
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(half, 0.3, 0.6)
        .setTranslation(
          side * (RADIUS + Math.cos(angle) * half),
          -Math.abs(Math.sin(angle)) * half,
          0,
        )
        .setRotation({ x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) })
        .setFriction(0.7),
    );
  }
  const crown = bodies[KEYSTONE];
  const before = crown?.translation().y ?? Number.NaN;
  for (let step = 0; step * STEP < seconds; step++) world.step();
  const drop = before - (crown?.translation().y ?? Number.NaN);
  world.free();
  return drop;
}

/** Runs one of the deck's simulations to its end. */
function finish(name: RunName, from: Pose[]) {
  const run = startRun(RAPIER, name, from);
  let steps = 0;
  let highest = height(run.poses[KEYSTONE]);
  while (!run.rested) {
    run.step();
    steps++;
    highest = Math.max(highest, height(run.poses[KEYSTONE]));
  }
  run.free();
  return { seconds: steps * STEP, rise: highest - height(from[KEYSTONE]), end: run.poses };
}

for (const [curve, ratios, seconds] of [
  ["circle", [0.08, 0.1, 0.105, 0.11, 0.115, 0.12, 0.13], 6],
  ["chain", [0.08, 0.06, 0.04, 0.03, 0.02], 12],
] as const)
  for (const ratio of ratios)
    console.log(
      `${curve}, ${(ratio * 100).toFixed(1)}% thick: crown down ${crownDrop(curve, ratio, seconds).toFixed(2)} m`,
    );

const standing = CURVES.chain.map(upright);
const runs: [RunName, Pose[]][] = [
  ["fold", CURVES.circle.map(upright)],
  ["stand", standing],
  ["load", [...standing, weightPose()]],
  ["swing", pulledAside(0.42)],
];
for (const [name, from] of runs) {
  const [first, second] = [finish(name, from), finish(name, from)];
  const same = JSON.stringify(first.end) === JSON.stringify(second.end);
  console.log(
    `${name}: ${first.seconds.toFixed(1)} s, crown up ${first.rise.toFixed(2)} m at most, ends the same twice: ${same}`,
  );
}
