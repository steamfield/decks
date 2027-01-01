/** A live room: its idle sway and the view it is drawn from. What it shows is `moves.ts`. */
import type { DriftPath, DriftPose, LiveScene } from "@steamfield/decks/motion";
import { createCamera } from "./camera";
import { drawHoles, drawNiches, drawWords } from "./draw";
import type { Graphics } from "./graphics";
import { type Pose, sortSurface } from "./move";
import { createMoves, type Moves } from "./moves";
import { createRenderer } from "./renderer";
import { AHEAD, type Light, PAGE } from "./scene";
import type { Surfaces } from "./surfaces";

/** How long the view keeps leaning toward a pointer that has stopped moving. */
const LEAN_SECONDS = 2.5;

export interface Room extends LiveScene, Pick<Moves, "show" | "restate"> {
  /**
   * Starts the camera's slow move for the slide that now has the room, or holds it still. `still`
   * says where the slide's own still is, for when the room takes over from it.
   */
  drift(path: DriftPath | undefined, still: () => DriftPose): void;
}

/** @throws {Error} when a shader does not build, with the driver's message. */
export function openRoom(graphics: Graphics, surfaces: Surfaces): Room {
  const { canvas } = graphics;
  const renderer = createRenderer(graphics, surfaces);
  const moves = createMoves({
    holes: (now) => renderer.holes((context) => drawHoles(context, now)),
    surface(from, to, kind) {
      const surface = sortSurface(from, to, kind);
      for (const sheet of ["staying", "leaving", "arriving"] as const)
        renderer.words(sheet, (context) => drawWords(context, surface[sheet]));
      renderer.niches((context) => drawNiches(context, surface));
    },
  });
  const camera = createCamera();
  let still = (): DriftPose => ({ zoom: 1, x: 0, y: 0 });
  /** The time of the last frame, for a pointer that moves between two. */
  let drawnAt = 0;
  const upright = { x: 0, y: 0, toX: 0, toY: 0, until: 0 };
  const lean = { ...upright };

  /** The sun and the viewer are never quite still, and the view leans toward a moving pointer. */
  function sway(now: Pose, time: number): Pose {
    if (time > lean.until) {
      lean.toX = 0;
      lean.toY = 0;
    }
    lean.x += (lean.toX - lean.x) * 0.05;
    lean.y += (lean.toY - lean.y) * 0.05;
    const { eye, sun } = now.light;
    const passing = 0.5 + 0.5 * Math.sin(time * 0.23) * Math.sin(time * 0.141 + 2);
    const clouded = (hour: Light) => ({ ...hour, sunlight: hour.sunlight * (0.9 + 0.2 * passing) });
    const [left, right] = now.hours;
    return {
      ...now,
      hours: [clouded(left), clouded(right)],
      light: {
        ...now.light,
        sun: [sun[0] + 0.055 * Math.sin(time * 0.21), sun[1] + 0.022 * Math.sin(time * 0.16 + 1)],
        eye: [
          eye[0] + 70 * Math.sin(time * 0.17) + 150 * lean.x,
          eye[1] + 12 * Math.sin(time * 0.13) + 60 * lean.y,
        ],
      },
    };
  }

  // The canvas is never closed, so neither is this.
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    lean.toX = (event.clientX / window.innerWidth) * 2 - 1;
    lean.toY = (event.clientY / window.innerHeight) * 2 - 1;
    lean.until = drawnAt + LEAN_SECONDS;
  });

  return {
    start(seen) {
      if (!seen) return;
      // The slide has already said what to show, and that began a move.
      moves.land();
      camera.land(still());
      // The pointer that picked this slide in the overview moved over the tiles, not the room.
      Object.assign(lean, upright);
    },
    resize({ width, height, ratio }) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    },
    draw(seconds, step) {
      const now = moves.pose();
      if (!now) return false;
      drawnAt = seconds;
      const width = Math.max(PAGE.width, (canvas.width / canvas.height) * PAGE.height);
      const height = (width * canvas.height) / canvas.width;
      const { zoom, x, y } = camera.step(step);
      const swayed = sway(now, seconds);
      const [ahead, level] = swayed.light.eye;
      // The viewer goes along with the camera, so the sides of the holes and the floor turn with it.
      const light = { ...swayed.light, eye: [ahead - x, level - y] as const };
      renderer.render(
        { ...swayed, light, zoom: swayed.zoom * zoom },
        {
          view: {
            width,
            left: (width - PAGE.width) / 2 + x,
            // The room zooms about the viewer's eye line, and a slide about its middle.
            top: (height - PAGE.height) / 2 + y + (PAGE.height / 2 - AHEAD.y) * (1 - zoom),
          },
          seconds,
          grain: 1,
          paint: 1,
        },
      );
      return true;
    },
    drift(path, from) {
      still = from;
      camera.follow(path);
    },
    show: moves.show,
    restate: moves.restate,
  };
}
