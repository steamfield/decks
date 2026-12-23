/** A focused control and two live surfaces share the slide lifecycle. */
import { useSlide, Video } from "@steamfield/decks";
import { useLayoutEffect, useRef } from "react";
export function Player({ label }: { label: string }) {
  const { isActive } = useSlide();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx || !isActive) return;
    let frame = 0;
    const paint = () => {
      ctx.fillRect(0, 0, 20, 20);
      frame = requestAnimationFrame(paint);
    };
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, [isActive]);
  return (
    <>
      <input aria-label={`${label} notes`} />
      <canvas ref={ref} aria-label={`${label} paint`} />
      <Video src="/clip.mp4" loop label={label} />
    </>
  );
}
