/** A live room: the clock, idle drift and the size it is drawn at. What it shows is `moves.ts`. */
import { gsap } from "@steamfield/decks/motion";
import { drawHoles, drawNiches, drawWords } from "./draw";
import type { Graphics } from "./graphics";
import { type Pose, sortSurface } from "./move";
import { createMoves, type Moves } from "./moves";
import { createPacer } from "./pacer";
import { createRenderer } from "./renderer";
import { type Light, PAGE } from "./scene";
import type { Surfaces } from "./surfaces";

/** How long the view keeps leaning toward a pointer that has stopped moving. */
const LEAN_SECONDS = 2.5;

export interface Room extends Pick<Moves, "show" | "restate"> {
  /** Shows the room inside `host`, taking it from wherever it was. Returns a function that removes it. */
  attach(host: HTMLElement): () => void;
}

/**
 * @param seen - The first state's still is already on screen, so the room takes over from it as it is.
 * @param onLost - Called if the browser takes the graphics context away or cannot keep up.
 * @throws {Error} when a shader does not build, with the driver's message.
 */
export function openRoom(
  graphics: Graphics,
  surfaces: Surfaces,
  seen: boolean,
  onLost: (cause: Error) => void,
): Room {
  const { canvas } = graphics;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  canvas.tabIndex = -1;
  const renderer = createRenderer(graphics, surfaces);
  const pacer = createPacer(onLost);
  const moves = createMoves(
    {
      holes: (now) => renderer.holes((context) => drawHoles(context, now)),
      surface(from, to, kind) {
        const surface = sortSurface(from, to, kind);
        for (const sheet of ["staying", "leaving", "arriving"] as const)
          renderer.words(sheet, (context) => drawWords(context, surface[sheet]));
        renderer.niches((context) => drawNiches(context, surface));
      },
    },
    seen,
  );
  let host: HTMLElement | undefined;
  const lean = { x: 0, y: 0, toX: 0, toY: 0, until: 0 };

  canvas.addEventListener("webglcontextlost", () => {
    onLost(new Error("The browser took the room's graphics context away."));
  });

  function frame(time: number, elapsed: number) {
    const now = moves.pose();
    if (!host || !now) return;
    fit(host);
    const width = Math.max(PAGE.width, (canvas.width / canvas.height) * PAGE.height);
    const height = (width * canvas.height) / canvas.width;
    try {
      renderer.render(drift(now, time), {
        view: { width, left: (width - PAGE.width) / 2, top: (height - PAGE.height) / 2 },
        seconds: time,
        grain: 1,
      });
    } catch (cause) {
      gsap.ticker.remove(frame);
      onLost(cause instanceof Error ? cause : new Error(String(cause)));
      return;
    }
    pacer.frame(elapsed);
  }

  /**
   * Gives the canvas the size it has on screen, or less where the pacer says so. The deck scales
   * its slides with a transform, which a ResizeObserver does not see. Setting a size clears the
   * canvas, so this comes before the frame is drawn.
   */
  function fit(to: HTMLElement) {
    const box = to.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    const width = pacer.width(box.width * window.devicePixelRatio);
    const height = Math.round((width * box.height) / box.width);
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
  }

  /** The sun and the viewer are never quite still, and the view leans toward a moving pointer. */
  function drift(now: Pose, time: number): Pose {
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

  const look = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    lean.toX = (event.clientX / window.innerWidth) * 2 - 1;
    lean.toY = (event.clientY / window.innerHeight) * 2 - 1;
    lean.until = gsap.ticker.time + LEAN_SECONDS;
  };

  return {
    attach(to) {
      if (!host) {
        gsap.ticker.add(frame);
        window.addEventListener("pointermove", look);
      }
      host = to;
      host.append(canvas);
      return () => {
        // The next slide may have taken the room already.
        if (host !== to) return;
        host = undefined;
        canvas.remove();
        gsap.ticker.remove(frame);
        window.removeEventListener("pointermove", look);
      };
    },
    show: moves.show,
    restate: moves.restate,
  };
}
