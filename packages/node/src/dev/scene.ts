/**
 * Finds the canvas a slide draws its scene on, and shows it on its own. It works on any canvas,
 * because it asks the browser and never the scene.
 */
import type { Page } from "playwright-core";
import { DeckError } from "./errors";

/** What a scene draws with. `worker` is a canvas handed to a worker, whose context is out of reach. */
export type SceneKind = "webgl" | "webgpu" | "worker" | "2d";

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The active slide's scene as it is now. */
export interface Scene {
  /** Undefined while no canvas on the slide has a context. */
  readonly kind: SceneKind | undefined;
  /** The part of each canvas that shows, inside any rounded or clipping parent, in window pixels. */
  readonly boxes: readonly Box[];
  /** Drawing size of the largest canvas, unless it draws in a worker. */
  readonly buffer: { width: number; height: number; area: number } | undefined;
  /** The scene's canvas was removed from the active slide and none took its place. A chart beside it doesn't. */
  readonly left: boolean;
  /** A canvas is showing and its WebGL context is lost. */
  readonly lost: boolean;
  /** WebGL or WebGPU was asked for, on this slide's canvas or on one that never reached the page. */
  readonly asked: boolean;
  /** The message the deck shows in place of a slide that threw while rendering. */
  readonly crash: string | undefined;
}

/** What stands behind the canvas while it is shown alone. No scene is likely to clear to it. */
export const BACKDROP = [255, 0, 254] as const;

/**
 * Remembers what each canvas draws with. Call it before navigation. With `gpu` false the page is
 * refused WebGL and WebGPU, and what asked for them is remembered all the same.
 */
