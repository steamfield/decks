/** Click-driven elements and grouped reveals. */
import { type StepState, stepState } from "@react-decks/core";
import { useSlide } from "@react-decks/runtime";
import {
  Children,
  type CSSProperties,
  cloneElement,
  type HTMLAttributes,
  isValidElement,
  type ReactNode,
  useState,
} from "react";

/** Built-in poses or a name styled by the deck. */
export type StepPreset =
  | "fade"
  | "rise"
  | "drop"
  | "scale"
  | "blur"
  | "wipe"
  | "mask"
  | (string & {});
type StepElement = "div" | "span" | "li" | "p" | "g";

/**
 * Read the pose at this click.
 * @throws {Error} When until is at or before at.
 */
export function useStepState(at: number, until?: number): StepState {
  return stepState(useSlide().clicks, at, until);
}

function stepAttributes(state: StepState, enter: StepPreset = "fade", exit: StepPreset = "fade") {
  const hidden = state === "before" || state === "gone";
  return {
    "data-step-state": state,
    "data-step-enter": enter,
    "data-step-exit": exit,
    "aria-hidden": hidden ? true : undefined,
    inert: hidden ? true : undefined,
  };
}

/** Both directions can land on "current". Remember which hidden pose we came from. */
export function useReturnTiming(
  state: StepState,
): (CSSProperties & Record<`--${string}`, string>) | undefined {
  const [exited, setExited] = useState(state === "gone");
  if (state === "gone" && !exited) setExited(true);
  if (state === "before" && exited) setExited(false);
  return exited && state !== "gone" && state !== "before"
    ? {
        "--mask-floor": "calc(-1 * var(--mask-clear))",
        "--step-time": "calc(var(--deck-dur-base) * 0.7)",
        "--step-fade": "var(--deck-dur-quick)",
        "--step-spread": "calc(var(--deck-dur-base) * 0.3)",
        "--step-draw": "var(--deck-return-draw)",
      }
    : undefined;
}

/**
 * Keep content mounted across its entrance and exit. `data-deck-part` says what it is for, to a
 * theme; the MDX compiler fills it in from the class.
 * @throws {Error} When until is at or before at.
 */
export function Step({
  at,
  until,
  enter,
  exit,
  as: Element = "div",
  className,
  "data-deck-part": part,
  children,
}: {
  at: number;
  until?: number;
  enter?: StepPreset;
  exit?: StepPreset;
  as?: StepElement;
  className?: string;
  "data-deck-part"?: string;
  children?: ReactNode;
}) {
  const state = useStepState(at, until);
  const timing = useReturnTiming(state);
  return (
    <Element
      {...stepAttributes(state, enter, exit)}
      data-deck-part={part}
      className={className}
      style={{ ...timing, display: Element === "span" ? "inline-block" : undefined }}
    >
      {children}
    </Element>
  );
}

/** Assign successive clicks to children or list items. */
export function Steps({
  from,
  enter,
  as: Element = "div",
  className,
  "data-deck-part": part,
  children,
}: {
  from: number;
  enter?: StepPreset;
  as?: "div" | "ul" | "ol";
  className?: string;
  "data-deck-part"?: string;
  children?: ReactNode;
}) {
  const { clicks } = useSlide();
  const contents = Children.toArray(children).filter(
    (child) => typeof child !== "string" || child.trim() !== "",
  );
  const list = contents[0];
  if (
    contents.length === 1 &&
    isValidElement<HTMLAttributes<HTMLElement>>(list) &&
    (list.type === "ul" || list.type === "ol")
  ) {
    let index = 0;
    return cloneElement(
      list,
      {
        className: [list.props.className, className].filter(Boolean).join(" ") || undefined,
        // Without one of its own, the list keeps the name the MDX compiler gave it.
        ...(part && { "data-deck-part": part }),
      },
      Children.map(list.props.children, (child) =>
        isValidElement<HTMLAttributes<HTMLLIElement>>(child) && child.type === "li"
          ? cloneElement(child, stepAttributes(stepState(clicks, from + index++), enter))
          : child,
      ),
    );
  }
  return (
    <Element className={className} data-deck-part={part}>
      {Children.map(contents, (child, index) => (
        <Step at={from + index} enter={enter} as={Element === "div" ? "div" : "li"}>
          {child}
        </Step>
      ))}
    </Element>
  );
}

