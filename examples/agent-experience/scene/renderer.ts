/** Draws the room: the passes a frame goes through, and the drawings they read. */
import {
  createPass,
  createSheet,
  createTarget,
  type Draw,
  type Graphics,
  type Size,
  type Uniforms,
} from "./graphics";
import type { Pose } from "./move";
import { type Light, PAGE, REGION } from "./scene";
import { AIR } from "./shader/air";
import { FLOOR_MAP, ONTO_FLOOR, ONTO_WALL, WALL_MAP } from "./shader/bounce";
import { DEVELOP } from "./shader/develop";
import { FRAME } from "./shader/frame";
import { WALL } from "./shader/wall";
import { LETTERED } from "./shader/words";
import { createSurface, type Surfaces } from "./surfaces";

/** Which part of the page the canvas shows. */
export interface View {
  readonly width: number;
  /** Page pixels to the left of and above the page. */
  readonly left: number;
  readonly top: number;
}

/** What changes on a frame besides the pose. */
export interface Moment {
  readonly view: View;
  readonly seconds: number;
  readonly grain: number;
  /** How much of the painted words shows: 0 leaves only their shadows. */
  readonly paint: number;
}

export type WordSheet = "staying" | "leaving" | "arriving";

export interface Renderer {
  /** Redraws the holes in the wall. */
  holes(draw: Draw): void;
  /** Redraws the niches of shut openings. */
  niches(draw: Draw): void;
  /** Redraws one sheet of painted words. */
  words(sheet: WordSheet, draw: Draw): void;
  /** @throws {Error} when the graphics card has no room for a picture of the canvas's size. */
  render(pose: Pose, moment: Moment): void;
}

/** Texels to a page pixel. Words are finer than the wall, so they stay crisp on a large screen. */
const WORD_DETAIL = 2;

/**
 * Draws the room in seven passes: the holes as words cross them, light that bounces off the floor
 * and up the wall, the wall, the haze, the whole picture with its floor, and the picture developed
 * the way a camera would.
 *
 * @throws {Error} when a shader does not build, with the driver's log.
 */
