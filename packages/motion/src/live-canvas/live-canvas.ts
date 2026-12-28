/**
 * One canvas for a scene that draws every frame. The slides that use it share it: the host opens the
 * scene once, runs its frames, and says when a slide has to show its still instead.
 */
import { registerSettleProbe } from "@react-decks/runtime";
import { duration, gsap } from "../tokens";
import { createPacer } from "./pacer";

/** What `open` returns. The host calls these three, and the deck calls whatever else the scene has. */
export interface LiveScene {
  /**
   * Called before the first frame, and again whenever the scene takes over from a still. `seen` is
   * true when the still is on screen, so the scene can begin where the still is.
   */
  start(seen: boolean): void;
  /** Called just before `draw` when the size has changed. `ratio` is drawn pixels per canvas unit. */
  resize(size: { width: number; height: number; ratio: number }): void;
  /**
   * Draws a frame, or returns false when there is nothing to draw yet, which counts only until the
   * scene's first picture. `seconds` counts only the time the scene has been on screen, and `step`
   * is how much of it is new: 0.1 at most.
   */
  draw(seconds: number, step: number): boolean;
}

/** What `createLiveCanvas` needs to run a scene. */
export interface LiveCanvasOptions<S extends LiveScene> {
  /** Names the scene in warnings and in what a capture waits for, such as "The live room". */
  readonly name: string;
  /**
   * Opens the scene on a canvas that is already in the page. Called once. Read the canvas's styles
   * before the first `await`: a slide that is left while the scene loads can take it out of the page.
   */
  open(canvas: HTMLCanvasElement): S | Promise<S>;
  /** Seconds a slide may stay without a picture before its still comes up. 1.2 unless set. */
  readonly stillAfter?: number;
}

/** Marks what `createLiveCanvas` made, for the type checker only. */
declare const sceneOf: unique symbol;

/** A canvas for `useLiveCanvas`. Create it once, in a module, and use it on any number of slides. */
export interface LiveCanvas<S extends LiveScene> {
  readonly name: string;
  readonly [sceneOf]: S;
}

/**
 * Makes a canvas that slides can share. Nothing is opened until an active slide uses it.
 *
 * @throws {Error} When `stillAfter` isn't a number of seconds, 0 or more.
 */
export function createLiveCanvas<S extends LiveScene>(
  options: LiveCanvasOptions<S>,
): LiveCanvas<S> {
  const host = new CanvasHost(options);
  registerSettleProbe(host.isAwaited, options.name);
  return host;
}

/**
 * The host behind a canvas a deck was given.
 *
 * @throws {Error} When the canvas wasn't made by `createLiveCanvas`.
 */
export function hostOf<S extends LiveScene>(canvas: LiveCanvas<S>): CanvasHost<S> {
  if (canvas instanceof CanvasHost) return canvas;
  throw new Error(`"${canvas.name}" is not a live canvas: make it with createLiveCanvas().`);
}

/** How far a canvas is. A slide shows its still while it is `late`, and for good once it `failed`. */
export interface CanvasProgress<S extends LiveScene> {
  readonly status: "opening" | "live" | "late" | "failed";
  readonly scene: S | undefined;
}

const FADE_MS = duration.slow * 1000;
/** A longer frame is a stall. The scene goes on from where it was, since a simulation can't leap. */
const LONGEST_STEP = 0.1;

/** Runs one canvas. All its time comes from gsap's ticker, so a capture can step it. */
class CanvasHost<S extends LiveScene> implements LiveCanvas<S> {
  readonly name: string;
  declare readonly [sceneOf]: S;
  /** Screen pixels per slide pixel, on the slide that has the canvas. */
  scale = 1;
  private readonly options: LiveCanvasOptions<S>;
  private readonly stillAfterMs: number;
  private readonly listeners = new Set<() => void>();
  // Thrown from the frame that was too slow, so it ends like any other frame that fails.
  private readonly pacer = createPacer((cause) => {
    throw cause;
  });
  private now: CanvasProgress<S> = { status: "opening", scene: undefined };
  private canvas: HTMLCanvasElement | undefined;
  /** Where the canvas is, while a slide has it. */
  private element: HTMLElement | undefined;
  private size = { width: 0, height: 0, ratio: 0 };
  /** The scene's `start` was called, and no still has come up since. */
  private started = false;
  /** The scene has drawn its first picture. */
  private drew = false;
  /** Components on the active slide that use the canvas. */
  private callers = 0;
  /** Milliseconds that slides have had the canvas without the scene's first picture. */
  private undrawn = 0;
  /** Milliseconds the slide has had its still, while `late`. */
  private faded = 0;
  private seconds = 0;
  private resuming = true;

  constructor(options: LiveCanvasOptions<S>) {
    const { name, stillAfter = 1.2 } = options;
    if (!Number.isFinite(stillAfter) || stillAfter < 0)
      throw new Error(`stillAfter of "${name}" is ${stillAfter}: use 0 or more seconds.`);
    this.name = name;
    this.options = options;
    this.stillAfterMs = stillAfter * 1000;
  }

  /** Calls `listener` whenever `progress` changes, until the returned function is called. */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly progress = (): CanvasProgress<S> => this.now;

  /**
   * True while a slide has the canvas and the scene isn't on it yet. A page that plays the deck in
   * a frame covers it and holds its keys until then, so there the still is enough.
   */
  readonly isAwaited = (): boolean => {
    if (!this.element || this.now.status === "live") return false;
    return this.now.status !== "late" || window.parent === window;
  };

