/** The figures of the talk, each drawn as openings in the wall from its data module. */
import { CITIES, SORT } from "../data/cities";
import { DIAGRAMS, SCRIPTS, SILENT, WIDTHS } from "../data/counts";
import { ANSWERED, count, ROWS } from "../data/overdose";
import { COUNTS, RESULT, RUN, RUN_GRID } from "../data/rr";
import { Cells, Opening, Say } from "./parts";

const BARS = { left: 700, pitch: 188, width: 142, floor: 880, perMillion: 0.66 };

/** Six bars standing on the floor: shut and alphabetical, or sorted and open. */
export function CityBars({ sorted = false }: { sorted?: boolean }) {
  const cities = sorted ? CITIES.toSorted((a, b) => b.millions - a.millions) : CITIES;
  return cities.map(({ name, millions }, k) => {
    const h = millions * BARS.perMillion;
    const x = BARS.left + k * BARS.pitch;
    const y = BARS.floor - h;
    return [
      <Opening key={name} id={name} x={x} y={y} w={BARS.width} h={h} shut={!sorted} recess />,
      <Say key={`${name}-label`} x={x + BARS.width / 2} y={y - 50} size={31} align="center">
        {name}
      </Say>,
      sorted && (
        <Say key={`${name}-value`} x={x + BARS.width / 2} y={y - 92} size={36} align="center">
          ${Math.round(millions)}M
        </Say>
      ),
    ];
  });
}

const RUN_BOX = { x: 110, y: 270, w: 1700, h: 566 };
/** Where the two failures sit among the tests: schematic. */
const FAILED_AT = [
  { column: 38, row: 11 },
  { column: 84, row: 27 },
];

/** A hole for each test of one run. The two failures open into slots that name them. */
export function TestRun({ failuresOnly = false }: { failuresOnly?: boolean }) {
  const { columns, rows } = RUN_GRID;
  const hole = 8.6;
  return [
    !failuresOnly && (
      <Cells key="run" id="run" {...RUN_BOX} columns={columns} rows={rows} hole={[hole, hole]} />
    ),
    ...RUN.failed.map((name, k) => {
      const at = FAILED_AT[k];
      if (!at) throw new Error(`No place in the grid for "${name}".`);
      const small = {
        x: RUN_BOX.x + (at.column * (RUN_BOX.w - hole)) / (columns - 1),
        y: RUN_BOX.y + (at.row * (RUN_BOX.h - hole)) / (rows - 1),
        w: hole,
        h: hole,
      };
      const y = 330 + k * 220;
      return [
        <Opening
          key={name}
          id={`failure-${k}`}
          {...(failuresOnly ? { x: 110, y, w: 1700, h: 150 } : small)}
        />,
        failuresOnly && (
          <Say key={`${name}-name`} x={158} y={y + 46} size={42} face="mono" tone="ink">
            {name}
          </Say>
        ),
      ];
    }),
  ];
}

/** The ones drawn upright: schematic, seven of fifteen. */
const FOLDED: ReadonlySet<number> = new Set([1, 4, 6, 7, 10, 12, 13]);

export function Diagrams({ folded = false }: { folded?: boolean }) {
  return Array.from({ length: DIAGRAMS.drawn }, (_, k) => {
    const x = 960 + (k % 5) * 196;
    const y = 190 + Math.floor(k / 5) * 250;
    const box =
      folded && FOLDED.has(k)
        ? { x: x - 25, y: y - 104, w: 50, h: 208 }
        : { x: x - 82, y: y - 27, w: 164, h: 54 };
    // biome-ignore lint/suspicious/noArrayIndexKey: a diagram is only its place in the grid.
    return <Opening key={k} id={`diagram-${k}`} {...box} />;
  });
}

/** Months from February 2023, the first any row covers, to December 2024, the last. */
const MONTH = 1700 / 23;
const ROW = { top: 240, pitch: 48.5, height: 40 };

/** Twelve rows of twelve months each, on one time scale; or December's alone, grown to a panel. */
export function OverdoseRows({ decemberOnly = false }: { decemberOnly?: boolean }) {
  if (decemberOnly) return <Opening id="panel" x={110} y={240} w={1700} h={560} />;
  return ROWS.map(({ month, deaths }, k) => {
    const x = 110 + k * MONTH;
    const y = ROW.top + k * ROW.pitch;
    const december = k === ROWS.length - 1;
    return [
      <Opening
        key={month}
        id={december ? "panel" : month}
        x={x}
        y={y}
        w={12 * MONTH}
        h={ROW.height}
      />,
      <Say key={`${month}-deaths`} x={x + 34} y={y + 4} size={31} tone="ink">
        {count(deaths)}
      </Say>,
    ];
  });
}

const SILENT_BOX = { x: 110, y: 352, w: 1700, h: 400 };
const SILENT_HOLE = [30, 30] as const;

/** A shut hole for each call that got nothing back; then a row of calls that did. */
export function SilentCalls({ answered = false }: { answered?: boolean }) {
  const { columns, rows } = SILENT;
  return (
    <>
      <Cells
        id="silent"
        {...SILENT_BOX}
        columns={columns}
        rows={rows}
        hole={SILENT_HOLE}
        lit={[]}
        recess
      />
      <Cells
        id="results"
        x={SILENT_BOX.x}
        y={790}
        w={SILENT_BOX.w}
        h={80}
        columns={columns}
        hole={[30, 80]}
        lit={answered ? "all" : []}
      />
    </>
  );
}

const SCRIPTS_BOX = { x: 110, y: 268, w: 1700, h: 580 };
const SCREEN = [26, 20] as const;
/** The hole that grows into the command: schematic. */
const KEPT = { column: 24, row: 7 };

/** A small screen for each script, or the one command that replaced them. */
export function Scripts({ replaced = false }: { replaced?: boolean }) {
  const { columns, rows } = SCRIPTS;
  const { x, y, w, h } = SCRIPTS_BOX;
  if (replaced)
    return (
      <>
        <Opening id="command" x={110} y={360} w={1700} h={260} />
        <Say as="code" x={168} y={438} size={72} face="mono" tone="ink">
          shot 3000 -w 390,1280 -t light,dark
        </Say>
      </>
    );
  return (
    <>
      <Cells id="scripts" {...SCRIPTS_BOX} columns={columns} rows={rows} hole={SCREEN} />
      <Opening
        id="command"
        x={x + (KEPT.column * (w - SCREEN[0])) / (columns - 1)}
        y={y + (KEPT.row * (h - SCREEN[1])) / (rows - 1)}
        w={SCREEN[0]}
        h={SCREEN[1]}
      />
    </>
  );
}

const OUTPUT = [
  RESULT.replace(',"status":"success"', ""),
  SORT,
  COUNTS,
  `It needs ${WIDTHS.needs} px`,
  ANSWERED,
  "351 calls",
];

/** Lines of output from earlier slides, in order, in a slot each. */
export function EarlierOutput() {
  return OUTPUT.map((text, k) => {
    const y = 92 + k * 128;
    const x = 1030;
    return [
      <Opening key={text} id={`output-${k}`} x={x} y={y} w={text.length * 23.5 + 72} h={88} />,
      <Say key={`${text}-text`} x={x + 34} y={y + 20} size={36} face="mono" tone="ink">
        {text}
      </Say>,
    ];
  });
}
