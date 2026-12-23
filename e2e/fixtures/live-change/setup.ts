/** Deck-authored tracks and a record of what the public API supplied. */
import { defineTransition } from "@steamfield/decks";
import { installTheme, resolveTheme } from "@steamfield/decks/kit";
import { gsap } from "@steamfield/decks/motion";

installTheme(resolveTheme());
const mode = new URLSearchParams(location.search).get("mode");
declare global {
  interface Window {
    changes: string[];
    measurements: { text: string | null; box: object }[];
    grounds: HTMLElement[];
    disposals: number;
  }
}
window.changes = [];
window.disposals = 0;
defineTransition("travel", ({ from, to, restore, budgetMs, shared }) => {
  window.measurements = to.pieces.map(({ el, box }) => ({ text: el.textContent, box }));
  window.grounds = [from.ground, to.ground];
  window.changes.push(`${to.root.dataset.deckSlide} ${to.pieces.map((p) => p.role).join(",")}`);
  for (const [name, pair] of shared)
    window.changes.push(`${name} ${pair.from.role} ${pair.to.role}`);
  const durationMs = mode === "invalid" ? -1 : mode === "long" ? 6000 : Math.min(budgetMs, 800);
  const target = to.pieces[0]?.el;
  if (!target) throw new Error("Empty arriving slide");
  for (const piece of [...from.pieces, ...to.pieces]) restore(piece.el, ["translate", "opacity"]);
  target.style.opacity = "0.7";
  if (mode === "build") throw new Error("failed build");
  const tween =
    mode === "gsap"
      ? gsap.fromTo(target, { opacity: 0 }, { opacity: 1, paused: true, duration: 1, ease: "none" })
      : undefined;
  const animation =
    mode === "waapi" ? target.animate([{ opacity: 0 }, { opacity: 1 }], durationMs) : undefined;
  animation?.pause();
  const canvas = mode === "canvas" ? document.createElement("canvas") : undefined;
  if (canvas) to.root.append(canvas);
  return {
    durationMs,
    entranceAtMs: 320,
    seek(ms) {
      if (mode === "late" && ms > 0) throw new Error("failed late");
      if (mode === "seek") throw new Error("failed seek");
      const t = ms / durationMs;
      for (const piece of from.pieces) {
        piece.el.style.translate = `0 ${-120 * t}px`;
        piece.el.style.opacity = String(1 - t);
      }
      for (const piece of to.pieces) {
        piece.el.style.translate = `0 ${120 * (1 - t)}px`;
        piece.el.style.opacity = String(t);
      }
      tween?.progress(t);
      if (animation) animation.currentTime = ms;
      canvas?.getContext("2d")?.fillRect(0, 0, 100 * t, 10);
    },
    dispose() {
      window.disposals++;
      tween?.kill();
      animation?.cancel();
      canvas?.remove();
      if (mode === "dispose") throw new Error("failed dispose");
    },
  };
});
