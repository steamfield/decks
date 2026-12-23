import { installTheme, resolveTheme } from "@steamfield/decks/kit";
import { defineTransition, duration, ease, gsap } from "@steamfield/decks/motion";

installTheme(resolveTheme());

defineTransition("keystroke", ({ from, to, shared, direction, restore }) => {
  const back = direction === "backward";
  const seconds = back ? duration.base : duration.long;
  const track = gsap.timeline({ paused: true });
  const leavingBoundary = from.root.querySelector(".crossing") !== null;
  const key = shared.get("arrow");
  if (key?.from.el instanceof HTMLElement && key.to.el instanceof HTMLElement) {
    const a = key.from.el;
    const b = key.to.el;
    restore(a, ["visibility"]);
    restore(b, ["transform", "transformOrigin", "translate", "scale", "rotate", "zIndex"]);
    a.style.visibility = "hidden";
    const face = b.querySelector("kbd");
    if (face) {
      restore(face, ["transform", "translate", "scale", "rotate"]);
      track
        .fromTo(face, { y: 0 }, { y: 18, duration: seconds * 0.14, ease: ease.land }, 0)
        .to(face, { y: 0, duration: seconds * 0.46, ease: ease.soft });
    }
    track.fromTo(
      b,
      {
        x: a.offsetLeft - b.offsetLeft,
        y: a.offsetTop - b.offsetTop,
        scale: a.offsetWidth / b.offsetWidth,
        transformOrigin: "top left",
        zIndex: 2,
      },
      { x: 0, y: 0, scale: 1, duration: seconds * (leavingBoundary ? 0.65 : 1), ease: ease.heavy },
      leavingBoundary ? seconds * 0.35 : 0,
    );
  }
  const stacked =
    !from.root.querySelector(".cover,.crossing") && !to.root.querySelector(".cover,.crossing");
  for (const scene of [from, to]) {
    const entering = scene === to;
    for (const { el, role } of scene.pieces) {
      restore(el, ["clipPath", "transform", "translate", "scale", "rotate"]);
      const heading = role === "heading";
      const open = { clipPath: "inset(-20% -20% -20% -20%)" };
      const closed = {
        clipPath: entering ? "inset(-20% -20% 120% -20%)" : "inset(120% -20% -20% -20%)",
      };
      const start = heading
        ? (entering ? 0.18 : 0.56) * (leavingBoundary ? 0.5 : 1)
        : entering
          ? 0.52
          : 0;
      const span = heading ? (leavingBoundary ? 0.16 : 0.26) : 0.45;
      track.fromTo(
        el,
        entering ? closed : open,
        { ...(entering ? open : closed), duration: seconds * span, ease: ease.draw },
        start * seconds,
      );
      const travel = heading ? (stacked ? 170 : 0) : 52;
      track.fromTo(
        el,
        { y: entering ? travel : 0 },
        { y: entering ? 0 : -travel, duration: seconds, ease: ease.draw },
        0,
      );
    }
  }
  return {
    durationMs: seconds * 1000,
    seek: (ms) => track.time(ms / 1000),
    dispose: () => track.kill(),
  };
});
