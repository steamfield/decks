/** Slide changes that move the real elements of both slides, by name. */

/** A rectangle in canvas units. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** One thing on a slide that moves as a whole. */
export interface Piece {
  readonly el: HTMLElement | SVGElement;
  /** `figure` is anything that is not type; `shared` is an element both slides carry. */
  readonly role: "heading" | "text" | "item" | "figure" | "shared";
  /** Where it sits at rest, measured before anything is written. */
  readonly box: Box;
}

/** One of the two slides in a change. */
export interface Scene {
  readonly root: HTMLElement;
  /** The slide's own background, on a layer behind both slides. */
  readonly ground: HTMLElement;
  /** In reading order. No piece sits inside another. */
  readonly pieces: readonly Piece[];
}

/** What a transition has to work with. */
export interface SlideChange {
  readonly from: Scene;
  readonly to: Scene;
  /** Elements with the same `Morph` name on both slides. They are in neither slide's `pieces`. */
  readonly shared: ReadonlyMap<string, { readonly from: Piece; readonly to: Piece }>;
  readonly direction: "forward" | "backward";
  /** How long the change may last: 1500 forward, 300 going back. */
  readonly budgetMs: number;
  /** Puts these inline properties of `el` back as they were once the track is disposed. */
  restore(el: Element, properties: readonly string[]): void;
}

/** A change ready to play. The deck owns its clock, so any engine that can show a time works. */
export interface Track {
  readonly durationMs: number;
  /** When the new slide's own entrance may start. Defaults to `durationMs`. */
  readonly entranceAtMs?: number;
  /** Shows the change at `ms`. Called in either direction, at any speed. */
  seek(ms: number): void;
  /** Undoes everything the track wrote. Called once. */
  dispose(): void;
}

/** Prepares a change. Both slides are in place and visible when it runs. */
export type BuildTransition = (change: SlideChange) => Track;

const transitions = new Map<string, BuildTransition>();

/**
 * Adds a slide change that a deck or slide can name in `transition`. Defining a name again
 * replaces it. Returns a function that removes this definition.
 */
export function defineTransition(name: string, build: BuildTransition): () => void {
  transitions.set(name, build);
  return () => {
    if (transitions.get(name) === build) transitions.delete(name);
  };
}

/** Looks up the current definition at presentation time. */
export function liveTransition(name: string) {
  return transitions.get(name);
}
