/** What things are made of: stone, painted wood, plaster and brass, in hard sun. Light and colour
 * were matched to a path-traced picture of the set. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { brackets, FLOOR, frame, type Prism, WALL } from "./set";
import { type CurveName, nth, type Outline, type Point } from "./shape";

const COLOR = {
  stone: "#eadcc3",
  red: "#ee3f1c",
  wall: "#1f29b8",
  brass: "#ffb52e",
  sun: "#ffefd8",
};

/** Tiling noise with several sizes of detail, from a seed, as a height between 0 and 1. */
function noise(size: number, first: number, octaves: number, seed: number): Float32Array {
  let state = seed;
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const out = new Float32Array(size * size);
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const cells = first << o;
    const weight = 0.55 ** o;
    total += weight;
    const grid = Float32Array.from({ length: cells * cells }, random);
    const smooth = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < size; y++) {
      const gy = (y / size) * cells;
      const [y0, fy] = [Math.floor(gy), smooth(gy % 1)];
      const y1 = (y0 + 1) % cells;
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells;
        const [x0, fx] = [Math.floor(gx), smooth(gx % 1)];
        const x1 = (x0 + 1) % cells;
        const at = (cx: number, cy: number) => nth(grid, cy * cells + cx);
        const top = at(x0, y0) * (1 - fx) + at(x1, y0) * fx;
        const low = at(x0, y1) * (1 - fx) + at(x1, y1) * fx;
        out[y * size + x] = nth(out, y * size + x) + weight * (top * (1 - fy) + low * fy);
      }
    }
  }
  return out.map((v) => v / total);
}

function textures(size: number, height: Float32Array, tone: [number, number], slope: number) {
  const make = (
    pixel: (i: number, x: number, y: number) => [number, number, number],
    srgb: boolean,
  ) => {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        data.set([...pixel(i, x, y).map((v) => Math.max(0, Math.min(255, v * 255))), 255], i * 4);
      }
    const texture = new THREE.DataTexture(data, size, size);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 8;
    if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  };
  const at = (x: number, y: number) =>
    nth(height, ((y + size) % size) * size + ((x + size) % size));
  return {
    map: make((i) => {
      const v = tone[0] + (tone[1] - tone[0]) * nth(height, i);
      return [v, v, v];
    }, true),
    normalMap: make((_, x, y) => {
      const across = (at(x - 1, y) - at(x + 1, y)) * slope;
      const up = (at(x, y - 1) - at(x, y + 1)) * slope;
      const long = 2 * Math.hypot(across, up, 1);
      return [across / long + 0.5, up / long + 0.5, 1 / long + 0.5];
    }, false),
  };
}

/** A block with worn edges whose front can be reshaped to any four corners. */
export class Block {
  readonly geometry: THREE.BufferGeometry;
  private readonly place: THREE.Vector3[];
  private readonly facing: THREE.Vector3[];

  constructor(
    outline: Outline,
    private readonly size: [number, number],
    depth: number,
    wear: number,
    grain: number,
  ) {
    this.geometry = new RoundedBoxGeometry(size[0], size[1], depth, 2, wear);
    const vectors = (name: string) => {
      const attribute = this.geometry.getAttribute(name);
      return Array.from({ length: attribute.count }, (_, i) =>
        new THREE.Vector3().fromBufferAttribute(attribute, i),
      );
    };
    this.place = vectors("position");
    this.facing = vectors("normal");
    const uv = this.geometry.getAttribute("uv");
    for (const [i, { x, y, z }] of this.place.entries()) {
      const facing = nth(this.facing, i);
      const [nx, ny, nz] = [Math.abs(facing.x), Math.abs(facing.y), Math.abs(facing.z)];
      const [u, v] = nz >= nx && nz >= ny ? [x, y] : ny >= nx ? [x, z] : [z, y];
      uv.setXY(i, u * 0.7 + grain * 0.37, v * 0.7 + grain * 0.61);
    }
    this.shape(outline);
  }

