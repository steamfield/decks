/** The holes of a grid: where each one is, and whether it is open. */
import type { Cells, Opening } from "./scene";

/** Visits every hole of a grid with its index and its box on the page. */
export function eachCell(
  { x, y, w, h }: Pick<Opening, "x" | "y" | "w" | "h">,
  { columns, rows, spots, ...hole }: Cells,
  visit: (index: number, left: number, top: number, w: number, h: number) => void,
) {
  if (spots) {
    for (const [index, [left, top, side]] of spots.entries())
      visit(index, x + left, y + top, side, side);
    return;
  }
  const across = columns > 1 ? (w - hole.w) / (columns - 1) : 0;
  const down = rows > 1 ? (h - hole.h) / (rows - 1) : 0;
  for (let index = 0; index < columns * rows; index++)
    visit(
      index,
      x + (index % columns) * across,
      y + Math.floor(index / columns) * down,
      hole.w,
      hole.h,
    );
}

const lookups = new WeakMap<readonly number[], ReadonlySet<number>>();

/** Whether one hole of a grid is open. */
export function isLit({ cells }: Opening, index: number): boolean {
  if (!cells || cells.lit === "all") return cells !== undefined;
  // Every hole asks on every frame of a move, and slide 19 has 3,104 of them.
  const known = lookups.get(cells.lit) ?? new Set(cells.lit);
  lookups.set(cells.lit, known);
  return known.has(index);
}
