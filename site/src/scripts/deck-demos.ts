// Mounts the live player over each guide demo's poster (src/lib/markdown.ts renders the figure)
// once it comes within LEAD pixels of the viewport, so the deck is booting before the reader
// reaches it. At most LIVE players run at once: mounting another sends the
// earliest one that has scrolled away back to its poster, so a long page never holds more
// than a few live decks; a stage actually in the viewport may also take the place of one that is
// only inside the lead. The player itself keeps reduced motion to the poster and Play. A choice
// figure has one player for all its options, and its poster follows the option the reader picked.
// The lines a step runs (the fence's `lines`) are marked while the live deck is on that step.
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { DeckPlayer } from "../components/landing/DeckPlayer";
import type { DemoPlayer, RangePlayer, ReelPlayer } from "../data/demo-examples";
import { STEPS_ATTRIBUTE } from "../lib/demo-lines";
import { type Example, posterSrcset } from "../lib/player/example";
import { wireDemoOptions } from "./demo-options";

const LIVE = 3;
const LEAD = 600;

type Stage = {
  element: HTMLElement;
  demo: DemoPlayer;
  /** What the stage plays: the demo itself, or the picked option of a choice. */
  player: ReelPlayer | RangePlayer;
  poster: string;
  root: Root | null;
  visible: boolean;
};

/** The player of one option of a choice, by its position in the figure. */
function optionPlayer(demo: DemoPlayer, index: number): RangePlayer {
  const option = demo.kind === "choice" ? demo.options[index] : undefined;
  if (!option) throw new Error(`The ${demo.kind} demo has no option ${index}`);
  return option.player;
}

function stageOf(element: HTMLElement): Stage {
  const demo = JSON.parse(element.dataset.deckDemoPlayer ?? "") as DemoPlayer;
  const player = demo.kind === "choice" ? optionPlayer(demo, 0) : demo;
  return { element, demo, player, poster: element.innerHTML, root: null, visible: false };
}

/** The server-rendered poster markup, showing another example's poster. */
function posterFor(markup: string, { poster, title }: Example): string {
  if (!poster) return markup;
  // A template's content is inert, so the images it holds do not load while they are rewritten.
  const template = document.createElement("template");
  template.innerHTML = markup;
  for (const source of template.content.querySelectorAll("source"))
    source.setAttribute(
      "srcset",
      posterSrcset(poster, source.getAttribute("type") === "image/avif" ? "avif" : "webp"),
    );
  const image = template.content.querySelector("img");
  image?.setAttribute("src", `${poster.base}-1280.webp`);
  image?.setAttribute("alt", title);
  return template.innerHTML;
}

/** Marks the code lines that the player's step runs, and unmarks the figure's others. */
function markLines({ element, player }: Stage, at: { slide: number; beat: number } | null) {
  const figure = element.closest("[data-deck-demo]");
  const step = String(
    player.example.states.findIndex((state) => state.slide === at?.slide && state.beat === at.beat),
  );
  for (const line of figure?.querySelectorAll(`[${STEPS_ATTRIBUTE}]`) ?? [])
    line.toggleAttribute(
      "data-running",
      line.getAttribute(STEPS_ATTRIBUTE)?.split(" ").includes(step) ?? false,
    );
}

function renderPlayer(root: Root, stage: Stage) {
  const { player } = stage;
  // A reel waits for Play; a framed demo replays its slides once it is on screen.
  root.render(
    createElement(DeckPlayer, {
      examples: [player.example],
      range: player.kind === "range" ? player.range : undefined,
      autoplay: player.kind === "range",
      onStep: (at) => markLines(stage, at),
    }),
  );
}

/** Plays the picked option in the live player, or shows its poster where none is mounted. */
function pickOption(stage: Stage, index: number) {
  stage.player = optionPlayer(stage.demo, index);
  stage.poster = posterFor(stage.poster, stage.player.example);
  if (stage.root) renderPlayer(stage.root, stage);
  else stage.element.innerHTML = stage.poster;
}

/** Wires the radios of every choice figure to its stage; the returned function releases them. */
function followOptions(stages: Stage[]) {
  const releases = stages.flatMap((stage) => {
    const figure = stage.element.closest<HTMLElement>('[data-deck-demo="choice"]');
    return figure ? [wireDemoOptions(figure, (index) => pickOption(stage, index))] : [];
  });
  return () => {
    for (const release of releases) release();
  };
}

/**
 * Mounts a live player over each demo's poster as it nears the viewport, and wires option pickers.
 *
 * @param live - The most players to run at once.
 * @returns Puts every poster back and stops watching.
 */
export function mountDeckDemos(doc: Document = document, live = LIVE) {
  const stages: Stage[] = Array.from(
    doc.querySelectorAll<HTMLElement>("[data-deck-demo-player]"),
    stageOf,
  );
  const mounted: Stage[] = [];
  const unmount = (stage: Stage) => {
    // Keep the player's height so the page above the reader does not shift when it goes.
    stage.element.style.minHeight = `${stage.element.offsetHeight}px`;
    stage.root?.unmount();
    stage.root = null;
    stage.element.innerHTML = stage.poster;
    markLines(stage, null);
    mounted.splice(mounted.indexOf(stage), 1);
  };
  const mount = (stage: Stage) => {
    if (stage.root) return;
    if (mounted.length >= live) {
      // Players that left the lead go first; a stage in the viewport may also take one that sits
      // only in the lead margin, so margin-only players never hold out a stage the reader sees.
      const away =
        mounted.find((other) => !other.visible) ??
        (inViewport(stage.element)
          ? mounted.find((other) => !inViewport(other.element))
          : undefined);
      if (!away) return;
      unmount(away);
    }
    stage.element.replaceChildren();
    stage.root = createRoot(stage.element);
    renderPlayer(stage.root, stage);
    mounted.push(stage);
  };
  const view = doc.defaultView ?? window;
  const near = (element: HTMLElement, lead: number) => {
    const { top, bottom } = element.getBoundingClientRect();
    return bottom > -lead && top < view.innerHeight + lead;
  };
  const onScreen = (element: HTMLElement) => near(element, LEAD);
  const inViewport = (element: HTMLElement) => near(element, 0);
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const stage = stages.find((item) => item.element === entry.target);
        if (stage) stage.visible = entry.isIntersecting;
      }
      // Entries arrive in batches; measure the live ones again so one that left in a batch
      // not yet delivered can still make room.
      for (const stage of mounted) stage.visible = onScreen(stage.element);
      // A demo that came into view while three others were live gets its turn once one leaves.
      for (const stage of stages) if (stage.visible) mount(stage);
    },
    { rootMargin: `${LEAD}px 0px` },
  );
  const releaseOptions = followOptions(stages);
  for (const stage of stages) observer.observe(stage.element);
  return () => {
    releaseOptions();
    observer.disconnect();
    for (const stage of [...mounted]) unmount(stage);
  };
}
