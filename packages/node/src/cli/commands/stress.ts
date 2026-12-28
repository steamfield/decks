import { defineCommand } from "citty";

export const stress = defineCommand({
  meta: {
    name: "decks stress",
    description: "Run a slide's scene as it would be on other machines",
  },
  args: {
    deck: { type: "positional", required: true, description: "Deck alias or directory" },
    slide: { type: "positional", required: true, description: "Slide number" },
    click: { type: "positional", required: false, description: "Click step (default 0)" },
    out: { type: "string", default: "stress.png", description: "Sheet path" },
  },
  run() {
    throw new Error("not implemented");
  },
});
