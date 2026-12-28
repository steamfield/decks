/**
 * One canvas for a scene that draws every frame. The slides that use it share it: the host opens the
 * scene once, runs its frames, and says when a slide has to show its still instead.
 */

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
   * Draws a frame, or returns false when there is nothing to draw yet. `seconds` counts only the
   * time the scene has been on screen.
   */
  draw(seconds: number): boolean;
}

export interface LiveCanvasOptions<S extends LiveScene> {
  /** Names the scene in warnings and in what a capture waits for, such as "The live room". */
  readonly name: string;
  /** Opens the scene on a canvas that is already in the page. Called once. */
  open(canvas: HTMLCanvasElement): S | Promise<S>;
  /** Seconds a slide may stay without a picture before its still comes up. 1.2 unless set. */
  readonly stillAfter?: number;
}

/** A canvas for `useLiveCanvas`. Create it once, in a module, and use it on any number of slides. */
export interface LiveCanvas<S extends LiveScene> {
  readonly name: string;
  /** Only for the type of the scene. */
  readonly scene?: S;
}

/**
 * Makes a canvas that slides can share. Nothing is opened until an active slide uses it.
 *
 * @throws {Error} When `stillAfter` isn't a number of seconds, 0 or more.
 */
export function createLiveCanvas<S extends LiveScene>(
  _options: LiveCanvasOptions<S>,
): LiveCanvas<S> {
  throw new Error("not implemented");
}
