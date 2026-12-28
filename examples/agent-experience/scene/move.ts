/** What the room looks like part of the way from one state to the next. Pure. */
import { eachCell, isLit } from "./cells";
import { type Light, type Line, type Opening, PAGE, type Rgb, type Scene, WALL } from "./scene";

/** `rise` brings up the light on a first look, `reshape` changes one wall, `walk` goes to the next. */
export type MoveKind = "rise" | "reshape" | "walk";

/** An opening mid-move. `cell` gives the state of one hole in a grid. */
export interface PosedOpening extends Omit<Opening, "recess"> {
  readonly cell?: (index: number) => { open: number; tint: Rgb };
}

/** Letters cut through the wall, or standing in an opening, mid-move. */
export interface PosedLetters {
  readonly lines: readonly Line[];
  readonly solid: boolean;
  /** Cut letters: how much light they pass. Standing letters: how far they have come up. */
  readonly level: number;
  readonly dx: number;
}

/** Everything the renderer needs to draw one frame. */
export interface Pose {
  /** Where the viewer stands, and the way the light falls. */
  readonly light: Light;
  /** The hour to the left and to the right of `edge`. They differ only while the camera walks. */
  readonly hours: readonly [Light, Light];
  readonly edge: number;
  /** How far along the building the camera is. */
  readonly walked: number;
  readonly zoom: number;
  readonly openings: readonly PosedOpening[];
  readonly letters: readonly PosedLetters[];
  /** Painted words on their way out (`gone` 0 to 1) and in (`here` 0 to 1). */
  readonly leaving: { readonly gone: number; readonly dx: number };
  readonly arriving: { readonly here: number; readonly dx: number };
}

/** The part of a move the old state has to itself before the new one starts to open. */
const HANDOVER = 0.42;
const HOLES_OVERLAP = 0.7;

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
const dim = (color: Rgb, by: number): Rgb => [color[0] * by, color[1] * by, color[2] * by];
const smooth = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** A camera on rails: under way at once, with no rush in the middle. */
const glide = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);
/** Quick off the mark, long to settle. */
const settle = (t: number) => 1 - (1 - t) ** 4;

/** The k-th of n pieces' own progress, so pieces follow one another through a move. */
const inTurn = (t: number, k: number, n: number, overlap = HOLES_OVERLAP) =>
  smooth(clamp(t * (1 + overlap) - overlap * (n > 1 ? k / (n - 1) : 0)));

/** How the room gets to `to`: the camera only walks to a neighbouring stretch of wall. */
export function moveBetween(from: Scene | undefined, to: Scene): MoveKind {
  if (!from) return "rise";
  return Math.abs(to.wall - from.wall) === 1 ? "walk" : "reshape";
}

/** Seconds each move takes. */
const SECONDS: Record<MoveKind, number> = { rise: 1.8, reshape: 1.5, walk: 2.2 };

/** How long a move lasts, in seconds. */
export const secondsFor = (from: Scene | undefined, to: Scene, kind: MoveKind) =>
  SECONDS[kind] * (from && kind === "reshape" ? stretch(from, to) : 1);

/**
 * How many times its usual length a reshape lasts. A grid new to the wall waits for the old holes to
 * shut, and then fills as slowly as one that was there already.
 */
const stretch = (from: Scene, to: Scene) =>
  to.openings.some(({ id, cells }) => cells && !from.openings.some((old) => old.id === id))
    ? 1 + HANDOVER
    : 1;

/** A box on the page: its left, its top, its width and its height. */
type Box = readonly [x: number, y: number, w: number, h: number];

/** What is on the wall's surface: words, and the recesses that shut openings leave. */
export interface Surface {
  readonly lines: readonly Line[];
  readonly recesses: readonly Box[];
}

