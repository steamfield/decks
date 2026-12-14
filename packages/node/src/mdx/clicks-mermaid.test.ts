import { expect, it } from "vitest";
import { readSlide } from "./slides";

const file = "slides/01-diagram.mdx";
const motion = 'import { Step } from "@steamfield/decks/motion"';

const flowchart = (steps: number, info = "") =>
  `\`\`\`mermaid${info}\nflowchart LR\n  A-->B${Array.from({ length: steps }, (_, index) => `\n%% step\n  B-->C${index}`).join("")}\n\`\`\``;

const clicks = (source: string) => readSlide(source, file).clicks;

it.each([
  [0, "", 0],
  [2, "", 2],
  [2, " at=3", 4],
])("a fence with %i markers%s adds %i clicks", (steps, info, expected) => {
  expect(clicks(flowchart(steps, info))).toBe(expected);
});

it("counts a one-block fence with at set as no clicks", () => {
  expect(clicks(flowchart(0, " at=5"))).toBe(0);
});

it("takes the larger of a fence and another step component", () => {
  expect(clicks(`${motion}\n\n<Step at={5}>Later</Step>\n\n${flowchart(2)}`)).toBe(5);
  expect(clicks(`${motion}\n\n<Step at={1}>Early</Step>\n\n${flowchart(3)}`)).toBe(3);
});

it("counts a sequence diagram's markers too", () => {
  const source = "```mermaid\nsequenceDiagram\n  A->>B: hi\n%% step\n  B->>A: back\n```";
  expect(clicks(source)).toBe(1);
});

it("does not read the fence's info string as code-block options", () => {
  // `{2|3}` would be a step range for a code block; for a diagram it is an invalid option.
  expect(() => clicks("```mermaid {2|3}\nflowchart LR\n  A-->B\n```")).toThrow(
    "invalid mermaid fence option {2|3}",
  );
});