  shape(outline: Outline) {
    // Corners go low left, high left, high right, low right. An outline that runs the other way is a mirror image.
    const area = outline.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = nth(outline, (i + 1) % 4);
      return sum + x * nextY - y * nextX;
    }, 0);
    const [p, q, r, s] = outline;
    const [a, b, c, d] = area > 0 ? [s, r, q, p] : [p, q, r, s];
    const position = this.geometry.getAttribute("position");
    const normal = this.geometry.getAttribute("normal");
    for (const [i, { x, y, z }] of this.place.entries()) {
      const [u, v] = [x / this.size[0] + 0.5, y / this.size[1] + 0.5];
      const mix = (k: 0 | 1) =>
        (1 - u) * ((1 - v) * a[k] + v * b[k]) + u * ((1 - v) * d[k] + v * c[k]);
      position.setXYZ(i, mix(0), mix(1), z);
      const alongU = (k: 0 | 1) => ((1 - v) * (d[k] - a[k]) + v * (c[k] - b[k])) / this.size[0];
      const alongV = (k: 0 | 1) => ((1 - u) * (b[k] - a[k]) + u * (c[k] - d[k])) / this.size[1];
      const { x: nx, y: ny, z: nz } = nth(this.facing, i);
      const turned = new THREE.Vector3(
        alongV(1) * nx - alongU(1) * ny,
        -alongV(0) * nx + alongU(0) * ny,
        nz,
      ).normalize();
      normal.setXYZ(i, turned.x, turned.y, turned.z);
    }
    position.needsUpdate = normal.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }
}

function fixedBlock(
  { outline, back, front }: Prism,
  wear: number,
  grain: number,
): THREE.BufferGeometry {
  const [a, b, c] = outline;
  const apart = (from: Point, to: Point) => Math.hypot(from[0] - to[0], from[1] - to[1]);
  const block = new Block(outline, [apart(b, c), apart(a, b)], front - back, wear, grain);
  return block.geometry.translate(0, 0, (front + back) / 2);
}

function backdrop(): THREE.BufferGeometry {
  // High enough for a phone held upright, and six whole repeats of the plaster above 14 m so the grain stays put.
  const profile: Point[] = [[WALL, 14 + 6 / 0.22]];
  const bend = 0.5;
  for (let i = 0; i <= 14; i++) {
    const turn = ((i / 14) * Math.PI) / 2;
    profile.push([WALL + bend - bend * Math.cos(turn), FLOOR + bend - bend * Math.sin(turn)]);
  }
  profile.push([30, FLOOR]);
  const shape = new THREE.PlaneGeometry(60, 1, 1, profile.length - 1);
  const [position, uv] = [shape.getAttribute("position"), shape.getAttribute("uv")];
  let run = 0;
  let before = nth(profile, 0);
  profile.forEach(([z, y], i) => {
    run += Math.hypot(z - before[0], y - before[1]);
    before = [z, y];
    for (const j of [0, 1]) {
      position.setXYZ(i * 2 + j, (j - 0.5) * 60, y, z);
      uv.setXY(i * 2 + j, (j - 0.5) * 60 * 0.22, run * 0.22);
    }
  });
  shape.computeVertexNormals();
  return shape;
}

export function buildLook() {
  const stoneGrain = textures(512, noise(512, 6, 6, 7), [0.88, 1.02], 9);
  const plaster = textures(512, noise(512, 3, 7, 21), [0.93, 1.05], 5);
  const material = (
    color: string,
    roughness: number,
    grain: ReturnType<typeof textures>,
    bump: number,
  ) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      ...grain,
      normalScale: new THREE.Vector2(bump, bump),
    });
  const stone = material(COLOR.stone, 0.85, stoneGrain, 0.5);
  const red = material(COLOR.red, 0.55, stoneGrain, 0.12);
  const wall = material(COLOR.wall, 0.9, plaster, 0.35);
  const brass = new THREE.MeshStandardMaterial({
    color: COLOR.brass,
    roughness: 0.35,
    metalness: 0.25,
  });

  const scene = new THREE.Scene();
  const solid = (
    geometry: THREE.BufferGeometry,
    made: THREE.Material,
    parent: THREE.Object3D = scene,
  ) => {
    const mesh = new THREE.Mesh(geometry, made);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  solid(backdrop(), wall).castShadow = false;
  for (const [i, prism] of brackets.entries()) solid(fixedBlock(prism, 0.014, 40 + i), stone);
  const wooden = (curve: CurveName) =>
    solid(mergeGeometries(frame(curve).map((prism, i) => fixedBlock(prism, 0.005, i * 0.7))), red);

  // Light: the sun, the sky from above, and the sun's light coming back off the blue wall.
  const sun = new THREE.DirectionalLight(COLOR.sun, 4.1);
  sun.castShadow = true;
  const { camera } = sun.shadow;
  camera.left = camera.bottom = -7;
  camera.right = camera.top = 7;
  camera.near = 1;
  camera.far = 40;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target, new THREE.HemisphereLight("#d5dcff", "#6a62e8", 1.45));
  const wallGlow = new THREE.DirectionalLight("#5d62ff", 1.6);
  wallGlow.position.set(-0.2, -0.35, -1);
  scene.add(wallGlow);

  return {
    scene,
    solid,
    stone,
    red,
    brass,
    sun,
    frames: { circle: wooden("circle"), chain: wooden("chain") },
  };
}
