/** The layout the five checks share: letters standing in an opening full of orange light. */
import type { ReactNode } from "react";
import { CHECKS } from "../data/checks";
import { Light, Opening, Say } from "./parts";
import { Room } from "./Room";

const PANEL = { x: 56, y: 48, w: 1808, h: 820 };
/** Between the panel's top edge and the line that says how. */
const LETTERS = { top: 104, bottom: 744, leading: 0.86, lines: 2 };

/**
 * One check's own slide: its name cut through the wall, over a panel that says how.
 *
 * @param opening - The id of the earlier slide's opening that grows into this one.
 * @throws {Error} when no check has this number.
 */
export function Check({
  number,
  wall,
  size = 330,
  opening = "panel",
  children,
}: {
  number: number;
  wall: number;
  size?: number;
  opening?: string;
  children: ReactNode;
}) {
  const check = CHECKS[number - 1];
  if (!check) throw new Error(`There is no check ${number}.`);
  const room = LETTERS.bottom - LETTERS.top - size * LETTERS.leading * LETTERS.lines;
  return (
    <Room wall={wall}>
      <Light from="check" credit="ink" />
      <Opening id={opening} {...PANEL} />
      <Say x={1808} y={78} size={34} align="right" tone="ink">
        Check {number} of {CHECKS.length}
      </Say>
      <Say
        as="h1"
        x={96}
        y={LETTERS.top + room / 2}
        size={size}
        face="poster"
        leading={LETTERS.leading}
        cut="standing"
      >
        {children}
      </Say>
      <Say x={110} y={770} size={44} face="text" tone="ink">
        {check.how}
      </Say>
    </Room>
  );
}