/** Sorts what is on the wall's surface into what both states share, which stays put, and the rest. */
export function sortSurface(
  from: Scene | undefined,
  to: Scene,
  kind: MoveKind,
): Record<"staying" | "leaving" | "arriving", Surface> {
  const after = surfaceOf(to);
  if (!from) return { staying: BARE, leaving: BARE, arriving: after };
  const before = surfaceOf(from);
  if (kind === "walk") return { staying: BARE, leaving: before, arriving: after };
  return {
    staying: {
      lines: shared(after.lines, before.lines),
      recesses: shared(after.recesses, before.recesses),
    },
    leaving: {
      lines: absent(before.lines, after.lines),
      recesses: absent(before.recesses, after.recesses),
    },
    arriving: {
      lines: absent(after.lines, before.lines),
      recesses: absent(after.recesses, before.recesses),
    },
  };
}

const BARE: Surface = { lines: [], recesses: [] };

/** A grid keeps a recess for each hole that is not lit; a plain opening has one while it is shut. */
function surfaceOf({ painted, openings }: Scene): Surface {
  return { lines: painted, recesses: openings.flatMap(recessesOf) };
}

function recessesOf(opening: Opening): Box[] {
  const { recess, open, x, y, w, h, cells } = opening;
  if (!recess) return [];
  if (!cells) return open === 0 ? [[x, y, w, h]] : [];
  const boxes: Box[] = [];
  eachCell(opening, cells, (index, ...box) => {
    if (!isLit(opening, index)) boxes.push(box);
  });
  return boxes;
}

function shared<T>(items: readonly T[], others: readonly T[]): T[] {
  const known = new Set(others.map((item) => JSON.stringify(item)));
  return items.filter((item) => known.has(JSON.stringify(item)));
}

function absent<T>(items: readonly T[], others: readonly T[]): T[] {
  const known = new Set(others.map((item) => JSON.stringify(item)));
  return items.filter((item) => !known.has(JSON.stringify(item)));
}

/**
 * The room at time `t` of a move.
 *
 * @param t - 0 at the start of the move, 1 when `to` is reached.
 */
export function pose(from: Scene | undefined, to: Scene, kind: MoveKind, t: number): Pose {
  if (!from || kind === "rise") return rise(to, t);
  return kind === "walk" ? walk(from, to, t) : reshape(from, to, t);
}

function still(scene: Scene, dx = 0) {
  return {
    openings: scene.openings.map((opening) => at(opening, opening.open, dx)),
    letters: lettersOf(scene, 1, dx),
  };
}

function oneHour(light: Light): Pick<Pose, "light" | "hours" | "edge"> {
  return { light, hours: [light, light], edge: 0 };
}

/** The holes are there from the start; the light outside comes up behind them. */
function rise(scene: Scene, t: number): Pose {
  const up = scene.sunrise ? smooth(clamp(t * 1.15)) : settle(t);
  const low = scene.sunrise ? 0.3 : 0.8;
  const { light } = scene;
  return {
    ...oneHour({
      ...light,
      sun: [mix(light.sun[0] * 1.9, light.sun[0], settle(t)), light.sun[1] * mix(low, 1, up)],
      haze: light.haze * up,
      ambient: light.ambient * mix(0.35, 1, up),
      sunlight: light.sunlight * up,
      glow: light.glow * up,
      top: dim(light.top, mix(0.05, 1, up)),
      mid: dim(light.mid, mix(0.03, 1, up)),
      low: dim(light.low, mix(0.06, 1, settle(t))),
      sunColor: dim(light.sunColor, up),
    }),
    walked: scene.wall * WALL,
    zoom: 1,
    ...still(scene),
    leaving: { gone: 1, dx: 0 },
    arriving: { here: clamp((t - 0.45) / 0.5), dx: 0 },
  };
}

function walk(from: Scene, to: Scene, t: number): Pose {
  const along = glide(t);
  const direction = Math.sign(to.wall - from.wall);
  const leaving = still(from, -direction * along * WALL);
  const arriving = still(to, direction * (1 - along) * WALL);
  return {
    light: mixLight(from.light, to.light, smooth(clamp((along - 0.35) / 0.5))),
    // Each wall takes its own hour with it.
    hours: direction > 0 ? [from.light, to.light] : [to.light, from.light],
    edge: PAGE.width / 2 + direction * (0.5 - along) * WALL,
    walked: mix(from.wall, to.wall, along) * WALL,
    // A step back from the wall, and in again.
    zoom: 1 - 0.06 * Math.sin(Math.PI * along),
    openings: [...leaving.openings, ...arriving.openings],
    letters: [...leaving.letters, ...arriving.letters],
    leaving: { gone: 0, dx: -direction * along * WALL },
    arriving: { here: 1, dx: direction * (1 - along) * WALL },
  };
}

