import { installTheme, resolveTheme } from "@steamfield/decks/kit";
import { defineTransition, duration, ease, gsap } from "@steamfield/decks/motion";

installTheme(resolveTheme({ fonts: { mono: "IBM Plex Mono" } }));

defineTransition("keystroke", ({ from, to, direction, restore }) => {
  const sign = direction === "forward" ? 1 : -1;
  const seconds = sign === 1 ? duration.long + duration.base : duration.base;
  const strip = sign === 1 ? from.root : to.root;
  const next = sign === 1 ? to.root : from.root;
  if (strip.querySelector(".filmstrip") && next.querySelector(".reservations")) {
    const key = strip.querySelector<HTMLElement>(".traveller");
    const flash = strip.querySelector<HTMLElement>(".photon");
    const beam = strip.querySelector<HTMLElement>(".conduit>div");
    const flight = gsap.timeline({ paused: true });
    for (const el of [strip, next, key, flash, beam]) {
      if (el)
        restore(el, [
          "transform",
          "translate",
          "rotate",
          "scale",
          "transform-origin",
          "visibility",
          "z-index",
          "width",
        ]);
    }
    const cross = seconds * 0.52;
    const focus = { duration: seconds - cross, ease: ease.heavy };
    if (key) {
      flight.fromTo(key, { x: 0, y: 0 }, { x: 634, y: 122, duration: cross, ease: ease.draw }, 0);
      flight.fromTo(
        key,
        { scale: 1 },
        { scale: 0, duration: cross * 0.52, ease: ease.heavy },
        cross * 0.48,
      );
    }
    if (flash) {
      flight.fromTo(flash, { x: 0 }, { x: 634.5, duration: cross, ease: ease.draw }, 0);
      flight.fromTo(flash, { scale: 1 }, { scale: 0.43, duration: cross, ease: ease.heavy }, 0);
    }
    if (beam)
      flight.fromTo(beam, { width: 450 }, { width: 1084.5, duration: cross, ease: ease.draw }, 0);
    flight.fromTo(
      strip,
      { scale: 1, transformOrigin: "0 0", x: 0, y: 0 },
      { scale: 1 / 0.43, x: -1020 / 0.43, y: -417 / 0.43, ...focus },
      cross,
    );
    flight.fromTo(
      next,
      { x: 1020, y: 417, scale: 0.43, transformOrigin: "0 0", zIndex: 3 },
      { x: 0, y: 0, scale: 1, ...focus },
      cross,
    );
    return {
      durationMs: seconds * 1000,
      seek: (ms) => {
        const time = sign === 1 ? ms / 1000 : seconds - ms / 1000;
        flight.time(time);
        next.style.visibility = time < cross ? "hidden" : "visible";
        if (flash) flash.style.visibility = time < cross ? "visible" : "hidden";
      },
      // kill() would leave gsap remembering these poses for the next change of the same slide.
      dispose: () => flight.revert(),
    };
  }
  const track = gsap.timeline({ paused: true });
  const held: Animation[] = [];
  /** Sets one length on `el` over whatever its component writes inline. */
  function hold(el: HTMLElement, property: "left" | "width") {
    const effect = new KeyframeEffect(el, null, { duration: 1, fill: "both" });
    const animation = new Animation(effect);
    animation.pause();
    held.push(animation);
    return { to: (px: number) => effect.setKeyframes({ [property]: [`${px}px`, `${px}px`] }) };
  }
  const lead = { u: 0 };
  track.to(lead, { u: 1, duration: seconds, ease: ease.draw }, 0);
  const start = from.root.querySelector<HTMLElement>(".photon");
  const end = to.root.querySelector<HTMLElement>(".photon");
  for (const scene of [from, to]) {
    const incoming = scene === to;
    const root = scene.root;
    const offset = incoming ? sign * root.offsetWidth : 0;
    const move = -sign * root.offsetWidth;
    restore(root, ["transform", "translate", "rotate", "scale"]);
    track.fromTo(root, { x: offset }, { x: offset + move, duration: seconds, ease: ease.draw }, 0);
    const film = root.querySelector(".filmstrip");
    if (film) {
      restore(film, ["transform", "translate", "rotate", "scale", "transform-origin"]);
      track.fromTo(
        film,
        { scale: incoming ? 1.48 : 1, transformOrigin: "450px 732px" },
        { scale: incoming ? 1 : 1.48, duration: seconds, ease: ease.draw },
        0,
      );
    }
    const title = root.querySelector("h1");
    if (title) {
      restore(title, ["transform", "translate", "rotate", "scale"]);
      track.fromTo(
        title,
        { x: incoming ? sign * 108 : 0 },
        { x: incoming ? 0 : -sign * 108, duration: seconds, ease: ease.draw },
        0,
      );
    }
  }
  const lights = [start, end].map((pulse, i) => {
    if (!pulse || !start || !end) return null;
    const bar = pulse.parentElement?.querySelector<HTMLElement>(".conduit>div");
    const width = from.root.offsetWidth;
    const string = pulse.parentElement?.querySelector(".string polyline");
    const film = pulse.closest(".filmstrip");
    if (string) restore(string, ["transform", "translate", "rotate", "scale", "transform-origin"]);
    const startX = start.offsetLeft;
    const delta = end.offsetLeft - startX;
    // A press during a beat leaves the slide's own tween writing these styles. An animation wins.
    const place = hold(pulse, "left");
    const extend = bar && hold(bar, "width");
    return (t: number) => {
      const world =
        startX + delta * lead.u + sign * ((lead.u - i) * width + 85 * Math.sin(Math.PI * t));
      const remaining = Math.abs(lead.u - i);
      const x = film ? 450 + (world - 450) / (1 + 0.48 * remaining) : world;
      if (string && string instanceof SVGElement) {
        string.style.transformOrigin = "0 732px";
        string.style.transform = `scaleY(${Math.max(0.001, 1 - remaining * 12)})`;
      }
      place.to(x);
      extend?.to(Math.max(0, Math.min(width, x)));
    };
  });
  return {
    durationMs: seconds * 1000,
    seek: (ms) => {
      track.time(ms / 1000);
      for (const light of lights) light?.(ms / (seconds * 1000));
    },
    dispose: () => {
      track.revert();
      for (const animation of held) animation.cancel();
    },
  };
});
