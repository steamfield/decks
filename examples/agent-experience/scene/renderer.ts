/** The WebGL program that draws the room, and the drawings it reads. */
import type { Pose } from "./move";
import { type Light, PAGE, REGION } from "./scene";
import { FRAGMENT, VERTEX } from "./shader";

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
}

export type WordSheet = "staying" | "leaving" | "arriving";
type Draw = (context: CanvasRenderingContext2D) => void;

export interface Renderer {
  /** Redraws the holes in the wall. */
  holes(draw: Draw): void;
  /** Redraws one sheet of painted words. */
  words(sheet: WordSheet, draw: Draw): void;
  render(pose: Pose, moment: Moment): void;
}

const SHEETS = ["holes", "staying", "leaving", "arriving"] as const;
const SAMPLERS = {
  holes: "uHoles",
  staying: "uStaying",
  leaving: "uLeaving",
  arriving: "uArriving",
};
/** Texels to a page pixel. Words are finer than the wall, so they stay crisp on a large screen. */
const WORD_DETAIL = 2;

/** @throws {Error} when WebGL2 is unavailable or the shader does not build, with the driver's log. */
export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
  });
  if (!gl) throw new Error("WebGL2 is not available in this browser.");
  const program = link(gl);
  // biome-ignore lint/correctness/useHookAtTopLevel: a WebGL call, not a React hook.
  gl.useProgram(program);
  const locations = new Map<string, WebGLUniformLocation | null>();
  const uniform = (name: string) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
    return locations.get(name) ?? null;
  };

  const sheets = SHEETS.map((name, unit) => {
    gl.uniform1i(uniform(SAMPLERS[name]), unit);
    return name === "holes"
      ? createSheet(gl, REGION, 1)
      : createSheet(gl, { x: 0, y: 0, ...PAGE }, WORD_DETAIL);
  });
  const [holes, staying, leaving, arriving] = sheets;
  if (!holes || !staying || !leaving || !arriving)
    throw new Error("A sheet of the wall is missing.");
  const words = { staying, leaving, arriving };

  return {
    holes: (draw) => holes.redraw(draw),
    words: (sheet, draw) => words[sheet].redraw(draw),
    render(pose, { view, seconds, grain }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      sheets.forEach(({ texture }, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
      });
      gl.uniform4f(uniform("uView"), view.width / canvas.width, view.left, view.top, canvas.height);
      gl.uniform1f(uniform("uZoom"), pose.zoom);
      gl.uniform1f(uniform("uWalked"), pose.walked);
      gl.uniform1f(uniform("uTime"), seconds);
      gl.uniform1f(uniform("uGrain"), grain);
      gl.uniform2f(uniform("uGone"), pose.leaving.gone, pose.leaving.dx);
      gl.uniform2f(uniform("uHere"), pose.arriving.here, pose.arriving.dx);
      gl.uniform1f(uniform("uEdge"), pose.edge);
      setLight(gl, uniform, pose);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/** Where the viewer stands is one thing for the whole view; the rest of a light has two sides. */
const PLACE = ["floor", "thick", "near", "eye", "sun"] as const;
const HOUR = ["haze", "ambient", "sunlight", "glow", "cloud", "stars"] as const;
const COLORS = ["top", "mid", "low", "sunColor"] as const;

function setLight(
  gl: WebGL2RenderingContext,
  uniform: (name: string) => WebGLUniformLocation | null,
  { light, hours }: Pose,
) {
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

/** A 2D canvas in page pixels and the mipmapped texture it is copied to. */
function createSheet(
  gl: WebGL2RenderingContext,
  area: { x: number; y: number; width: number; height: number },
  detail: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = area.width * detail;
  canvas.height = area.height * detail;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("A 2D canvas is not available in this browser.");
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texStorage2D(
    gl.TEXTURE_2D,
    1 + Math.floor(Math.log2(canvas.width)),
    gl.RGBA8,
    canvas.width,
    canvas.height,
  );
  const redraw = (draw: Draw) => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(detail, 0, 0, detail, -area.x * detail, -area.y * detail);
    draw(context);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  redraw(() => {});
  return { texture, redraw };
}

function link(gl: WebGL2RenderingContext): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("The WebGL context was lost before the room was built.");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error(`The room's shader does not compile: ${gl.getShaderInfoLog(shader)}`);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(`The room's shader does not link: ${gl.getProgramInfoLog(program)}`);
  return program;
}