function reshape(from: Scene, to: Scene, progress: number): Pose {
  const elapsed = progress * stretch(from, to);
  const filled = clamp(elapsed - HANDOVER);
  const t = clamp(elapsed);
  const shut = clamp(t / HANDOVER);
  const open = clamp((t - HANDOVER) / (1 - HANDOVER));
  const before = new Map(from.openings.map((opening) => [opening.id, opening]));
  const after = new Set(to.openings.map((opening) => opening.id));
  const gone = from.openings.filter(({ id }) => !after.has(id));
  const fresh = to.openings.filter(({ id }) => !before.has(id));
  // What shrinks goes first, out of the way of what grows.
  const carried = to.openings
    .flatMap((opening) => {
      const old = before.get(opening.id);
      return old ? [{ old, opening }] : [];
    })
    .sort((a, b) => Number(shrinks(b)) - Number(shrinks(a)));
  const words = sameWords(from, to) ? inPlace(t) : inOrder(t, to.solid.length > 0);
  return {
    // With every hole shut in between, the hour changes in the dark.
    ...oneHour(
      mixLight(from.light, to.light, smooth(carried.length ? t : clamp((t - 0.15) / 0.35))),
    ),
    walked: mix(from.wall, to.wall, smooth(t)) * WALL,
    zoom: 1,
    openings: [
      ...gone.map((opening, k) => lowered(opening, 1 - inTurn(shut, k, gone.length, 0.4))),
      ...carried.map(({ old, opening }, k) => between(old, opening, t, k, carried.length)),
      ...fresh.map((opening, k) =>
        lowered(opening, opening.cells ? filled : inTurn(open, k, fresh.length)),
      ),
    ],
    letters: [
      ...lettersOf(pick(to, from, shared), 1, 0),
      ...lettersOf(pick(from, to, absent), words.closing, 0),
      ...lettersOf(pick(to, from, absent), words.opening, 0),
    ],
    leaving: { gone: words.gone, dx: 0 },
    arriving: { here: words.here, dx: 0 },
  };
}

/** Old words clear the wall, then new ones come. Paint waits for letters that rise past it. */
const inOrder = (t: number, rising: boolean) => ({
  closing: 1 - smooth(clamp(t / HANDOVER)),
  opening: settle(clamp((t - HANDOVER) / (1 - HANDOVER))),
  gone: clamp(t / 0.4),
  here: clamp(rising ? (t - 0.55) / 0.45 : (t - 0.32) / 0.6),
});

/** A sentence turns from paint to light, or back, where it stands. The two overlap, so it can be read throughout. */
const inPlace = (t: number) => ({
  closing: 1 - smooth(clamp((t - 0.1) / 0.75)),
  opening: smooth(clamp(t / 0.8)),
  gone: smooth(clamp((t - 0.25) / 0.6)),
  here: smooth(clamp(t / 0.5)),
});

/** Whether both states say the same things in the same places, whichever of them are lit. */
function sameWords(a: Scene, b: Scene): boolean {
  const placed = ({ cut, solid, painted }: Scene) =>
    JSON.stringify([...cut, ...solid, ...painted].map(({ text, x, y }) => [text, x, y]).sort());
  return placed(a) === placed(b);
}

/** One state's letters, sorted against another's. */
const pick = (one: Scene, other: Scene, by: typeof shared) => ({
  cut: by(one.cut, other.cut),
  solid: by(one.solid, other.solid),
});

const shrinks = ({ old, opening }: { old: Opening; opening: Opening }) =>
  opening.w * opening.h < (old.w * old.h) / 2;

/** An opening in its own state. */
function at(opening: Opening, open: number, dx: number): PosedOpening {
  const { recess: _, ...rest } = opening;
  const { cells, tint } = opening;
  return {
    ...rest,
    x: opening.x + dx,
    open,
    cell: cells && ((k) => ({ open: isLit(opening, k) ? open : 0, tint })),
  };
}