interface PieceStyle extends CSSProperties {
  "--step-index": number;
  "--step-last": number;
}
function pieceStyle(index: number, count: number): PieceStyle {
  return { "--step-index": index, "--step-last": Math.max(0, count - 1) };
}

// Only the pieces move; the container still owns the group's accessibility and visibility.
const groupStyle: CSSProperties = {
  opacity: 1,
  transform: "none",
  filter: "none",
  clipPath: "none",
};

/**
 * Overlap children on one click.
 * @throws {Error} When until is at or before at.
 */
export function Stagger({
  at,
  until,
  enter,
  exit,
  as: Element = "div",
  className,
  "data-deck-part": part,
  children,
}: {
  at: number;
  until?: number;
  enter?: StepPreset;
  exit?: StepPreset;
  as?: "div" | "ul" | "ol";
  className?: string;
  "data-deck-part"?: string;
  children?: ReactNode;
}) {
  const attrs = stepAttributes(useStepState(at, until), enter, exit);
  const timing = useReturnTiming(attrs["data-step-state"]);
  const count = Children.count(children);
  const Item = Element === "div" ? "div" : "li";
  return (
    <Element
      {...attrs}
      data-deck-part={part}
      style={{ ...groupStyle, ...timing }}
      className={className}
    >
      {Children.map(children, (child, index) => (
        <Item {...attrs} style={{ ...pieceStyle(index, count), ...timing }}>
          {child}
        </Item>
      ))}
    </Element>
  );
}

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** Reveal words or grapheme clusters. @throws {Error} For non-string children. */
export function TextReveal({
  at,
  by = "word",
  enter,
  children,
}: {
  at: number;
  by?: "word" | "char";
  enter?: StepPreset;
  children: string;
}) {
  const attrs = stepAttributes(useStepState(at), enter);
  if (typeof children !== "string")
    throw new Error(
      `TextReveal takes plain text; received ${children === null ? "null" : Array.isArray(children) ? "array" : typeof children}. Pass a string as its child.`,
    );
  const pieces =
    by === "char"
      ? Array.from(graphemes.segment(children), ({ segment }) => segment)
      : children.split(/(\s+)/);
  const count = pieces.filter((piece) => piece && (by === "char" || !/^\s+$/.test(piece))).length;
  let index = 0;
  return (
    <span {...attrs} style={{ ...groupStyle, whiteSpace: "pre-wrap" }}>
      <span className="rd-visually-hidden">{children}</span>
      <span aria-hidden="true">
        {Children.map(pieces, (piece) => {
          if (by === "word" && /^\s+$/.test(piece)) return piece;
          if (!piece) return null;
          return (
            <span
              {...attrs}
              aria-hidden="true"
              style={{
                ...pieceStyle(index++, count),
                display: /[\r\n]/.test(piece) ? "contents" : "inline-block",
                whiteSpace: "pre",
              }}
            >
              {piece}
            </span>
          );
        })}
      </span>
    </span>
  );
}

/**
 * Sweep a marker behind text.
 * @throws {Error} When until is at or before at.
 */
export function Highlight({
  at,
  until,
  children,
}: {
  at: number;
  until?: number;
  children?: ReactNode;
}) {
  const state = useStepState(at, until);
  return (
    <mark
      style={useReturnTiming(state)}
      data-step-state={state}
      data-step-enter="fade"
      data-step-exit="fade"
    >
      {children}
    </mark>
  );
}

/**
 * Trace direct SVG shapes.
 * @throws {Error} When until is at or before at.
 */
export function Draw({
  at,
  until,
  children,
}: {
  at: number;
  until?: number;
  children?: ReactNode;
}) {
  const shapes = new Set(["path", "line", "polyline", "polygon", "circle", "ellipse", "rect"]);
  const state = useStepState(at, until);
  return (
    <g style={useReturnTiming(state)} {...stepAttributes(state)} className="rd-draw">
      {Children.map(children, (child) =>
        isValidElement<{ pathLength?: number }>(child) &&
        typeof child.type === "string" &&
        shapes.has(child.type)
          ? cloneElement(child, { pathLength: 1 })
          : child,
      )}
    </g>
  );
}
