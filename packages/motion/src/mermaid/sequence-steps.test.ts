import { describe, expect, it } from "vitest";
import { sequenceSteps } from "./sequence-steps";

const read = (...blocks: string[]) => {
  const { participants, statements, activations } = sequenceSteps(blocks);
  return { participants: Object.fromEntries(participants), statements, activations };
};

describe("sequenceSteps", () => {
  it("numbers messages and notes in source order, each in its line's block", () => {
    expect(
      read(
        "sequenceDiagram\n  A->>B: one",
        "  B-->>A: two\n  Note over A,B: three",
        "  A-xB: four\n  A-)B: five",
      ).statements,
    ).toEqual([0, 1, 1, 2, 2]);
  });

  it("puts a participant in the first block that declares or mentions it", () => {
    expect(
      read(
        "sequenceDiagram\n  participant A as Alice\n  A->>B: hi",
        "  actor C\n  Note right of D: aside",
        "  C->>A: back",
      ).participants,
    ).toEqual({ A: 0, B: 0, C: 1, D: 1 });
  });

  it("gives a frame the block where it opens, under the index of its end", () => {
    expect(
      read("sequenceDiagram\n  A->>B: x\n  loop Every minute", "    A->>B: ping\n  end").statements,
    ).toEqual([0, 0, 1, 0]);
  });

  it("counts every branch line of a frame and nothing for a box", () => {
    expect(
      read(
        "sequenceDiagram\n  box Team\n    participant A\n  end\n  alt ok\n    A->>B: yes",
        "  else not ok\n    A->>B: no\n  end",
      ).statements,
    ).toEqual([0, 0, 1, 1, 0]);
  });

  it("adds activations after their message and keeps each bar in the block it started", () => {
    expect(
      read("sequenceDiagram\n  A->>+B: start", "  activate A\n  B-->>-A: done", "  deactivate A"),
    ).toEqual({
      participants: { A: 0, B: 0 },
      statements: [0, 0, 1, 1, 1, 2],
      activations: [0, 1],
    });
  });

  it("counts autonumber as a statement and skips comments and blank lines", () => {
    expect(read("sequenceDiagram\n  autonumber\n\n  %% aside\n  A->>B: x").statements).toEqual([
      0, 0,
    ]);
  });
});
