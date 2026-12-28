/** Puts the set into the state for a slide and click, and plays the way from one to the next. */
import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import { Block, buildLook } from "./look";
import {
  hung,
  type Pose,
  pulledAside,
  type Run,
  type RunName,
  STEP,
  startRun,
  upright,
  WEIGHT,
  weightPose,
} from "./physics";
import { BRACKET, springer, TURN_AXIS } from "./set";
import {
  CURVES,
  type CurveName,
  corners,
  DEPTH,
  nth,
  type Outline,
  type Point,
  STONES,
  THICKNESS,
} from "./shape";
import { DESIGN, FIELD, position, SUN, VIEWS, type View } from "./views";

interface State {
  view: View;
  curve: CurveName;
  /** The simulation this click sets going. */
  run?: RunName;
  frame?: boolean;
  /** The stones hang, a little apart, with the cord showing between them. */
  hanging?: boolean;
  /** A bare cord hangs under the arch. */
  cord?: boolean;
}

const STATES = {
  "1.0": { view: VIEWS.cover, curve: "chain" },
  "2.0": { view: VIEWS.circle, curve: "circle", frame: true },
  "2.1": { view: VIEWS.circle, curve: "circle", run: "fold" },
  "3.0": { view: VIEWS.hang, curve: "chain", run: "swing", hanging: true },
  "3.1": { view: VIEWS.hang, curve: "chain" },
  "4.0": { view: VIEWS.stand, curve: "chain", frame: true },
  "4.1": { view: VIEWS.stand, curve: "chain", run: "stand" },
  "4.2": { view: VIEWS.stand, curve: "chain", run: "load" },
  "5.0": { view: VIEWS.close, curve: "chain", run: "sway", cord: true },
} satisfies Record<string, State>;

type StateName = keyof typeof STATES;
const ORDER = Object.keys(STATES) as StateName[];

const DROPPED = -6.4; // the frame is under the floor
const ALOFT = 3.4; // the weight waits above the picture
const APART = 0.86;
const SECONDS = { click: 0.3, slideBack: 0.6, slide: 1.25, turn: 1.45, weight: 0.8 };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => t * t * (3 - 2 * t);
const land = (t: number) => 1 - (1 - t) ** 3;

/** Everything on the set that moves. */
interface Shown {
  stones: Pose[];
  /** 0 when the stones are cut for the half circle, 1 for the chain's curve. */
  cut: number;
  length: number;
  cord: number;
  cordStones: Pose[] | null;
  frame: number;
  weight: Pose;
  view: View;
}

const viewBetween = (a: View, b: View, t: number): View => ({
  at: [mix(a.at[0], b.at[0], t), mix(a.at[1], b.at[1], t), mix(a.at[2], b.at[2], t)],
  on: [mix(a.on[0], b.on[0], t), mix(a.on[1], b.on[1], t)],
  scale: a.scale * (b.scale / a.scale) ** t,
  round: mix(a.round, b.round, t),
  up: mix(a.up, b.up, t),
});

const [turnA, turnB] = [new THREE.Quaternion(), new THREE.Quaternion()];
function poseBetween(a: Pose, b: Pose, t: number, lift: number): Pose {
  turnA.set(a[3], a[4], a[5], a[6]).slerp(turnB.set(b[3], b[4], b[5], b[6]), t);
  const far = Math.min(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
  const out = lift * far * Math.sin(Math.PI * t);
  return [
    mix(a[0], b[0], t),
    mix(a[1], b[1], t),
    mix(a[2], b[2], t) + out,
    turnA.x,
    turnA.y,
    turnA.z,
    turnA.w,
  ];
}

/** The standing row turned about the brackets' middle, towards the viewer. 1 is hanging. */
function turnedOver(amount: number): Pose[] {
  const angle = amount * Math.PI;
  turnA.setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle);
  return CURVES.chain.map((stone) => {
    const [x, y, , ...turn] = upright(stone);
    const above = y - TURN_AXIS;
    turnB.set(...(turn as [number, number, number, number])).premultiply(turnA);
    return [
      x,
      TURN_AXIS + above * Math.cos(angle),
      above * Math.sin(angle),
      turnB.x,
      turnB.y,
      turnB.z,
      turnB.w,
    ];
  });
}

/**
 * Builds the arch on the supplied canvas and prepares the simulation for its first click.
 * @throws {Error} When WebGL or the physics engine cannot start.
 */
