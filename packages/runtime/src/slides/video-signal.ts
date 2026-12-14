/**
 * Routes the `k` key: the presenter asks the audience window to toggle its video; an audience
 * window toggles its own. Scaffold stub; lane 3/c implements the presenter side.
 */
import type { DeckStore } from "../store/store";
import { toggleActiveVideo } from "./video-control";

/** Plays or pauses the current slide's video for `store`'s window; false when there is none. */
export function toggleVideo(store: DeckStore): boolean {
  void store;
  return toggleActiveVideo();
}
