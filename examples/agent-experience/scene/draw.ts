/** Draws the wall's holes, its niches and the words painted on it. Every context is already in page pixels. */
import { eachCell } from "./cells";
import type { Pose, PosedLetters, PosedOpening, Surface } from "./move";
import { type Line, PAGE, REGION, type Rgb } from "./scene";

/** How far below its place a standing letter starts, enough to be out of any opening. */
const BELOW = PAGE.height;
/** One channel of the drawing for each part of a move, so the three can sink and rise apart. */
const NICHES = {
  staying: "rgb(255 0 0)",
  leaving: "rgb(0 255 0)",
  arriving: "rgb(0 0 255)",
} as const;

/** Draws what light passes through: black is wall, and a colour is an opening with that tint. */
export function drawHoles(context: CanvasRenderingContext2D, pose: Pose) {
  context.fillStyle = "black";
  context.fillRect(REGION.x, REGION.y, REGION.width, REGION.height);
  for (const opening of pose.openings) drawOpening(context, opening);
  for (const letters of pose.letters) {
    context.save();
    // A letter on its way up is still behind the wall, not part of it. None stands in a grid.
    if (letters.solid)
      clipTo(
        context,
        pose.openings.filter(({ cells }) => !cells),
      );
    drawLetters(context, letters);
    context.restore();
  }
}

/** Draws where the wall is set back behind a shut opening. */
export function drawNiches(
  context: CanvasRenderingContext2D,
  surface: Readonly<Record<keyof typeof NICHES, Surface>>,
) {
  context.globalCompositeOperation = "lighter";
  for (const part of ["staying", "leaving", "arriving"] as const) {
    context.fillStyle = NICHES[part];
    for (const recess of surface[part].recesses) context.fillRect(...recess);
  }
  context.globalCompositeOperation = "source-over";
}

/** Draws the words painted on the wall's face. */
export function drawWords(context: CanvasRenderingContext2D, { lines }: Surface) {
  drawLines(context, lines);
}

function drawOpening(context: CanvasRenderingContext2D, opening: PosedOpening) {
  const { x, y, w, h, open, tint, cells, cell } = opening;
  if (!cells || !cell) {
    if (open <= 0 || h <= 0) return;
    context.fillStyle = paint(tint, open);
    context.fillRect(x, y, w, h);
    return;
  }
  eachCell(opening, cells, (index, left, top, across, down) => {
    const state = cell(index);
    if (state.open <= 0.004) return;
    // Each hole has its own shutter.
    const height = down * state.open;
    context.fillStyle = paint(state.tint, 1);
    context.fillRect(left, top + down - height, across, height);
  });
}

function clipTo(context: CanvasRenderingContext2D, openings: readonly PosedOpening[]) {
  context.beginPath();
  for (const { x, y, w, h } of openings) context.rect(x, y, w, h);
  context.clip();
}

/** Standing letters are cut out of the drawing's alpha too, which tells them from the wall. */
function drawLetters(context: CanvasRenderingContext2D, { lines, solid, level, dx }: PosedLetters) {
  if (level <= 0) return;
  if (solid) context.globalCompositeOperation = "destination-out";
  else context.globalAlpha = level;
  context.translate(dx, solid ? (1 - level) * BELOW : 0);
  drawLines(context, lines, "white");
}

function drawLines(context: CanvasRenderingContext2D, lines: readonly Line[], color?: string) {
  for (const line of lines) {
    context.font = line.font;
    context.letterSpacing = `${line.spacing}px`;
    context.fillStyle = color ?? line.color;
    context.fillText(line.text, line.x, line.y);
  }
}

function paint(tint: Rgb, level: number): string {
  const channel = (value: number) => Math.round(255 * Math.min(1, value * level));
  return `rgb(${channel(tint[0])} ${channel(tint[1])} ${channel(tint[2])})`;
}
