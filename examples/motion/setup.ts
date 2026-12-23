import { installTheme, resolveTheme } from "@steamfield/decks/kit";
import { defineTransition, duration, ease, gsap } from "@steamfield/decks/motion";

installTheme(resolveTheme());

// A paused timeline lets the host scrub the same wipe in either direction.
defineTransition("harbor", ({ from, to, direction, restore }) => {
  const back = direction === "backward";
  const timeline = gsap.timeline({ paused: true });
  const length = back ? duration.base : duration.slow;
  const edge = back ? "0 0 0 100%" : "0 100% 0 0";
  const opposite = back ? "0 100% 0 0" : "0 0 0 100%";
  for (const scene of [from, to]) restore(scene.root, ["clip-path"]);
  timeline.fromTo(
    from.root,
    { clipPath: "inset(0 0 0 0)" },
    { clipPath: `inset(${opposite})`, duration: length, ease: ease.heavy },
    0,
  );
  timeline.fromTo(
    to.root,
    { clipPath: `inset(${edge})` },
    { clipPath: "inset(0 0 0 0)", duration: length, ease: ease.heavy },
    0,
  );
  return {
    durationMs: length * 1000,
    seek(ms) {
      timeline.time(ms / 1000);
    },
    dispose() {
      timeline.kill();
    },
  };
});
