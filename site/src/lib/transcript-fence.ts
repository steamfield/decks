// The package guide's `transcript="<deck>/<turn>"` fences (src/data/guide-transcripts.ts),
// rendered as the landing's chat: the prompt in a bubble, one quiet line per tool call with its
// output, and the agent's reply with its lead word set heavier. Static HTML; the docs ship no
// islands.
import { defineHastPlugin, type HastPluginEntry } from "satteri";
import type { ShikiTransformer } from "shiki";
import { toolLabels } from "../data/agent-session";
import {
  parseTranscript,
  parseTranscriptBody,
  type TranscriptLine,
} from "../data/guide-transcripts";

type HastElement = {
  type: "element";
  tagName: string;
  properties: Record<string, unknown>;
  children: HastNode[];
};
type HastNode = HastElement | { type: "text"; value: string };
const el = (
  tagName: string,
  properties: Record<string, unknown>,
  children: HastNode[] = [],
): HastElement => ({ type: "element", tagName, properties, children });
const text = (value: string): HastNode => ({ type: "text", value });
const isElement = (node: unknown): node is HastElement =>
  typeof node === "object" && node !== null && (node as HastElement).type === "element";

const textOf = (node: HastNode): string =>
  node.type === "text" ? node.value : node.children.map(textOf).join("");

/** Drawn but never read or copied: the call's status pip. */
const pip = el("span", { dataPip: "", ariaHidden: "true" }, [text("✓")]);

/** A lone pass mark says what the call's pip already does, as on the landing. */
const passOnly = (line: TranscriptLine) => line.kind === "output" && line.text.trim() === "✓";

function lineElement(line: TranscriptLine): HastElement {
  switch (line.kind) {
    case "prompt":
      return el("p", { dataLine: "prompt" }, [text(line.text)]);
    case "call":
      return el("p", { dataLine: "call" }, [
        pip,
        el("span", { dataTool: "" }, [text(toolLabels[line.name]?.label ?? line.name)]),
        ...(line.args ? [text(" "), el("span", { dataArgs: "" }, [text(line.args)])] : []),
      ]);
    case "output":
      return el("p", { dataLine: "output" }, [text(line.text)]);
    case "reply":
      return el("p", { dataLine: "reply" }, [
        el("strong", {}, [text(line.lead)]),
        text(line.text ? ` ${line.text}` : ""),
      ]);
  }
}

/** Marks a fence whose info string carries `transcript="deck/turn"`. */
export const transcriptMeta: ShikiTransformer = {
  name: "deck-transcript-meta",
  pre(node) {
    const ref = parseTranscript(this.options.meta?.__raw);
    if (ref) node.properties["data-transcript"] = `${ref.deck}/${ref.turn}`;
  },
};

/** Replaces a marked, framed fence with the chat figure; the code frame goes with it. */
export const transcriptFences: HastPluginEntry = () =>
  defineHastPlugin({
    name: "transcript-fences",
    element: {
      filter: ["figure"],
      visit(node, context) {
        const pre = (node.children as unknown[]).find(
          (child): child is HastElement => isElement(child) && child.tagName === "pre",
        );
        const marked = pre?.properties["data-transcript"] ?? pre?.properties.dataTranscript;
        if (!pre || typeof marked !== "string") return;
        const lines = parseTranscriptBody(textOf(pre));
        context.replaceNode(
          node as never,
          el("figure", { className: ["transcript-fence", "not-prose"], dataTranscript: marked }, [
            el("figcaption", {}, [
              el("span", { className: ["window-dots"], ariaHidden: "true" }),
              text("Scripted agent session"),
            ]),
            el("div", { dataLines: "" }, lines.filter((line) => !passOnly(line)).map(lineElement)),
          ]) as never,
        );
      },
    },
  });