export async function watchScene(page: Page, gpu = true): Promise<void> {
  await page.addInitScript(`if (window === top) {
    const kinds = new Map(); // each canvas that asked for a context, and the kind it asked for
    const contexts = []; // every WebGL context the page has made
    const kindOf = (type) =>
      /webgl/.test(type) ? "webgl" : type === "webgpu" ? "webgpu" : type === "2d" ? "2d" : undefined;
    for (const { prototype } of [HTMLCanvasElement, OffscreenCanvas]) {
      const getContext = prototype.getContext;
      prototype.getContext = function (type, ...rest) {
        const kind = kindOf(String(type));
        const refused = ${!gpu} && (kind === "webgl" || kind === "webgpu");
        const context = refused ? null : getContext.call(this, type, ...rest);
        if (kind && (context || !kinds.has(this))) kinds.set(this, kind);
        if (kind === "webgl" && context && !contexts.includes(context)) contexts.push(context);
        return context;
      };
    }
    const transfer = HTMLCanvasElement.prototype.transferControlToOffscreen;
    HTMLCanvasElement.prototype.transferControlToOffscreen = function () {
      kinds.set(this, "worker");
      return transfer.call(this);
    };

    // A scene may fail before it even asks for a context. A canvas made off the page to
    // measure text never leaves a slide, and a canvas on the previous slide doesn't count.
    const removed = new WeakMap(); // for each slide, the last scene it lost and whether it lost a 2D canvas
    const joined = new WeakMap(); // when each canvas was put on the page, counted in updates of the page
    let updates = 0;
    const canvasesIn = (nodes) => [...nodes].flatMap((node) =>
      node instanceof HTMLCanvasElement ? [node] : [...(node.querySelectorAll?.("canvas") ?? [])]);
    new MutationObserver((records) => {
      updates++;
      for (const { target, removedNodes } of records) {
        const slide = target.closest?.("[data-deck-active]");
        if (slide) for (const canvas of canvasesIn(removedNodes)) {
          const lost = kinds.get(canvas) === "2d" ? { a2d: true } : { scene: joined.get(canvas) ?? updates };
          removed.set(slide, { ...removed.get(slide), ...lost });
        }
      }
      for (const { addedNodes } of records)
        for (const canvas of canvasesIn(addedNodes)) joined.set(canvas, updates);
    }).observe(document, { childList: true, subtree: true });
    /**
     * Whether a slide lost its scene and has nothing in its place. What replaces a scene joins the page
     * after it, even if only for a moment they are both there. A chart that came with it doesn't.
     */
    function hasLeft(slide) {
      const { scene, a2d } = removed.get(slide) ?? {};
      const here = slide ? canvasesIn([slide]) : [];
      if (scene === undefined) return a2d === true && !here.length;
      return !here.some((canvas) => (kinds.get(canvas) ?? "2d") !== "2d" || joined.get(canvas) > scene);
    }

    const ranks = ["webgl", "webgpu", "worker", "2d"];
    const canvases = (only) => {
      const found = [...document.querySelectorAll("[data-deck-active] canvas")].filter((canvas) => kinds.has(canvas));
      const kind = only ?? ranks.find((rank) => found.some((canvas) => kinds.get(canvas) === rank));
      const gpu = kind !== "2d";
      return { kind, found: found.filter((canvas) => (kinds.get(canvas) !== "2d") === gpu) };
    };
    const shown = (canvas) => canvas.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    let sheet;

    /** The largest rectangle inside an element's border and rounded corners, and a canvas's padding. */
    function inside(element) {
      const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const scale = element.offsetWidth ? width / element.offsetWidth : 1;
      const edge = (side) => ((parseFloat(style["border" + side + "Width"]) || 0) +
        (element.tagName === "CANVAS" ? parseFloat(style["padding" + side]) || 0 : 0)) * scale;
      const radius = Math.max(...["TopLeft", "TopRight", "BottomRight", "BottomLeft"].map((corner) => {
        const value = style["border" + corner + "Radius"];
        return (parseFloat(value) || 0) * (value.includes("%") ? element.offsetWidth / 100 : 1);
      }));
      // 1 - cos 45°: how far a corner's arc reaches in along each side.
      const inset = Math.min(radius * scale, width / 2, height / 2) * 0.3;
      return {
        left: left + Math.max(edge("Left"), inset), top: top + Math.max(edge("Top"), inset),
        right: right - Math.max(edge("Right"), inset), bottom: bottom - Math.max(edge("Bottom"), inset),
      };
    }
    function visibleBox(canvas) {
      let box = inside(canvas);
      for (let parent = canvas.parentElement; parent; parent = parent.parentElement) {
        if (getComputedStyle(parent).overflow === "visible") continue;
        const clip = inside(parent);
        box = {
          left: Math.max(box.left, clip.left), top: Math.max(box.top, clip.top),
          right: Math.min(box.right, clip.right), bottom: Math.min(box.bottom, clip.bottom),
        };
      }
      // The outermost pixel of an edge may be blended with what is behind it.
      const x = Math.max(0, Math.ceil(box.left) + 1);
      const y = Math.max(0, Math.ceil(box.top) + 1);
      return {
        x, y,
        width: Math.min(innerWidth, Math.floor(box.right) - 1) - x,
        height: Math.min(innerHeight, Math.floor(box.bottom) - 1) - y,
      };
    }

    window.__deckScene = {
      async lose() {
        const losing = contexts.filter((gl) => !gl.isContextLost()).map((gl) => ({ gl, by: gl.getExtension("WEBGL_lose_context") }));
        const able = losing.filter(({ by }) => by);
        await Promise.all(able.map(({ gl, by }) => new Promise((done) => {
          gl.canvas.addEventListener("webglcontextlost", done, { once: true });
          by.loseContext();
        })));
        return able.length;
      },
      look(only) {
        const { kind, found } = canvases(only);
        const largest = found.sort((a, b) => b.width * b.height - a.width * a.height)[0];
        const rect = largest?.getBoundingClientRect();
        const lost = new Set(contexts.filter((gl) => gl.isContextLost()).map((gl) => gl.canvas));
        const crash = document.querySelector("[data-deck-active] > p")?.textContent;
        return {
          kind,
          left: hasLeft(document.querySelector("[data-deck-active]")),
          buffer: largest && kinds.get(largest) !== "worker"
            ? { width: largest.width, height: largest.height, area: rect.width * rect.height } : undefined,
          boxes: found.map(visibleBox).filter(({ width, height }) => width > 0 && height > 0),
          lost: found.some((canvas) => lost.has(canvas) && shown(canvas)),
          asked: [...kinds].some(([canvas, kind]) =>
            kind !== "2d" && (!canvas.isConnected || canvas.closest("[data-deck-active]"))),
          crash: /^Slide \\S+ (\\([^)]*\\) failed to render: |failed to load\\. See )/.test(crash) ? crash : undefined,
        };
      },
      /** Shows the scene alone, everything but the scene, or the page as it is. */
      show(part, only) {
        // A deck may fade every property. Without a duration nothing fades, and the duration goes
        // back only once the page looks as it did.
        const still = "transition-duration: 0s !important; transition-delay: 0s !important;";
        if (part === "all") {
          if (!sheet) return;
          sheet.textContent = "*, *::before, *::after { " + still + " }";
          for (const canvas of document.querySelectorAll("canvas[data-decks-scene]"))
            canvas.removeAttribute("data-decks-scene");
          getComputedStyle(document.documentElement).visibility;
          document.documentElement.getBoundingClientRect();
          sheet.remove();
          sheet = undefined;
          return;
        }
        for (const canvas of canvases(only).found)
          canvas.setAttribute("data-decks-scene", getComputedStyle(canvas).visibility);
        sheet = document.createElement("style");
        const paint = { magenta: "rgb(255 0 254)", green: "rgb(0 255 1)" }[part];
        sheet.textContent = paint
          ? "canvas[data-decks-scene] { object-fit: none !important; object-position: -100000px 0 !important; " +
            "filter: none !important; background: " + paint + " !important; " + still + " }"
          : part === "scene"
          ? "*:not([data-decks-scene]), *::before, *::after { visibility: hidden !important; " + still + " }" +
            "canvas[data-decks-scene] { background: none !important; " + still + " }" +
            "canvas[data-decks-scene=visible] { visibility: visible !important; }" +
            "html { background: rgb(${BACKDROP.join(",")}) !important; }"
          : "canvas[data-decks-scene] { visibility: hidden !important; " + still + " }" +
            (part === "bare" ? "[data-deck-layer=credit] { visibility: hidden !important; }" : "");
        document.documentElement.append(sheet);
      },
    };
  }`);
}

