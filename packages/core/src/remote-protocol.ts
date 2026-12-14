// Messages between deck windows, the dev server's remote relay and the remote presenter page.
// Shapes only; validation lives where each message is received.

/** A deck window reports its position over the HMR socket. */
export const REMOTE_POSITION = "deck-remote:position";
/** The dev server forwards a remote's intent to one deck window over the HMR socket. */
export const REMOTE_INTENT = "deck-remote:intent";

export type RemoteIntent =
  | { readonly type: "next" }
  | { readonly type: "prev" }
  | { readonly type: "go"; readonly slide: number }
  | { readonly type: "screen"; readonly screen: "black" | "white" | null };

export interface RemotePosition {
  readonly slide: number;
  readonly click: number;
  readonly view: "play" | "presenter" | "overview";
  readonly focused: boolean;
  /** The audience screen's blank colour; absent while the slide shows. */
  readonly screen?: "black" | "white";
}

export interface RemoteSlide {
  readonly id: string;
  readonly title: string;
  readonly clicks: number;
  /** Planned minutes on this slide. */
  readonly time?: number;
  readonly notes: readonly { readonly click: number; readonly html: string }[];
}

export interface RemoteDeck {
  readonly title: string;
  /** Planned talk length in minutes. */
  readonly duration?: number;
  readonly slides: readonly RemoteSlide[];
}

/**
 * Relay to remote page. `elapsed` is the talk time in ms when the message was sent (null before
 * the first position change), so the page counts on from it without comparing clocks.
 */
export type RemoteServerMessage =
  | { readonly type: "deck"; readonly deck: RemoteDeck }
  | {
      readonly type: "position";
      readonly slide: number;
      readonly click: number;
      readonly elapsed: number | null;
      /** The audience screen's blank colour; absent while the slide shows. */
      readonly screen?: "black" | "white";
    }
  | { readonly type: "waiting" }
  | { readonly type: "pong" };

/** Remote page to relay. */
export type RemoteClientMessage =
  | RemoteIntent
  | { readonly type: "reset-timer" }
  | { readonly type: "ping" };