export function createRenderer({ canvas, gl }: Graphics, surfaces: Surfaces): Renderer {
  const holes = createSheet(gl, REGION, 1);
  const page = { x: 0, y: 0, ...PAGE };
  const niches = createSheet(gl, page, 1);
  const words = {
    staying: createSheet(gl, page, WORD_DETAIL),
    leaving: createSheet(gl, page, WORD_DETAIL),
    arriving: createSheet(gl, page, WORD_DETAIL),
  };
  const stone = createSurface(gl, surfaces.wall);
  const slab = createSurface(gl, surfaces.floor);

  const lettered = createTarget(gl, 1);
  const floorMap = createTarget(gl, 2);
  const wallMap = createTarget(gl, 1);
  const wall = createTarget(gl, 1);
  const air = createTarget(gl, 1);
  const picture = createTarget(gl, 1);
  const [passing] = lettered.textures;
  const [sunny, skylit] = floorMap.textures;
  const [bounce] = wallMap.textures;
  const [wallSeen] = wall.textures;
  const [airSeen] = air.textures;
  const [taken] = picture.textures;
  if (!passing || !sunny || !skylit || !bounce || !wallSeen || !airSeen || !taken)
    throw new Error("The WebGL context was lost before the room was built.");

  const wordSheets = {
    uStaying: words.staying.texture,
    uLeaving: words.leaving.texture,
    uArriving: words.arriving.texture,
  };
  const light = { uHoles: holes.texture, uPassing: passing };
  const passes = {
    lettered: createPass(gl, LETTERED, { uHoles: holes.texture, ...wordSheets }),
    ontoFloor: createPass(gl, ONTO_FLOOR, light),
    ontoWall: createPass(gl, ONTO_WALL, { uSunny: sunny, uSkylit: skylit }),
    wall: createPass(gl, WALL, {
      uHoles: holes.texture,
      uNiches: niches.texture,
      uStone: stone,
      uBounce: bounce,
    }),
    air: createPass(gl, AIR, light),
    frame: createPass(gl, FRAME, {
      ...light,
      uWall: wallSeen,
      uAir: airSeen,
      uSkylit: skylit,
      uSlab: slab,
    }),
    develop: createPass(gl, DEVELOP, {
      uPicture: taken,
      uStone: stone,
      ...wordSheets,
    }),
  };
  let frames = 0;
  /** Whether the holes or words have been redrawn since the last frame. A move redraws the holes on each. */
  let changed = true;

  return {
    holes(draw) {
      holes.redraw(draw);
      changed = true;
    },
    niches: (draw) => niches.redraw(draw),
    words(sheet, draw) {
      words[sheet].redraw(draw);
      changed = true;
    },
    render(pose, { view, seconds, grain, paint }) {
      const { width, height } = canvas;
      const half = { width: Math.ceil(width / 2), height: Math.ceil(height / 2) };
      frames = (frames + 1) % 1024;
      const run = (
        pass: ReturnType<typeof createPass>,
        size: Size,
        extra: (uniform: Uniforms) => void = () => {},
      ) => {
        pass.draw(size, (uniform) => {
          gl.uniform4f(uniform("uView"), view.width / size.width, view.left, view.top, size.height);
          gl.uniform2f(uniform("uSize"), size.width, size.height);
          gl.uniform1f(uniform("uZoom"), pose.zoom);
          gl.uniform1f(uniform("uWalked"), pose.walked);
          gl.uniform1f(uniform("uTime"), seconds);
          gl.uniform1f(uniform("uEdge"), pose.edge);
          setLight(gl, uniform, pose);
          extra(uniform);
        });
      };
      const handover = (uniform: Uniforms) => {
        gl.uniform2f(uniform("uGone"), pose.leaving.gone, pose.leaving.dx);
        gl.uniform2f(uniform("uHere"), pose.arriving.here, pose.arriving.dx);
      };
      if (changed) {
        lettered.into(REGION);
        run(passes.lettered, REGION, handover);
        lettered.shrink();
        changed = false;
      }
      floorMap.into(FLOOR_MAP);
      run(passes.ontoFloor, FLOOR_MAP);
      floorMap.shrink();
      wallMap.into(WALL_MAP);
      run(passes.ontoWall, WALL_MAP);
      wall.into(canvas);
      run(passes.wall, canvas, handover);
      wall.shrink();
      air.into(half);
      run(passes.air, half, (uniform) => gl.uniform1f(uniform("uFrame"), grain ? frames : 0));
      picture.into(canvas);
      run(passes.frame, canvas);
      picture.shrink();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      run(passes.develop, canvas, (uniform) => {
        handover(uniform);
        gl.uniform1f(uniform("uGrain"), grain);
        gl.uniform1f(uniform("uPaint"), paint);
      });
    },
  };
}

/** Where the viewer stands is one thing for the whole view; the rest of a light has two sides. */
const PLACE = ["floor", "thick", "near", "eye", "sun"] as const;
const HOUR = ["haze", "ambient", "sunlight", "glow", "cloud", "stars"] as const;
const COLORS = ["top", "mid", "low", "sunColor"] as const;

function setLight(gl: WebGL2RenderingContext, uniform: Uniforms, { light, hours }: Pose) {
  const at = (key: keyof Light) => uniform(`u${key.charAt(0).toUpperCase()}${key.slice(1)}`);
  for (const key of PLACE) {
    const value = light[key];
    if (typeof value === "number") gl.uniform1f(at(key), value);
    else gl.uniform2fv(at(key), [...value]);
  }
  for (const key of HOUR)
    gl.uniform1fv(
      at(key),
      hours.map((hour) => hour[key]),
    );
  for (const key of COLORS)
    gl.uniform3fv(
      at(key),
      hours.flatMap((hour) => [...hour[key]]),
    );
}
