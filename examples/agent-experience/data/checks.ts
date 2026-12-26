/**
 * The five checks, as the talk's script and handout word them (data-sources.md, "The five
 * checks"). `how` is the line on the check's own slide and `inShort` the two on the last slide.
 */
export const CHECKS = [
  {
    name: "Run it with no flags",
    how: "Send your tool’s output to a file and read it. An agent gets that same text.",
    inShort: ["Send the output to a file and read it.", "An agent gets that same text."],
  },
  {
    name: "Try it without the docs",
    how: "Give a model a task and your tool’s name, five times. Support repeats that make sense.",
    inShort: [
      "Give a model a task and your tool’s name, five",
      "times. Support repeated guesses that make sense.",
    ],
  },
  {
    name: "Test the output alone",
    how: "Paste one success and one failure into a fresh chat, and ask what happened.",
    inShort: [
      "Paste a success and a failure into a fresh",
      "chat. Ask what happened, then cut the rest.",
    ],
  },
  {
    name: "Ask what one row means",
    how: "Show a fresh agent one response from your API. Ask if its rows can be added up.",
    inShort: ["Show a fresh agent one response from your", "API. Ask if its rows can be added up."],
  },
  {
    name: "Group your logs by client",
    how: "Look for one that never succeeds, and ask agents what they had to work around.",
    inShort: [
      "Find one that never succeeds. Ask agents what",
      "they worked around. Rerun known questions.",
    ],
  },
] as const;

/** Where the full version lives. The last slide leaves the line out until this is set. */
export const HANDOUT_URL: string | undefined = undefined;
