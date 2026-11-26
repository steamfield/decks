/** Shared-scale positions and separated endpoint labels for a before-and-after chart. */
import { stackEndLabels } from "../geometry/scales";
import type { DataProps } from "./data-template-props";

const LABEL_HEIGHT = 12;

/** Positions each row of a validated slope chart, in input order and percent from the top. */
export function slopeLayout(rows: DataProps<"slope">["rows"]) {
  const values = rows.flatMap(({ from, to }) => [from, to]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const top = (value: number) => (max === min ? 50 : ((max - value) / (max - min)) * 100);
  const positions = rows.map(({ from, to }) => ({ fromTop: top(from), toTop: top(to) }));
  const fromLabels = labelTops(positions.map(({ fromTop }) => fromTop));
  const toLabels = labelTops(positions.map(({ toTop }) => toTop));
  return positions.map((position, index) => ({
    ...position,
    fromLabelTop: fromLabels.get(index) ?? position.fromTop,
    toLabelTop: toLabels.get(index) ?? position.toTop,
  }));
}

function labelTops(preferred: readonly number[]) {
  const ordered = preferred.map((y, index) => ({ y, index })).sort((a, b) => a.y - b.y);
  // Leave room below each label before stacking, so the last label fits even at the bottom.
  const stacked = stackEndLabels(
    ordered.map(({ y }, rank) => ({
      y: Math.min(y, 100 - (ordered.length - 1 - rank) * LABEL_HEIGHT),
      h: LABEL_HEIGHT,
    })),
  );
  return new Map(ordered.map(({ index, y }, rank) => [index, stacked[rank] ?? y]));
}