/** A shutter comes down inside a hole; a grid's holes go dark in turn. */
function lowered(opening: Opening, level: number): PosedOpening {
  const whole = at(opening, opening.open, 0);
  const { cells, tint } = opening;
  if (cells) {
    const count = cells.columns * cells.rows;
    return {
      ...whole,
      cell: (k) => ({
        open: isLit(opening, k) ? opening.open * inTurn(level, turnOf(k, cells), count) : 0,
        tint,
      }),
    };
  }
  return { ...whole, y: opening.y + opening.h * (1 - level), h: opening.h * level };
}

/**
 * One hole on its way from its old box and tint to its new ones. Between a grid and a plain hole,
 * the grid's own holes widen until they meet, or part.
 */
function between(from: Opening, to: Opening, t: number, k: number, n: number): PosedOpening {
  const moved = inTurn(t, k, n);
  if (from.cells && !to.cells && moved === 1) return at(to, to.open, 0);
  const { recess: _, ...rest } = to;
  const grid = to.cells ?? from.cells;
  const count = grid ? grid.columns * grid.rows : 0;
  const [old, fresh] = [from, to].map((opening) => opening.cells ?? (grid && tiles(opening, grid)));
  const cells = grid &&
    old &&
    fresh && { ...grid, w: mix(old.w, fresh.w, moved), h: mix(old.h, fresh.h, moved) };
  return {
    ...rest,
    x: mix(from.x, to.x, moved),
    y: mix(from.y, to.y, moved),
    w: mix(from.w, to.w, moved),
    h: mix(from.h, to.h, moved),
    open: mix(from.open, to.open, moved),
    tint: mixRgb(from.tint, to.tint, moved),
    cells,
    cell:
      cells &&
      ((index) => {
        const turned = inTurn(t, turnOf(index, cells), count);
        const openIn = (one: Opening) => (!one.cells || isLit(one, index) ? one.open : 0);
        return {
          open: mix(openIn(from), openIn(to), turned),
          tint: mixRgb(from.tint, to.tint, turned),
        };
      }),
  };
}

/** The holes of `grid` laid edge to edge over a plain opening, with no seam between them. */
const tiles = ({ w, h }: Opening, { columns, rows }: { columns: number; rows: number }) => ({
  w: columns > 1 ? w / columns + 1 : w,
  h: rows > 1 ? h / rows + 1 : h,
});

/** Holes change in a wave from the left, with each column a little ragged. */
function turnOf(index: number, { columns, rows }: { columns: number; rows: number }): number {
  if (rows === 1) return index;
  const ragged = ((index * 7919) % 97) / 97;
  return (((index % columns) / columns) * 0.8 + ragged * 0.2) * (columns * rows - 1);
}

function lettersOf(scene: Pick<Scene, "cut" | "solid">, level: number, dx: number): PosedLetters[] {
  return [
    { lines: scene.cut, solid: false, level, dx },
    { lines: scene.solid, solid: true, level, dx },
  ].filter(({ lines }) => lines.length > 0);
}

function mixLight(a: Light, b: Light, t: number): Light {
  const point = (from: readonly [number, number], to: readonly [number, number]) =>
    [mix(from[0], to[0], t), mix(from[1], to[1], t)] as const;
  return {
    floor: mix(a.floor, b.floor, t),
    eye: point(a.eye, b.eye),
    sun: point(a.sun, b.sun),
    haze: mix(a.haze, b.haze, t),
    ambient: mix(a.ambient, b.ambient, t),
    thick: mix(a.thick, b.thick, t),
    sunlight: mix(a.sunlight, b.sunlight, t),
    glow: mix(a.glow, b.glow, t),
    top: mixRgb(a.top, b.top, t),
    mid: mixRgb(a.mid, b.mid, t),
    low: mixRgb(a.low, b.low, t),
    sunColor: mixRgb(a.sunColor, b.sunColor, t),
    cloud: mix(a.cloud, b.cloud, t),
    stars: mix(a.stars, b.stars, t),
    near: mix(a.near, b.near, t),
  };
}
