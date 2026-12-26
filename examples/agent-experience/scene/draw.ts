/** Draws the wall's holes and the words painted on it. Both contexts are already in page pixels. */
import { isLit, type Pose, type PosedLetters, type PosedOpening, type Surface } from "./move";
import { type Line, type Opening, PAGE, REGION, type Rgb } from "./scene";

/** How far below its place a standing letter starts, enough to be out of any opening. */
const BELOW = PAGE.height;
const RECESS = "rgb(4 5 7 / 72%)";

/** Draws what light passes through: black is wall, and a colour is an opening with that tint. */
export function drawHoles(context: CanvasRenderingContext2D, pose: Pose) {
  context.fillStyle = "black";
  context.fillRect(REGION.x, REGION.y, REGION.width, REGION.height);
  for (const opening of pose.openings) drawOpening(context, opening);
  for (const letters of pose.letters) drawLetters(context, letters);
}

/** Draws what is on the wall's face: painted words, and a dark recess for each shut opening. */
export function drawSurface(context: CanvasRenderingContext2D, { lines, shut }: Surface) {
  context.fillStyle = RECESS;
  for (const opening of shut) {
    const { x, y, w, h, cells } = opening;
    if (!cells) {
      context.fillRect(x, y, w, h);
      continue;
    }
    eachCell({ x, y, w, h, cells }, (index, left, top) => {
      if (!isLit(opening, index)) context.fillRect(left, top, cells.w, cells.h);
    });
  }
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
  eachCell({ x, y, w, h, cells }, (index, left, top) => {
    const state = cell(index);
    if (state.open <= 0.004) return;
    // Each hole has its own shutter.
    const height = cells.h * state.open;
    context.fillStyle = paint(state.tint, 1);
    context.fillRect(left, top + cells.h - height, cells.w, height);
  });
}

function eachCell(
  {
    x,
    y,
    w,
    h,
    cells,
  }: Pick<Opening, "x" | "y" | "w" | "h"> & { cells: NonNullable<Opening["cells"]> },
  visit: (index: number, left: number, top: number) => void,
) {
  const { columns, rows } = cells;
  const across = columns > 1 ? (w - cells.w) / (columns - 1) : 0;
  const down = rows > 1 ? (h - cells.h) / (rows - 1) : 0;
  for (let index = 0; index < columns * rows; index++)
    visit(index, x + (index % columns) * across, y + Math.floor(index / columns) * down);
}

function drawLetters(context: CanvasRenderingContext2D, { lines, solid, level, dx }: PosedLetters) {
  if (level <= 0) return;
  context.save();
  if (solid) context.globalCompositeOperation = "destination-out";
  else context.globalAlpha = level;
  context.translate(dx, solid ? (1 - level) * BELOW : 0);
  drawLines(context, lines, "white");
  context.restore();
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
