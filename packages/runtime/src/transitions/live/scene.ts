/** Read geometry in frame coordinates before the transition writes any styles. */
import type { Piece, Scene, SlideChange } from "./registry";

/** The layer a `Drift` moves. It has no paint, so what it holds takes part by itself. */
const DRIFTING = "[data-deck-drifting]";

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
  const wrapper = wrapperOf(root);
  const names = new Map<string, Drawable | undefined>();
  for (const el of root.querySelectorAll("[data-deck-morph]")) {
    const name = el.getAttribute("data-deck-morph");
    if (
      !name ||
      !drawable(el) ||
      el.closest("[data-deck-layer]") ||
      blocked(el, root, wrapper) ||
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
  // Markdown wraps an image in a paragraph.
  if (el.matches("p"))
    return !el.textContent?.trim() && el.querySelector("img,video,svg,canvas") ? "figure" : "text";
  if (el.matches("li")) return "item";
  return "figure";
}

function painted(el: Element) {
  const style = getComputedStyle(el);
  return (
    [...el.childNodes].some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    ) ||
    style.backgroundImage !== "none" ||
    style.backgroundColor !== "rgba(0, 0, 0, 0)" ||
    [
      style.borderTopWidth,
      style.borderRightWidth,
      style.borderBottomWidth,
      style.borderLeftWidth,
    ].some((width) => parseFloat(width) > 0) ||
    style.boxShadow !== "none"
  );
}

function onlyChild(el: Element) {
  const children = [...el.children].filter((child) => !child.hasAttribute("data-deck-layer"));
  return children.length === 1 ? children[0] : undefined;
}

function wrapperOf(root: HTMLElement) {
  const outer = onlyChild(root);
  // A slow camera move around the slide is not the slide's own wrapper.
  const only = outer?.matches(DRIFTING) ? onlyChild(outer) : outer;
  return only instanceof HTMLElement &&
    only.matches("div,section,main,article") &&
    only.children.length &&
    only.offsetWidth === root.offsetWidth &&
    only.offsetHeight === root.offsetHeight &&
    !only.hasAttribute("data-deck-morph")
    ? only
    : undefined;
}

function blocked(el: Element, root: HTMLElement, wrapper: Element | undefined) {
  for (let parent = el.parentElement; parent && parent !== root; parent = parent.parentElement) {
    if (!visible(parent) || (parent !== wrapper && painted(parent))) return true;
  }
  return false;
}

/** Whether a themed slide's pieces are inside this element. An item or a panel moves as one. */
function wrapsParts(el: Element) {
  return (
    !el.matches('[data-deck-part="item"],[data-deck-part="panel"]') &&
    el.querySelector("[data-deck-part]") !== null
  );
}

function measure(
  root: HTMLElement,
  paired: Set<Drawable>,
  piece: (el: Drawable, role: Piece["role"]) => Piece,
) {
  const pieces: Piece[] = [];
  const wrapper = wrapperOf(root);
  const themed = root.hasAttribute("data-deck-themed");
  const children = [...root.children].filter((el) => !el.hasAttribute("data-deck-layer"));
  function visit(el: Element) {
    if (!drawable(el) || paired.has(el) || !visible(el) || el.matches("script,style,defs")) return;
    if (
      el === wrapper ||
      (el.matches(DRIFTING) && !painted(el)) ||
      (!painted(el) &&
        (el.matches("[data-deck-layout],ul,ol") ||
          (el.matches("div,section") &&
            el.children.length &&
            el.parentElement?.matches(
              '[data-deck-layout="two-col"],[data-deck-layout="image-side"]',
            )) ||
          (themed && wrapsParts(el)) ||
          [...paired].some((child) => el.contains(child))))
    ) {
      for (const child of el.children) visit(child);
    } else pieces.push(piece(el, role(el)));
  }
  for (const child of children) visit(child);
  const layers = wrapper ? [root, wrapper] : [root];
  const backgrounds = layers.map((el) => ({
    background: getComputedStyle(el).background,
    // A wrapper's picture is where its `Drift` has moved it.
    transform: el.parentElement?.matches(DRIFTING)
      ? getComputedStyle(el.parentElement).transform
      : "none",
  }));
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
  const sources = matches(from);
  const nested = (
    el: Drawable,
    own: ReturnType<typeof matches>,
    opposite: ReturnType<typeof matches>,
  ) => {
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
      const name = parent.getAttribute("data-deck-morph");
      if (name && own.get(name) === parent && opposite.get(name)) return true;
    }
    return false;
  };
  for (const [name, el] of sources) {
    const other = targets.get(name);
    if (!el || !other || nested(el, sources, targets) || nested(other, targets, sources)) continue;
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
    for (const name of properties) {
      // gsap and `el.style` spell it zIndex. getPropertyValue ignores that without a word.
      const property = name.startsWith("--")
        ? name
        : name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      const value = el.style.getPropertyValue(property);
      const priority = el.style.getPropertyPriority(property);
      undo.push(() => el.style.setProperty(property, value, priority));
    }
  };
  return {
    restore,
    reset: () => {
      for (let action = undo.pop(); action; action = undo.pop()) action();
    },
  };
}

/** Paint wrapper and slide backgrounds together below the arriving below layer. */
export function paintGrounds(
  scenes: ReturnType<typeof measureScenes>,
  restore: SlideChange["restore"],
) {
  for (const { scene, layers, backgrounds } of [scenes.from, scenes.to]) {
    const ground = scene.ground;
    ground.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:-2147483648";
    layers.forEach((el, index) => {
      const paint = document.createElement("div");
      paint.style.cssText = "position:absolute;inset:0";
      Object.assign(paint.style, backgrounds[index]);
      ground.append(paint);
      restore(el, ["background-color", "background-image"]);
      el.style.setProperty("background-color", "transparent", "important");
      el.style.setProperty("background-image", "none", "important");
    });
    scene.root.parentElement?.prepend(ground);
  }
  return JSON.stringify(scenes.from.backgrounds) !== JSON.stringify(scenes.to.backgrounds);
}
