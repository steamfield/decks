import { createLiveCanvas, duration } from "@steamfield/decks/motion";
import { inset, radius, turn } from "../data/wheel";
import { drawing, startAngle, type View } from "./drawing";

/** The wheel in its ring, rolling once around every nine seconds. */
export const wheel = createLiveCanvas({
  name: "Rolling wheel",
  async open(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Cannot open the wheel's 2D canvas");
    let view: View | undefined;
    let angle = startAngle;
    let distance = radius;
    let target = radius;
    return {
      show(next: View, pin: number) {
        if (view !== next) distance = pin;
        view = next;
        target = pin;
      },
      start(seen: boolean) {
        if (!seen) return;
        distance = target;
        angle = startAngle;
      },
      moving: () => distance !== target,
      resize({ width, height, ratio }: { width: number; height: number; ratio: number }) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      },
      draw(_seconds: number, step: number) {
        if (!view) return false;
        angle += (step * turn) / 9;
        const speed = (radius - inset) / (target === radius ? duration.long : duration.base);
        distance +=
          Math.sign(target - distance) * Math.min(Math.abs(target - distance), step * speed);
        const scale = canvas.width / 1020;
        ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
        ctx.clearRect(-510, -510, 1020, 1020);
        for (const {
          d,
          fill,
          stroke,
          width,
          transform: [x, y, a],
        } of drawing(view, angle, distance)) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(a);
          const path = new Path2D(d);
          if (fill) {
            ctx.fillStyle = fill;
            ctx.fill(path);
          }
          if (stroke) {
            ctx.strokeStyle = stroke;
            ctx.lineWidth = width;
            ctx.stroke(path);
          }
          ctx.restore();
        }
        return true;
      },
    };
  },
});
