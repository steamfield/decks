/** Read geometry in frame coordinates before the transition writes any styles. */
import type { Piece, Scene, SlideChange } from "./registry";

type Drawable = Piece["el"];
function drawable(el: Element): el is Drawable {
  return el instanceof HTMLElement || el instanceof SVGElement;
}

function visible(el: Element) {
  const style = getComputedStyle(el);
  return (
    style.display !== "none" &&
    style.visibility === "visible" &&
    style.clipPath !== "inset(50%)" &&
    !(
      el.clientWidth <= 1 &&
      el.clientHeight <= 1 &&
      (style.overflow === "hidden" || style.clip.startsWith("rect("))
    )
  );
}

function matches(root: HTMLElement) {
  const names = new Map<string, Drawable | undefined>();
  for (const el of root.querySelectorAll("[data-deck-morph]")) {
    const name = el.getAttribute("data-deck-morph");
    if (
      !name ||
      !drawable(el) ||
      el.closest("[data-deck-layer]") ||
      !visible(el) ||
      !el.getClientRects().length
    )
      continue;
    names.set(name, names.has(name) ? undefined : el);
  }
  return names;
}

function role(el: Drawable): Piece["role"] {
  if (el.matches("h1,h2,h3,h4,h5,h6")) return "heading";
  if (el.matches("p")) return "text";
  if (el.matches("li")) return "item";
  return "figure";
}

function openColumn(el: Drawable) {
  if (
    !el.matches("div,section") ||
    !el.children.length ||
    !el.parentElement?.matches('[data-deck-layout="two-col"],[data-deck-layout="image-side"]')
  )
    return false;
  const style = getComputedStyle(el);
  return (
    style.backgroundImage === "none" &&
    style.backgroundColor === "rgba(0, 0, 0, 0)" &&
    !parseFloat(style.borderWidth) &&
    style.boxShadow === "none"
  );
}

function measure(
  root: HTMLElement,
  paired: Set<Drawable>,
  piece: (el: Drawable, role: Piece["role"]) => Piece,
) {
  const pieces: Piece[] = [];
  const children = [...root.children].filter((el) => !el.hasAttribute("data-deck-layer"));
  const only = children.length === 1 ? children[0] : undefined;
  const wrapper =
    only instanceof HTMLElement &&
    only.matches("div,section,main,article") &&
    only.children.length &&
    only.offsetWidth === root.offsetWidth &&
    only.offsetHeight === root.offsetHeight &&
    !paired.has(only)
      ? only
      : undefined;
  function visit(el: Element) {
    if (!drawable(el) || paired.has(el) || !visible(el) || el.matches("script,style,defs")) return;
    if (
      el === wrapper ||
      el.matches("[data-deck-layout],ul,ol") ||
      openColumn(el) ||
      [...paired].some((child) => el.contains(child))
    ) {
      for (const child of el.children) visit(child);
    } else pieces.push(piece(el, role(el)));
  }
  for (const child of children) visit(child);
  const layers = wrapper ? [root, wrapper] : [root];
  const backgrounds = layers.map((el) => getComputedStyle(el).background);
  const scene: Scene = { root, ground: document.createElement("div"), pieces };
  return { scene, layers, backgrounds };
}

/** Pairs only explicit, unambiguous Morph names. */
export function measureScenes(from: HTMLElement, to: HTMLElement) {
  const frame = from.parentElement ?? from;
  const origin = frame.getBoundingClientRect();
  const scale = origin.width / frame.offsetWidth;
  function piece(el: Drawable, role: Piece["role"]): Piece {
    const r = el.getBoundingClientRect();
    return {
      el,
      role,
      box: {
        x: (r.x - origin.x) / scale,
        y: (r.y - origin.y) / scale,
        width: r.width / scale,
        height: r.height / scale,
      },
    };
  }
  const shared = new Map<string, { from: Piece; to: Piece }>();
  const paired = new Set<Drawable>();
  const targets = matches(to);
  for (const [name, el] of matches(from)) {
    const other = targets.get(name);
    if (!el || !other) continue;
    paired.add(el);
    paired.add(other);
    shared.set(name, { from: piece(el, "shared"), to: piece(other, "shared") });
  }
  return { from: measure(from, paired, piece), to: measure(to, paired, piece), shared };
}

/** Save inline values and priorities in reverse write order, including repeated registrations. */
export function styleJournal() {
  const undo: (() => void)[] = [];
  const restore: SlideChange["restore"] = (el, properties) => {
    if (!drawable(el)) return;
    for (const property of properties) {
      const value = el.style.getPropertyValue(property);
      const priority = el.style.getPropertyPriority(property);
      undo.push(() => el.style.setProperty(property, value, priority));
    }
  };
  return {
    restore,
    reset: () => {
      for (const action of undo.reverse()) action();
    },
  };
}

/** Paint wrapper and slide backgrounds together below the arriving below layer. */
export function paintGrounds(
  scenes: ReturnType<typeof measureScenes>,
  restore: SlideChange["restore"],
) {
  for (const { scene, layers, backgrounds } of [scenes.to, scenes.from]) {
    const ground = scene.ground;
    ground.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:-2";
    layers.forEach((el, index) => {
      const paint = document.createElement("div");
      paint.style.cssText = "position:absolute;inset:0";
      paint.style.background = backgrounds[index] ?? "";
      ground.append(paint);
      restore(el, ["background-color", "background-image"]);
      el.style.setProperty("background-color", "transparent", "important");
      el.style.setProperty("background-image", "none", "important");
    });
    scene.root.parentElement?.append(ground);
  }
  return scenes.from.backgrounds.join() !== scenes.to.backgrounds.join();
}