const ANSWER_MS = 20_000;

/**
 * Waits for the page to do something. Playwright would wait forever for a script, and says nothing
 * of the slide when a picture times out.
 * @throws {DeckError} When something on the slide blocks the page.
 */
export async function answered<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const silence = new Promise<never>((_, reject) => {
    const message = `The page has not answered for ${ANSWER_MS / 1000} s. Something on the slide never finishes, such as a loop in a frame or a physics step.`;
    timer = setTimeout(() => reject(new DeckError(message)), ANSWER_MS);
  });
  try {
    return await Promise.race([work, silence]);
  } finally {
    clearTimeout(timer);
  }
}

const ask = <T>(page: Page, script: string) => answered(page.evaluate<T>(script));

/** The scene on the active slide. `kind` counts only canvases of that kind, as an earlier look found. */
export function findScene(page: Page, kind?: SceneKind): Promise<Scene> {
  return ask(page, `window.__deckScene.look(${JSON.stringify(kind)})`);
}

/**
 * Takes a picture of the scene alone on the backdrop (`scene`), of the slide without it (`rest`), or
 * without it and the credit, which is on a slide with nothing else on it (`bare`), or of the slide with
 * a plain colour where the canvas is (`magenta`, `green`). Leaves the page as it was.
 *
 * @param change - Done to the page just before the picture, once the rest of it is hidden.
 */
export async function sceneShot(
  page: Page,
  part: "scene" | "rest" | "bare" | "magenta" | "green",
  kind?: SceneKind,
  change?: () => Promise<void>,
): Promise<Buffer> {
  await ask(page, `window.__deckScene.show("${part}", ${JSON.stringify(kind)})`);
  if (change) await answered(change());
  const shot = await answered(page.screenshot());
  await ask(page, 'window.__deckScene.show("all")');
  return shot;
}

/**
 * Takes away every WebGL context the page has made, and waits until each canvas has been told.
 * Returns how many there were to take.
 */
export function loseContexts(page: Page): Promise<number> {
  return ask(page, "window.__deckScene.lose()");
}
