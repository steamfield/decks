// Build-time loader for the example decks. The registry (examples.json) says
// which decks the page shows and how each was made; everything else comes from
// files generated from the decks themselves:
//   fixtures/examples/<name>.json        `make demo`: title, slide titles, every step's caption
//   fixtures/examples/<name>.loop.json   `make demo`: the step the hero loop shows at each time
//   fixtures/examples/<name>.edits.json  scripts/edits.mjs: the edit after the agent's draft
//   fixtures/<run>.json                  scripts/excerpt-run.mjs: the recorded agent run
//   public/posters/, public/loops/       `make demo`: images and video
// Swapping the hero is adding an entry at the top of examples.json plus its fixtures.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type Editor,
  type Edits,
  type Example,
  type ExampleState,
  editedBy,
  editSize,
  type Loop,
  type LoopMark,
  type Poster,
  type Provenance,
  type ProvenanceKind,
  type RunSummary,
} from "../lib/player/example";
import { loadRun, runFigures } from "./fixtures";

export type ExampleEntry = {
  name: string;
  /** The directory under examples/, when it isn't `name`: a themed build of that deck. */
  deck?: string;
  /** The theme the build's theme.json names in place of the deck's own. */
  theme?: string;
  startSlide?: number;
  startBeat?: number;
  provenance: ProvenanceKind;
  run?: { fixture: string; setup: "repo" | "init" };
  edits?: ({ from: string; to: string } | { commits: string[] }) & { by: Editor };
  loop?: boolean;
  /** Further posters of the deck, shot at a slide and step as public/posters/<name>-<poster>-<width>. */
  posters?: { name: string; slide: number; beat: number }[];
  featured?: { label: string; hint: string };
  attribution?: { label: string; href?: string };
  /** false keeps the deck out of the landing player and gallery (the guide's demos play it). */
  listed?: boolean;
};

// Read rather than imported, so Node scripts and Playwright load this module as Vite does.
const registry = JSON.parse(
  readFileSync(join(process.cwd(), "src/data/examples.json"), "utf8"),
) as { examples: ExampleEntry[] };

export const ENTRIES = registry.examples;
export const EXAMPLE_NAMES = ENTRIES.map((entry) => entry.name);

/** What `make demo` writes per deck. */
export type Recording = {
  title: string;
  slides: number;
  slideTitles: string[];
  startSlide: number;
  startBeat: number;
  states: ExampleState[];
};

// Builds and tests run from site/.
const site = process.cwd();
const repo = join(site, "..");
const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));

export const deckDir = (name: string) => join(repo, "examples", entryFor(name)?.deck ?? name);
export const recordingPath = (name: string) => join(site, "fixtures/examples", `${name}.json`);
export const loopPath = (name: string) => join(site, "fixtures/examples", `${name}.loop.json`);
export const editsPath = (name: string) => join(site, "fixtures/examples", `${name}.edits.json`);

export const entryFor = (name: string) => ENTRIES.find((entry) => entry.name === name);

/** The 1-based slide the poster, the loop and the live deck start on; the first story slide when unset. */
export const startSlideOf = (name: string) => entryFor(name)?.startSlide;

/** The 0-based step on the start slide the poster, the loop and the live deck start on. */
export const startBeatOf = (name: string) => entryFor(name)?.startBeat ?? 0;

/** How the deck was made; an agent deck's label ends with the edit's size from git. */
export function provenanceOf(entry: ExampleEntry, edits: Edits | null = null): Provenance {
  const where =
    entry.run?.setup === "init"
      ? "in a fresh project with decks init"
      : "with this repository's agent setup";
  const size = edits ? ` (${editSize(edits)})` : "";
  const labels: Record<ProvenanceKind, string> = {
    agent: `Drafted by Claude Code ${where}, then ${editedBy(entry.edits?.by ?? "hand")}${size}`,
    talk: "From the talks Decks was extracted from",
    template: "Template deck",
    hand: "Built by hand",
  };
  return { kind: entry.provenance, label: entry.attribution?.label ?? labels[entry.provenance] };
}

export function loadRecording(name: string): Recording | null {
  const path = recordingPath(name);
  return existsSync(path) ? (readJson(path) as Recording) : null;
}

function loadLoop(name: string): Loop | null {
  const files = ["webm", "mp4"].map((ext) => join(site, "public/loops", `${name}.${ext}`));
  if (!existsSync(loopPath(name)) || !files.every((file) => existsSync(file))) return null;
  const { width, height, marks } = readJson(loopPath(name)) as {
    width: number;
    height: number;
    marks: LoopMark[];
  };
  return { base: `/loops/${name}`, width, height, marks };
}

function loadRunSummary(entry: ExampleEntry): RunSummary | null {
  if (!entry.run) return null;
  const run = loadRun(entry.run.fixture);
  return { prompt: run.prompt, setup: entry.run.setup, ...runFigures(run) };
}

/** The edits fixture as scripts/edits.mjs wrote it (without `by`, which the registry holds). */
export function loadEdits(name: string): Omit<Edits, "by"> | null {
  const path = editsPath(name);
  return existsSync(path) ? (readJson(path) as Omit<Edits, "by">) : null;
}

/** The poster `make demo` shot as public/posters/<file>-<width>, or null when it hasn't. */
function posterOf(file: string): Poster | null {
  const shot = (width: number) => existsSync(join(site, "public/posters", `${file}-${width}.avif`));
  if (!shot(1280)) return null;
  const wide = shot(1920);
  return { base: `/posters/${file}`, width: wide ? 1920 : 1280, height: wide ? 1080 : 720 };
}

/**
 * The entry's further posters (its `posters` in examples.json), by name. Throws when one has
 * not been shot, since a page that names it has nothing to show in its place.
 */
export function loadPosters(entry: ExampleEntry): Record<string, Poster> {
  return Object.fromEntries(
    (entry.posters ?? []).map(({ name }) => {
      const poster = posterOf(`${entry.name}-${name}`);
      if (!poster)
        throw new Error(
          `public/posters/${entry.name}-${name}-1280.avif is missing: run node scripts/demo.mjs --only ${entry.name}`,
        );
      return [name, poster];
    }),
  );
}

export function loadExample(entry: ExampleEntry): Example {
  const { name } = entry;
  const recording = loadRecording(name);
  const fixture = entry.edits ? loadEdits(name) : null;
  const edits = fixture && entry.edits ? { ...fixture, by: entry.edits.by } : null;
  return {
    name,
    featured: entry.featured,
    attribution: entry.attribution,
    title: recording?.title || name,
    href: `/d/${name}/`,
    slides: recording?.slides ?? 0,
    slideTitles: recording?.slideTitles ?? [],
    startSlide: recording?.startSlide ?? 1,
    startBeat: recording?.startBeat ?? 0,
    states: recording?.states ?? [],
    provenance: provenanceOf(entry, edits),
    poster: posterOf(name),
    loop: entry.loop ? loadLoop(name) : null,
    run: loadRunSummary(entry),
    edits,
  };
}

/** Every listed example in gallery order; the first is the hero. */
export const loadExamples = (): Example[] =>
  ENTRIES.filter((entry) => entry.listed !== false).map(loadExample);
