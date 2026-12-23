/** A drawn route with something travelling at its tip. */
import type { ReactNode } from "react";

/**
 * Draw `d` up to a fraction of its length, one stop per click, with the children at the tip.
 * `stops[0]` shows before click `at`, `stops[i]` on click `at + i - 1`.
 */
export function RouteMarker(_props: {
  d: string;
  at: number;
  stops: readonly number[];
  children?: ReactNode;
}): ReactNode {
  throw new Error("RouteMarker is not built yet");
}
