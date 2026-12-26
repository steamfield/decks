// The hast nodes the docs' own Markdown plugins build: elements, text, and telling them apart.

export type HastElement = {
  type: "element";
  tagName: string;
  properties: Record<string, unknown>;
  children: HastNode[];
};
export type HastNode = HastElement | { type: "text"; value: string };

/** An element with hast property names (`className`, `dataDeckDemo`). */
export const el = (
  tagName: string,
  properties: Record<string, unknown>,
  children: HastNode[] = [],
): HastElement => ({ type: "element", tagName, properties, children });

/** A text node. */
export const text = (value: string): HastNode => ({ type: "text", value });

/** Whether an unknown node is an element. */
export const isElement = (node: unknown): node is HastElement =>
  typeof node === "object" && node !== null && (node as HastElement).type === "element";