export async function openPlayer(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  await RAPIER.init();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const { scene, solid, stone: stoneMaterial, red, brass, sun, frames } = buildLook();
  sun.shadow.mapSize.set(4096, 4096);
  const camera = new THREE.PerspectiveCamera();

  const blocks = CURVES.chain.map((stone, i) => {
    const block = new Block(corners(stone), [stone.length, THICKNESS], DEPTH, 0.013, i * 1.7);
    const material = stoneMaterial.clone();
    material.color.multiplyScalar(0.93 + 0.1 * ((i * 0.618) % 1));
    const mesh = solid(block.geometry, material);
    return { block, mesh };
  });
  const seats = ([-1, 1] as const).map((side) => {
    const block = new Block(
      springer("chain", side),
      [THICKNESS, -BRACKET.top],
      DEPTH + 0.02,
      0.01,
      30 + side,
    );
    solid(block.geometry, stoneMaterial);
    return { block, side };
  });
  const half = WEIGHT.side / 2;
  const cube: Outline = [
    [-half, -half],
    [-half, half],
    [half, half],
    [half, -half],
  ];
  const weight = solid(
    new Block(cube, [WEIGHT.side, WEIGHT.side], WEIGHT.side, 0.02, 3).geometry,
    red,
  );
  const aloft = weightPose(ALOFT)[1];
  const links = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.02, 0.02, 1, 10),
    brass,
    STONES + 2,
  );
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.043, 20, 14), brass, STONES + 1);
  for (const mesh of [links, beads]) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  const starts: Record<RunName, () => Pose[]> = {
    fold: () => CURVES.circle.map(upright),
    stand: () => CURVES.chain.map(upright),
    load: () => [...rest("stand"), weightPose()],
    swing: () => pulledAside(0.42),
    sway: () => CURVES.chain.map(hung),
  };
  const rests = new Map<RunName, Pose[]>();
  /** Where a run ends, worked out at once instead of watched. */
  function rest(name: RunName): Pose[] {
    if (name === "sway") return starts.sway();
    let end = rests.get(name);
    if (!end) {
      const run = startRun(RAPIER, name, starts[name]());
      while (!run.rested) run.step();
      end = run.poses;
      run.free();
      rests.set(name, end);
    }
    return end;
  }

  /** The state as it looks when its click begins, or when everything it sets going is over. */
  function shownAt(name: StateName, when: "start" | "end"): Shown {
    const state: State = STATES[name];
    const moving = state.run && state.run !== "sway" ? state.run : undefined;
    const bodies = moving
      ? when === "start"
        ? starts[moving]()
        : rest(moving)
      : CURVES[state.curve].map(upright);
    return {
      stones: bodies.slice(0, STONES),
      weight: bodies[STONES] ?? weightPose(ALOFT),
      cut: state.curve === "chain" ? 1 : 0,
      length: state.hanging ? APART : 1,
      cord: state.hanging || state.cord ? 1 : 0,
      cordStones: state.cord ? starts.sway() : null,
      frame:
        state.frame || (when === "start" && (moving === "fold" || moving === "stand"))
          ? 0
          : DROPPED,
      view: state.view,
    };
  }

  let shown = shownAt("1.0", "end");
  let now: StateName | null = null;
  let move: { seconds: number; spent: number; at(t: number): Shown; then?: () => void } | null =
    null;
  let run: { sim: Run; owed: number; spent: number; name: RunName } | null = null;
  let sunTime = 0;
  let shaped = Number.NaN;

  function begin(name: RunName) {
    run = { sim: startRun(RAPIER, name, starts[name]()), owed: 0, spent: 0, name };
  }

  function stop() {
    run?.sim.free();
    run = null;
    move = null;
  }

  function glide(to: Shown, seconds: number, then?: () => void) {
    const from = shown;
    const spread = seconds > 1 ? 0.3 : 0;
    move = {
      seconds,
      spent: 0,
      then,
      at(t) {
        const eased = seconds > 0.5 ? smooth(t) : land(t);
        return {
          stones: to.stones.map((pose, i) => {
            const own = clamp((t - (spread * i) / STONES) / (1 - spread));
            return poseBetween(
              nth(from.stones, i),
              pose,
              seconds > 0.5 ? smooth(own) : land(own),
              0.9,
            );
          }),
          cut: mix(from.cut, to.cut, eased),
          length: mix(from.length, to.length, eased),
          cord: to.cord > from.cord ? clamp(t * 4 - 3) : mix(from.cord, to.cord, clamp(t * 4)),
          cordStones: to.cordStones ?? (to.cord ? null : from.cordStones),
          frame: mix(from.frame, to.frame, to.frame > from.frame ? smooth(clamp(t * 1.5)) : eased),
          weight: poseBetween(from.weight, to.weight, eased, 0),
          view: viewBetween(from.view, to.view, eased),
        };
      },
    };
  }

  /** Turns the hanging row up onto the brackets, or back down. */
  function turn(up: boolean, seconds: number, then?: () => void) {
    const from = shown;
    const to = shownAt(up ? "3.1" : "3.0", "end");
    move = {
      seconds,
      spent: 0,
      then,
      at(t) {
        const eased = up ? smooth(t) : land(t);
        const path = turnedOver(up ? 1 - eased : eased);
        const joined = clamp(t * 5);
        return {
          ...to,
          stones: path.map((pose, i) => poseBetween(nth(from.stones, i), pose, joined, 0)),
          length: mix(from.length, to.length, up ? smooth(clamp(t * 2 - 1)) : eased),
          cord: mix(from.cord, to.cord, up ? clamp(t * 3 - 2) : eased),
          cordStones: null,
          view: viewBetween(from.view, to.view, eased),
        };
      },
    };
  }

  function atRest(name: StateName) {
    shown = shownAt(name, "end");
    const state: State = STATES[name];
    if (state.run === "sway") begin("sway");
  }

  /** @throws {Error} When the deck asks for a slide or click the arch doesn't have. */
  function show(key: string) {
    const name = ORDER.find((state) => state === key);
    if (!name) throw new Error(`Unknown arch state "${key}".`);
    const [before, after] = [now ? ORDER.indexOf(now) : Number.NaN, ORDER.indexOf(name)];
    const step = after - before;
    if (step === 0) return;
    const sameSlide = now?.[0] === name[0];
    // The frame's fall belongs to the click before, so a second press starts from what is on screen.
    const interrupted = move !== null;
    stop();
    now = name;
    const state: State = STATES[name];
    const { run: next } = state;
    const begins = next && (() => begin(next));
    if (step === 1 && name === "3.1") turn(true, SECONDS.turn);
    else if (step === -1 && name === "3.0") turn(false, SECONDS.click);
    else if (step === 1) {
      const start = shownAt(name, "start");
      if (sameSlide) {
        // Usually already there. After a quick second press the stones and the camera hurry into place first.
        const off = Math.max(
          ...start.stones.map(([x, y], i) => {
            const [nowX, nowY] = nth(shown.stones, i);
            return Math.hypot(x - nowX, y - nowY);
          }),
        );
        if (name === "4.2") glide({ ...start, frame: DROPPED }, SECONDS.weight, begins);
        else if (off < 0.03 && !interrupted) begins?.();
        else glide(start, SECONDS.click, begins);
      } else glide(start, SECONDS.slide, begins);
    } else if (step === -1)
      glide(
        shownAt(name, "end"),
        sameSlide ? SECONDS.click : SECONDS.slideBack,
        state.run === "sway" ? begins : undefined,
      );
    else atRest(name);
  }

  function advance(seconds: number) {
    sunTime += seconds;
    if (move) {
      move.spent += seconds;
      shown = move.at(clamp(move.spent / move.seconds));
      if (move.spent >= move.seconds) {
        const { then } = move;
        move = null;
        then?.();
      }
    } else if (run) {
      run.owed += seconds;
      run.spent += seconds;
      while (run.owed >= STEP) {
        if (!run.sim.rested) run.sim.step();
        run.owed -= STEP;
      }
      if (run.name === "sway") shown = { ...shown, cordStones: run.sim.poses };
      else
        shown = {
          ...shown,
          stones: run.sim.poses.slice(0, STONES),
          weight: run.sim.poses[STONES] ?? shown.weight,
          frame: Math.max(DROPPED, Math.min(shown.frame, -9 * run.spent ** 2)),
        };
      // Stones that stand are at rest long before the frame has fallen out of sight.
      if (run.sim.rested && (run.name === "sway" || shown.frame <= DROPPED)) {
        run.sim.free();
        run = null;
      }
    }
  }

  const [spot, span, up, size, matrix] = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(),
    new THREE.Matrix4(),
  ];
  function placeCord() {
    const row = shown.cordStones ?? shown.stones;
    const half = nth(CURVES.chain, 0).length / 2;
    const joint = (pose: Pose, side: number) => {
      turnA.set(pose[3], pose[4], pose[5], pose[6]);
      return new THREE.Vector3(side * half, 0, 0)
        .applyQuaternion(turnA)
        .add(spot.set(pose[0], pose[1], pose[2]));
    };
    const points = [joint(nth(row, 0), -1), ...row.map((pose) => joint(pose, 1))];
    const thick = shown.cord;
    points.forEach((point, i) => {
      beads.setMatrixAt(i, matrix.compose(point, turnA.identity(), size.setScalar(thick || 1e-5)));
    });
    const rods: [THREE.Vector3, THREE.Vector3][] = points
      .slice(1)
      .map((point, i) => [nth(points, i), point]);
    for (const end of [nth(points, 0), nth(points, STONES)])
      rods.push([end, new THREE.Vector3(end.x, BRACKET.bottom + 0.02, 0)]);
    rods.forEach(([a, b], i) => {
      span.subVectors(b, a);
      const long = span.length() || 1e-5;
      turnA.setFromUnitVectors(up, span.divideScalar(long));
      links.setMatrixAt(
        i,
        matrix.compose(
          spot.addVectors(a, b).multiplyScalar(0.5),
          turnA,
          size.set(thick || 1e-5, long, thick || 1e-5),
        ),
      );
    });
    links.visible = beads.visible = thick > 0.01;
    links.instanceMatrix.needsUpdate = beads.instanceMatrix.needsUpdate = true;
  }

  function place(width: number, height: number) {
    if (shaped !== shown.cut) {
      shaped = shown.cut;
      const near = (a: Point, b: Point): Point => [
        mix(a[0], b[0], shaped),
        mix(a[1], b[1], shaped),
      ];
      const between = (a: Outline, b: Outline): Outline => [
        near(a[0], b[0]),
        near(a[1], b[1]),
        near(a[2], b[2]),
        near(a[3], b[3]),
      ];
      for (const [i, { block }] of blocks.entries())
        block.shape(between(corners(nth(CURVES.circle, i)), corners(nth(CURVES.chain, i))));
      for (const { block, side } of seats)
        block.shape(between(springer("circle", side), springer("chain", side)));
    }
    const put = (mesh: THREE.Mesh, [x, y, z, qx, qy, qz, qw]: Pose) => {
      mesh.position.set(x, y, z);
      mesh.quaternion.set(qx, qy, qz, qw);
    };
    blocks.forEach(({ mesh }, i) => {
      put(mesh, nth(shown.stones, i));
      mesh.scale.x = shown.length;
    });
    put(weight, shown.weight);
    weight.visible = shown.weight[1] < aloft - 0.01;
    for (const [curve, mesh] of Object.entries(frames)) {
      mesh.position.y = shown.frame;
      mesh.visible = shown.frame > DROPPED && (curve === "chain") === shown.cut > 0.5;
    }
    placeCord();

    const drift = 0.09 * Math.sin((sunTime * 2 * Math.PI) / 44);
    sun.position.set(-SUN[0] - drift, -SUN[1], -SUN[2] + drift * 0.3).multiplyScalar(16);

    // A shifted lens: the point the camera looks at lands where the slide wants it, and uprights stay upright.
    const { view } = shown;
    camera.position.set(...position(view));
    camera.lookAt(...view.at);
    camera.updateMatrixWorld();
    const [near, far] = [1, 60];
    const pixel = (2 * Math.tan((FIELD * Math.PI) / 360)) / DESIGN.height;
    const [left, top] = [
      view.on[0] + (width - DESIGN.width) / 2,
      view.on[1] + (height - DESIGN.height) / 2,
    ];
    camera.projectionMatrix.makePerspective(
      -left * pixel,
      (width - left) * pixel,
      top * pixel,
      (top - height) * pixel,
      near,
      far,
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  let width = 0;
  let height = 0;
  return {
    show,
    /** Something a click or an arrival set going hasn't finished. The cord on the last slide never does. */
    moving: () => move !== null || (run !== null && run.name !== "sway"),
    start(seen: boolean) {
      if (!seen || !now) return;
      stop();
      sunTime = 0;
      atRest(now);
    },
    resize(size: { width: number; height: number; ratio: number }) {
      width = size.width;
      height = size.height;
      renderer.setSize(Math.round(width * size.ratio), Math.round(height * size.ratio), false);
    },
    draw(_seconds: number, step: number) {
      if (!now) return false;
      advance(step);
      place(width, height);
      renderer.render(scene, camera);
      return true;
    },
    close() {
      stop();
      scene.traverse((part) => {
        if (part instanceof THREE.Mesh) {
          part.geometry.dispose();
          for (const value of Object.values(part.material))
            if (value instanceof THREE.Texture) value.dispose();
          part.material.dispose();
        }
      });
      sun.shadow.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
