/**
 * What a slide of a themed deck publishes for its theme to style by: attributes and variables on the
 * root, empty shape elements, and the resting place of its parts. A deck with no theme gets none.
 */
import type { SlideMeta } from "@react-decks/core";
import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { useDeckContext } from "../hooks";
import { publishParts } from "./part-geometry";

/**
 * The slide root's theme attributes, to spread on it, and the root itself once it has mounted.
 * The root is state and not a ref object, because a slide whose module is already loaded runs its
 * children's effects before React attaches a ref to the root around them.
 */
export function useThemeFacts(meta: SlideMeta, click: number) {
  const { source } = useDeckContext();
  const [root, setRoot] = useState<HTMLElement | null>(null);
  if (!source.theme) return { root, attributes: undefined };
  const style: CSSProperties & Record<`--deck-${string}`, number> = {
    "--deck-no": meta.no,
    "--deck-slides": source.manifest.slides.length,
    "--deck-click": click,
    "--deck-clicks": meta.clicks,
  };
  return {
    root,
    attributes: {
      ref: setRoot,
      "data-deck-themed": "",
      "data-deck-composition": meta.composition,
      style,
    },
  };
}

/** The theme's shapes. Mounts with the slide's content, so a slide that loads late is measured then. */
export function ThemeShapes(props: { root: HTMLElement | null; click: number; shown: boolean }) {
  const { theme } = useDeckContext().source;
  return theme ? <PlacedShapes count={theme.shapes} {...props} /> : null;
}

function PlacedShapes({
  count,
  root,
  click,
  shown,
}: {
  count: number;
  root: HTMLElement | null;
  click: number;
  shown: boolean;
}) {
  const placed = useRef(false);
  const [step, setStep] = useState({ click, back: false });
  if (step.click !== click) setStep({ click, back: click < step.click });
  // Back is as quick for a shape as for everything else on the slide.
  const style: CSSProperties & Record<"--deck-shape-time", string | undefined> = {
    "--deck-shape-time": step.back ? "var(--deck-dur-base)" : undefined,
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: a click can move the parts
  useLayoutEffect(() => {
    const appearing = !placed.current;
    placed.current = root !== null && shown;
    if (!root || !shown) return;
    return appearing ? withoutGliding(root, () => publishParts(root)) : publishParts(root);
  }, [root, click, shown]);
  return Array.from({ length: count }, (_, index) => index + 1).map((number) => (
    <div
      key={number}
      data-deck-layer="shape"
      data-deck-shape={number}
      aria-hidden="true"
      style={style}
    />
  ));
}

/**
 * Runs `place` with the shapes' transitions off. Measuring lays the slide out with whatever positions
 * it last had, so a slide that has just appeared would otherwise show its shapes gliding from there.
 */
function withoutGliding<T>(root: HTMLElement, place: () => T): T {
  const shapes = root.querySelectorAll<HTMLElement>(":scope > [data-deck-shape]");
  for (const shape of shapes) shape.style.transition = "none";
  const placed = place();
  // Reading layout commits the new positions while the transitions are still off.
  root.getBoundingClientRect();
  for (const shape of shapes) shape.style.removeProperty("transition");
  return placed;
}
