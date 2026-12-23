/** Canvas interference patterns with a finite animation loop. */
import { registerSettleProbe, useSlide } from "@steamfield/decks";
import { duration, shouldTweenStep, useMotionMode } from "@steamfield/decks/motion";
import { useLayoutEffect, useRef } from "react";

function draw(ctx: CanvasRenderingContext2D, phase: number) {
  const palette = getComputedStyle(ctx.canvas);
  ctx.clearRect(0, 0, 1600, 640);
  for (let row = 0; row < 56; row++) {
    ctx.beginPath();
    ctx.strokeStyle = palette.getPropertyValue(row < 28 ? "--gallery-accent" : "--gallery-warm");
    ctx.lineWidth = 2;
    for (let x = 0; x <= 1600; x += 4) {
      const u = x / 1600;
      const envelope = Math.sin(Math.PI * u) ** 2;
      const wave = Math.sin(10 * u + row * 0.068 - phase * 3.5);
      const curl = Math.cos(17 * u - row * 0.044 + phase * 2);
      ctx.lineTo(x, 210 + 4 * row + envelope * (wave * 141 + curl * 64));
    }
    ctx.stroke();
  }
}

/** Draw the requested pose immediately when navigation skips a beat. */
export function WaveField() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { clicks, isActive, renderContext } = useSlide();
  const mode = useMotionMode();
  const previous = useRef(-1);
  const phase = useRef(0);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const from = previous.current;
    previous.current = clicks;
    if (mode === "instant" || !shouldTweenStep(from, clicks, isActive, renderContext)) {
      phase.current = clicks;
      draw(ctx, clicks);
      return;
    }
    const start = performance.now();
    const initial = phase.current;
    const length = 1000 * (clicks < from ? duration.base : duration.slow * 1.5);
    const release = registerSettleProbe(() => true, "wave field");
    const frame = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / length));
      phase.current = initial + (clicks - initial) * p * p * (3 - 2 * p);
      draw(ctx, phase.current);
      if (p < 1) id = requestAnimationFrame(frame);
      else release();
    };
    let id = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(id);
      release();
    };
  }, [clicks, isActive, mode, renderContext]);
  return (
    <canvas ref={canvas} width={1600} height={640} role="img" aria-label="Interfering waves" />
  );
}
