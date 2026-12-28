/**
 * Holds the one canvas of the talk. The active slide borrows it, so the camera can move from slide to
 * slide without a cut and the page never has more than one graphics context. Whatever goes wrong, the
 * canvas comes off the slide and the still behind it is what the room sees.
 */
import type { Player, StateName } from "./player";

interface Host {
  element: HTMLElement;
  state: StateName;
  /** Screen pixels per slide pixel. */
  scale: number;
}

const MOST_PIXELS = 2560 * 1440;
const SLOW = 24; // ms a frame, worth drawing fewer pixels for
const TOO_SLOW = 45; // ms a frame at the smallest size, worse than a still
const STALLED = 400; // a frame this long means the processor is doing the drawing
const SMALLEST = 0.4;

let canvas: HTMLCanvasElement | null = null;
let player: Player | null = null;
let opening = false;
let failed: "for good" | "too slow" | null = null;
let host: Host | null = null;
let frame = 0;
let last = 0;
let quality = 1;
let times: number[] = [];

function giveUp(cause: unknown, why: "for good" | "too slow" = "for good") {
  console.warn("The scene stopped, so the slides show stills:", cause);
  failed = why;
  cancelAnimationFrame(frame);
  frame = 0;
  canvas?.remove();
  canvas = null;
  const old = player;
  player = null;
  try {
    old?.close();
  } catch {
    // A lost context can't always be cleaned up, and there is nothing left to save.
  }
}

async function open() {
  opening = true;
  const made = document.createElement("canvas");
  made.setAttribute("aria-hidden", "true");
  made.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    if (canvas === made) giveUp("the graphics context was lost");
  });
  try {
    const { openPlayer } = await import("./player");
    player = await openPlayer(made);
    canvas = made;
    if (host) show(host);
  } catch (error) {
    giveUp(error);
  } finally {
    opening = false;
  }
}

function paint() {
  if (!host || !player || !canvas) return;
  const { clientWidth: width, clientHeight: height } = host.element;
  if (!width || !height) return;
  const full = host.scale * window.devicePixelRatio;
  const limit = Math.min(1, Math.sqrt(MOST_PIXELS / (width * height * full * full)));
  const density = full * limit * quality;
  player.draw(
    width,
    height,
    Math.round(width * density),
    Math.round(height * density),
    quality === 1 ? 4096 : 2048,
  );
}

/** Draws fewer pixels when most frames are late, then gives way to the still. */
function judge(ms: number) {
  times.push(ms);
  const stalled = times.filter((time) => time > STALLED).length >= 3;
  if (!stalled && times.length < 45) return;
  const middle = times.toSorted((a, b) => a - b)[times.length >> 1] ?? 0;
  times = [];
  if (stalled || (quality <= SMALLEST && middle > TOO_SLOW))
    giveUp(`${Math.round(middle)} ms a frame`, "too slow");
  else if (middle > SLOW) quality = Math.max(SMALLEST, quality * 0.7);
}

function tick(now: number) {
  frame = requestAnimationFrame(tick);
  const passed = last ? now - last : 0;
  last = now;
  if (!player) return;
  // Coming back from a hidden window is one long frame. It says nothing about speed.
  if (passed > 0 && document.visibilityState === "visible" && passed < 4000) judge(passed);
  if (!player) return;
  try {
    player.advance(Math.min(passed, 50) / 1000);
    paint();
  } catch (error) {
    giveUp(error);
  }
}

function show(next: Host) {
  host = next;
  if (!player || !canvas) return;
  try {
    player.go(next.state);
    paint();
    if (canvas.parentElement !== next.element) next.element.append(canvas);
  } catch (error) {
    giveUp(error);
  }
}

export function enter(next: Host) {
  if (failed) return;
  show(next);
  if (!player && !opening) open();
  if (!frame) {
    last = 0;
    frame = requestAnimationFrame(tick);
  }
}

export function leave(element: HTMLElement) {
  if (host?.element !== element) return;
  host = null;
  cancelAnimationFrame(frame);
  frame = 0;
}

/** True until the scene has opened or failed, and until a change that a press set going is over. */
export function busy(): boolean {
  if (failed || !host) return false;
  return player ? player.moving() : true;
}

window.addEventListener("resize", () => {
  if (failed !== "too slow") return;
  failed = null;
  quality = SMALLEST;
  times = [];
  if (host) enter(host);
});

/** For scripts/stills.mjs: the end of a click, drawn large enough for a 4:3 and a 21:9 window. */
if (import.meta.env.DEV) {
  Object.assign(window, {
    async archStill(state: StateName, width: number, height: number, density: number) {
      const { openPlayer } = await import("./player");
      const sheet = document.createElement("canvas");
      const own = await openPlayer(sheet);
      own.pose(state);
      own.draw(width, height, width * density, height * density, 4096);
      const data = sheet.toDataURL("image/webp", 0.86);
      own.close();
      return data;
    },
  });
}
