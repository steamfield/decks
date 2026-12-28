/** A square whose proportions reveal a stretched drawing buffer. */
import { createLiveCanvas, duration, useLiveCanvas } from "@steamfield/decks/motion";

const stalled = new URLSearchParams(location.search).has("stalled");
const square = createLiveCanvas({
  name: "The square",
  open(canvas) {
    const gl = canvas.getContext("webgl2");
    if (!gl) throw new Error("The square needs WebGL 2.");
    return {
      start() {},
      resize({ width, height, ratio }) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      },
      draw() {
        if (stalled) return false;
        const { width, height } = canvas;
        const side = Math.round(Math.min(width, height) / 2);
        gl.disable(gl.SCISSOR_TEST);
        gl.clearColor(0, 1, 1, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor((width - side) / 2, (height - side) / 2, side, side);
        gl.clearColor(1, 0, 1, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return true;
      },
    };
  },
});

const fill = { position: "absolute", inset: 0, width: "100%", height: "100%" } as const;

/** Keeps the slide's own still ready while the shared scene opens and draws. */
export function Square({ still }: { still: "lime" | "yellow" }) {
  const { state, ref } = useLiveCanvas(square);
  return (
    <>
      <img
        alt={`${still} still`}
        src={`/${still}.svg`}
        style={{
          ...fill,
          opacity: state === "still" ? 1 : 0,
          transition: `opacity ${duration.slow}s`,
        }}
      />
      <div ref={ref} aria-hidden="true" style={fill} />
    </>
  );
}
