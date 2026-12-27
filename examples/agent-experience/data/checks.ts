/**
 * The five checks, as the talk's script and handout word them (data-sources.md, "The five
 * checks"). `how` is the line on the check's own slide and `inShort` the one on the last slide.
 */
export const CHECKS = [
  {
    name: "Run it with no flags",
    how: "Pipe the output to a file and read it, because that’s the text an agent gets.",
    inShort: "Pipe the output to a file and read it, because that’s the text an agent gets.",
  },
  {
    name: "Try it without the docs",
    how: "Give a model a task and the tool’s name. If a sensible guess keeps coming up, support it.",
    inShort:
      "Give a model a task and the tool’s name, five times. If a sensible guess keeps coming up, support it.",
  },
  {
    name: "Test the output alone",
    how: "Paste a failure into a new chat and ask what broke. It should be able to tell you.",
    inShort: "Paste a failure into a new chat and ask what broke. Do the same with a success.",
  },
  {
    name: "Ask what one row means",
    how: "Give an agent one API response. Ask for the units, and whether it’s safe to sum the rows.",
    inShort:
      "Give an agent one API response. Ask for the units, and whether it’s safe to sum the rows.",
  },
  {
    name: "Group your logs by client",
    how: "Look for a client that keeps calling and has never gotten a result.",
    inShort: "Look for a client that keeps calling and has never gotten a result.",
  },
] as const;

/** Where the talk's article is. The last slide has it in words and as a QR code. */
export const HANDOUT = { url: "https://steamfield.io", name: "steamfield.io" } as const;
