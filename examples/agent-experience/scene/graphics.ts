/** The WebGL pieces the room's renderer is put together from. */
import { VERTEX } from "./shader/common";

export interface Size {
  readonly width: number;
  readonly height: number;
}

export type Draw = (context: CanvasRenderingContext2D) => void;

/** Where a program keeps a uniform, by name. */
export type Uniforms = (name: string) => WebGLUniformLocation | null;

export interface Graphics {
  readonly canvas: HTMLCanvasElement;
  readonly gl: WebGL2RenderingContext;
}

/** @throws {Error} when this browser has no WebGL2, or cannot draw into pictures brighter than white. */
export function openGraphics(): Graphics {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
  });
  if (!gl) throw new Error("WebGL2 is not available in this browser.");
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float"))
    throw new Error("This browser cannot draw light brighter than its screen.");
  return { canvas, gl };
}

/** One full-screen program and the textures it reads. */
export function createPass(
  gl: WebGL2RenderingContext,
  fragment: string,
  textures: Readonly<Record<string, WebGLTexture>>,
) {
  const program = link(gl, fragment);
  const locations = new Map<string, WebGLUniformLocation | null>();
  const uniform: Uniforms = (name) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
    return locations.get(name) ?? null;
  };
  const units = Object.entries(textures);
  return {
    draw(size: Size, set: (uniform: Uniforms) => void) {
      gl.viewport(0, 0, size.width, size.height);
      // biome-ignore lint/correctness/useHookAtTopLevel: a WebGL call, not a React hook.
      gl.useProgram(program);
      units.forEach(([name, texture], unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(uniform(name), unit);
      });
      set(uniform);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/** Pictures a pass draws into and a later one reads, with room for light brighter than white. */
export function createTarget(gl: WebGL2RenderingContext, count: number) {
  const buffer = gl.createFramebuffer();
  const attachments = Array.from({ length: count }, (_, k) => gl.COLOR_ATTACHMENT0 + k);
  const textures = attachments.map(() => gl.createTexture());
  let drawn = { width: 0, height: 0 };
  for (const texture of textures) {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  return {
    textures,
    /**
     * Makes the next pass draw here, at this size.
     *
     * @throws {Error} when the graphics card has no room for it.
     */
    into({ width, height }: Size) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      if (drawn.width === width && drawn.height === height) return;
      drawn = { width, height };
      gl.activeTexture(gl.TEXTURE0);
      textures.forEach((texture, k) => {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0 + k,
          gl.TEXTURE_2D,
          texture,
          0,
        );
      });
      gl.drawBuffers(attachments);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      if (status !== gl.FRAMEBUFFER_COMPLETE)
        throw new Error(`A ${width}x${height} picture could not be made: ${status}.`);
    },
    /** Makes the smaller copies that blurs read. */
    shrink() {
      gl.activeTexture(gl.TEXTURE0);
      for (const texture of textures) {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
    },
  };
}

/** A 2D canvas in page pixels and the mipmapped texture it is copied to. */
export function createSheet(
  gl: WebGL2RenderingContext,
  area: Size & { readonly x: number; readonly y: number },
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

function link(gl: WebGL2RenderingContext, fragment: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fragment],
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
