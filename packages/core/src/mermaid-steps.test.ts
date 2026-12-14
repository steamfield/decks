import { describe, expect, it } from "vitest";
import { splitMermaidSteps } from "./mermaid-steps";

describe("splitMermaidSteps", () => {
  it("returns one block when the fence has no markers", () => {
    expect(splitMermaidSteps("flowchart LR\n  A --> B")).toEqual({
      kind: "flowchart",
      steps: ["flowchart LR\n  A --> B"],
    });
  });

  it("splits at each marker line and drops the markers", () => {
    expect(
      splitMermaidSteps("flowchart LR\n  A --> B\n%% step\n  B --> C\n  %%  step  \n  C --> D"),
    ).toEqual({
      kind: "flowchart",
      steps: ["flowchart LR\n  A --> B", "  B --> C", "  C --> D"],
    });
  });

  it("reads graph as a flowchart and sequenceDiagram as a sequence", () => {
    expect(splitMermaidSteps("graph TD\nA-->B\n%% step\nB-->C").kind).toBe("flowchart");
    expect(splitMermaidSteps("sequenceDiagram\nA->>B: hi\n%% step\nB->>A: ok").kind).toBe(
      "sequence",
    );
  });

  it("finds the type after blank lines, comments, directives and frontmatter", () => {
    const source =
      "---\ntitle: Flow\n---\n\n%%{init: {}}%%\n%% a comment\nsequenceDiagram\nA->>B: hi";
    expect(splitMermaidSteps(source)).toEqual({ kind: "sequence", steps: [source] });
  });

  it("names other diagram types by their first word and renders them unstepped", () => {
    expect(splitMermaidSteps("classDiagram\n  Animal <|-- Duck")).toEqual({
      kind: "classDiagram",
      steps: ["classDiagram\n  Animal <|-- Duck"],
    });
  });

  it("accepts CRLF line endings", () => {
    expect(splitMermaidSteps("flowchart LR\r\nA-->B\r\n%% step\r\nB-->C").steps).toEqual([
      "flowchart LR\nA-->B",
      "B-->C",
    ]);
  });

  it("rejects a fence with no diagram type line", () => {
    expect(() => splitMermaidSteps("\n%% only a comment\n")).toThrow(
      "the fence has no diagram type line, such as flowchart LR",
    );
  });

  it("rejects a marker before the diagram type line", () => {
    expect(() => splitMermaidSteps("%% step\nflowchart LR\nA-->B")).toThrow(
      "line 1: %% step comes before the diagram type line",
    );
  });

  it("rejects markers in a diagram type that cannot step", () => {
    expect(() => splitMermaidSteps("classDiagram\nA <|-- B\n%% step\nB <|-- C")).toThrow(
      "line 3: %% step works in flowchart and sequence diagrams, not classDiagram",
    );
  });

  it("rejects a step holding only blank lines and comments", () => {
    expect(() =>
      splitMermaidSteps("flowchart LR\nA-->B\n%% step\n\n%% note\n%% step\nB-->C"),
    ).toThrow("line 3: step 1 is empty");
    expect(() => splitMermaidSteps("flowchart LR\nA-->B\n%% step")).toThrow(
      "line 3: step 1 is empty",
    );
  });
});
