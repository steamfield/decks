/** Data proportions and annotation geometry for a Mekko chart. */
import { stackEndLabels } from "../geometry/scales";
import type { DataProps } from "./data-template-props";

/** Measured text and plot sizes in the same pixel units, with caption centres in plot percent. */
export interface MekkoMetrics {
  width: number;
  height: number;
  nameHeight: number;
  shareWidth: number;
  shareHeight: number;
  captionCentres: readonly number[];
}

/** Places valid columns and cells in a 0 to 100 plot and rounds the printed shares. */
export function mekkoLayout(columns: readonly (readonly number[])[]) {
  const totals = columns.map((values) => values.reduce((sum, value) => sum + value, 0));
  const grandTotal = totals.reduce((sum, total) => sum + total, 0);
  let preceding = 0;
  return Array.from(columns.entries(), ([index, values]) => {
    const total = totals[index] ?? 0;
    const left = (preceding / grandTotal) * 100;
    preceding += total;
    const width = (total / grandTotal) * 100;
    let below = 0;
    const cells = values.map((value) => {
      const bottom = (below / total) * 100;
      below += value;
      const height = (value / total) * 100;
      return { bottom, height, share: Math.round(height) };
    });
    return { left, width, total, cells };
  });
}

type Column = ReturnType<typeof mekkoLayout>[number];
type Cell = Column["cells"][number];

const MIN_LABEL_SPACING = 14;
const LABEL_LINE_PERCENT_WITH_CLEARANCE = 110;
const CALLOUT_FIT_FACTOR = 1.1;
// End short of the text to leave a little space in the label gutter.
const SEGMENT_LEADER_END = 82;
const CAPTION_ALIGNMENT_TOLERANCE = 1;

function sharePosition({ left, width }: Column, { bottom, height }: Cell, metrics: MekkoMetrics) {
  const x = left + width / 2;
  const y = bottom + height / 2;
  // Leave ten percent clearance around a value set inside a tile.
  const fitsAcross =
    !metrics.width || (width / 100) * metrics.width >= metrics.shareWidth * CALLOUT_FIT_FACTOR;
  const fitsUp =
    !metrics.height || (height / 100) * metrics.height >= metrics.shareHeight * CALLOUT_FIT_FACTOR;
  if (!fitsAcross) {
    // Keep the box touching the cell's midpoint when it reaches a plot edge.
    const half = (metrics.shareHeight / 2 / metrics.height) * 100;
    const centre = Math.max(half, Math.min(100 - half, y));
    return { x: x < 50 ? left + width : left, y: centre, side: x < 50 ? "right" : "left" };
  }
  if (!fitsUp) return { x, y: y < 50 ? bottom + height : bottom, side: y < 50 ? "above" : "below" };
  return { x, y, side: "inside" };
}

function segmentLabels(cells: readonly Cell[], { height, nameHeight }: MekkoMetrics) {
  // Give measured line boxes ten percent breathing room and reserve space for the labels above.
  const labelHeight = height
    ? Math.max(MIN_LABEL_SPACING, (LABEL_LINE_PERCENT_WITH_CLEARANCE * nameHeight) / height)
    : MIN_LABEL_SPACING;
  const spacing = Math.min(labelHeight, 100 / cells.length);
  const labelCentres = stackEndLabels(
    cells.map(({ bottom, height }, index) => ({
      y: Math.max(
        spacing / 2,
        Math.min(bottom + height / 2, 100 - (cells.length - index - 0.5) * spacing),
      ),
      h: spacing,
    })),
  );
  const segmentLeaders = cells
    .map(({ bottom, height }, index) => {
      const y = bottom + height / 2;
      const centre = labelCentres[index] ?? y;
      return Math.abs(centre - y) > height / 2
        ? `M0 ${100 - y} L${SEGMENT_LEADER_END} ${100 - centre}`
        : "";
    })
    .join(" ");
  return { labelCentres, segmentLeaders };
}

function columnCaptions(columns: readonly Column[], captionCentres: readonly number[]) {
  const columnCentres = columns.map(({ left, width }) => left + width / 2);
  const displaced =
    captionCentres.length === columns.length &&
    columnCentres.some(
      (x, index) => Math.abs(x - (captionCentres[index] ?? x)) > CAPTION_ALIGNMENT_TOLERANCE,
    );
  const captionLeaders = displaced
    ? columnCentres.map((x, index) => `M${x} 0 L${captionCentres[index] ?? x} 100`).join(" ")
    : "";
  const captionTracks = columns.map(({ width }) => `minmax(max-content, ${width}fr)`).join(" ");
  return { displaced, captionLeaders, captionTracks, captionLimit: `${100 / columns.length}cqw` };
}

/** Places the labels and focus share from measured text and assigns bottom-to-top opacity. */
export function mekkoAnnotations(
  columns: readonly Column[],
  focus: DataProps<"mekko">["focus"],
  metrics: MekkoMetrics,
) {
  const lastCells = columns.at(-1)?.cells ?? [];
  const column = columns[focus.column];
  const cell = column?.cells[focus.segment];
  const callout = column && cell && sharePosition(column, cell, metrics);
  // Fade evenly from 70% at the bottom to 30% at the top.
  const tones = lastCells.map((_, index) => (70 - (40 * index) / (lastCells.length - 1)) / 100);
  return {
    callout,
    tones,
    ...segmentLabels(lastCells, metrics),
    ...columnCaptions(columns, metrics.captionCentres),
  };
}