  /** Gives the canvas to a slide, inside `element`. The first slide to ask has the scene opened. */
  take(element: HTMLElement): void {
    if (this.now.status === "failed") return;
    this.element = element;
    const unopened = !this.canvas;
    this.canvas ??= this.createCanvas();
    this.canvas.style.display = "block";
    element.append(this.canvas);
    this.resume();
    document.addEventListener("visibilitychange", this.resume);
    gsap.ticker.add(this.frame);
    // Last, because a scene that fails at once has to find everything in place to take down.
    if (unopened) void this.openScene(this.canvas);
  }

  /** Takes the canvas back from the slide that has it in `element`. The scene stays open. */
  leave(element: HTMLElement): void {
    if (this.element !== element) return;
    this.stop();
    // Hidden and not removed, so an `open` that is still running keeps a canvas in the page for now.
    if (this.canvas) this.canvas.style.display = "none";
  }

  /** The active slide shows its still for now, so the scene has to take over from it. */
  standIn(): void {
    if (this.element) return;
    this.update({ ...this.now, status: "late" });
    this.started = false;
    // Outside live motion a still is there at once.
    this.faded = FADE_MS;
  }

  /** A component on the active slide uses the canvas, until the returned function is called. */
  use(): () => void {
    this.callers++;
    return () => {
      this.callers--;
      if (!this.callers) this.forgetStill();
    };
  }

  /** The slide is no longer the active one, so what comes next depends on the scene. */
  private forgetStill(): void {
    this.faded = 0;
    if (this.now.status !== "late") return;
    // A scene that is late for one slide is late for the next, whose still is then up at once.
    if (!this.drew && this.undrawn >= this.stillAfterMs) return;
    // A scene that has drawn goes on where it was, as it does after any other slide.
    this.started = this.drew;
    this.update({ ...this.now, status: this.drew ? "live" : "opening" });
  }

  private createCanvas(): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    Object.assign(canvas.style, { width: "100%", height: "100%", visibility: "hidden" });
    canvas.addEventListener("webglcontextlost", () => {
      this.fail(new Error("The graphics context was lost."));
    });
    return canvas;
  }

  private async openScene(canvas: HTMLCanvasElement): Promise<void> {
    try {
      const scene = await this.options.open(canvas);
      this.update({ ...this.now, scene });
      // With no slide on screen that uses it, there is no still for the scene to take over from.
      if (!this.callers && this.now.status === "late")
        this.update({ ...this.now, status: "opening" });
    } catch (cause) {
      this.fail(cause);
    }
  }

  /** The time up to the next frame doesn't count: the slide or the window wasn't on screen. */
  private readonly resume = (): void => {
    this.resuming = true;
  };

  private readonly frame = (_time: number, elapsed: number): void => {
    const watched = this.resuming ? 0 : elapsed;
    this.resuming = false;
    try {
      this.draw(watched);
    } catch (cause) {
      this.fail(cause);
    }
    this.wait(watched);
  };

  private draw(watched: number): void {
    const { element } = this;
    const { scene, status } = this.now;
    if (!scene || !element?.clientWidth || !element.clientHeight) return;
    // The scene takes over at full light, so it would jump from a still that is halfway up.
    if (status === "late" && this.faded < FADE_MS) return;
    let step = 0;
    if (status === "live" && watched > 0) {
      this.pacer.frame(watched);
      step = Math.min(watched / 1000, LONGEST_STEP);
      this.seconds += step;
    }
    if (!this.started) {
      scene.start(status === "late");
      this.started = true;
    }
    this.resizeScene(scene, element.clientWidth, element.clientHeight);
    if (!scene.draw(this.seconds, step)) return;
    this.drew = true;
    this.update({ ...this.now, status: "live" });
  }

  private resizeScene(scene: S, width: number, height: number): void {
    const sharpest = this.scale * window.devicePixelRatio;
    const available = width * height * sharpest ** 2;
    const ratio = sharpest * Math.sqrt(this.pacer.pixels(available) / available);
    const { size } = this;
    if (size.width === width && size.height === height && size.ratio === ratio) return;
    this.size = { width, height, ratio };
    scene.resize(this.size);
  }

  /** Counts the time without the scene, and brings the still up when it has been too long. */
  private wait(watched: number): void {
    this.faded += watched;
    if (this.drew) return;
    this.undrawn += watched;
    if (this.now.status !== "opening" || this.undrawn < this.stillAfterMs) return;
    this.faded = 0;
    this.started = false;
    this.update({ ...this.now, status: "late" });
  }

  private fail(cause: unknown): void {
    if (this.now.status === "failed") return;
    this.stop();
    this.canvas?.remove();
    this.update({ status: "failed", scene: undefined });
    console.warn(`${this.name} is not available, so slides show stills.`, cause);
  }

  private stop(): void {
    this.element = undefined;
    gsap.ticker.remove(this.frame);
    document.removeEventListener("visibilitychange", this.resume);
  }

  private update(next: CanvasProgress<S>): void {
    const { status, scene } = this.now;
    if (status === "failed" || (status === next.status && scene === next.scene)) return;
    this.now = next;
    // Left to inherit once live, so a slide that hides itself still hides its canvas.
    if (this.canvas) this.canvas.style.visibility = next.status === "live" ? "" : "hidden";
    for (const listener of [...this.listeners]) listener();
  }
}
