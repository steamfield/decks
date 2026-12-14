/**
 * The blank audience screen (`b` black, `w` white) and the presenter's banner while it is on.
 * Both read the room's `screen` from the store, which every window shares through sync.
 */
import type { ReactElement } from "react";
import { useDeckSelector } from "../hooks";
import "./blank-screen.css";

/** The key that toggles each blank colour, named in the presenter's banner. */
const TOGGLE_KEY = { black: "b", white: "w" } as const;

/** Covers the play view in the blank colour while the room's screen is blanked. */
export function BlankScreen(): ReactElement | null {
  const screen = useDeckSelector((state) => state.screen);
  if (!screen) return null;
  return <section aria-label="Blank screen" className={`rd-blank-screen rd-blank-${screen}`} />;
}

/** Tells the presenter the audience screen is blank and how to show it again. */
export function BlankBanner(): ReactElement | null {
  const screen = useDeckSelector((state) => state.screen);
  if (!screen) return null;
  return (
    <p role="status" className={`rd-blank-banner rd-blank-${screen}`}>
      {`Audience screen is ${screen}. Press ${TOGGLE_KEY[screen]} to show it.`}
    </p>
  );
}
