import { installTheme, resolveTheme } from "@steamfield/decks/kit";
import { defineTransition, duration, ease, gsap } from "@steamfield/decks/motion";

installTheme(resolveTheme({ extends: "classic" }));

// A paused timeline lets the host scrub the same wipe in either direction.
defineTransition("harbor", ({ from, to, direction, restore }) => {
  const back = direction === "backward";
  const wipe = { progress: 0 };
  const length = back ? duration.base : duration.slow;
  const tween = gsap.to(wipe, { progress: 1, paused: true, duration: length, ease: ease.heavy });
  for (const scene of [from, to]) restore(scene.root, ["clip-path"]);
  return {
    durationMs: length * 1000,
    seek(ms) {
      tween.time(ms / 1000);
      const edge = (back ? 1 - wipe.progress : wipe.progress) * 100;
      const left = back ? from : to;
      const right = back ? to : from;
      left.root.style.clipPath = `inset(0 ${100 - edge}% 0 0)`;
      right.root.style.clipPath = `inset(0 0 0 ${edge}%)`;
    },
    dispose() {
      tween.kill();
    },
  };
});
