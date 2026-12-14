import { describe, expect, it } from "vitest";
import { flowchartSteps } from "./flowchart-steps";

const read = (...blocks: string[]) => {
  const { nodes, edges, subgraphs } = flowchartSteps(blocks);
  return {
    nodes: Object.fromEntries(nodes),
    edges: Object.fromEntries(edges),
    subgraphs: Object.fromEntries(subgraphs),
  };
};

describe("flowchartSteps", () => {
  it("puts a node in the first block that declares it or uses it at either end of an edge", () => {
    expect(read("flowchart LR\n  A[Start] --> B", "  B --> C(Done)", "  C --> A").nodes).toEqual({
      A: 0,
      B: 0,
      C: 1,
    });
  });

  it("puts an edge in its line's block even when both ends showed earlier", () => {
    expect(read("flowchart LR\n  A --> B\n  C", "  A -.-> C").edges).toEqual({
      L_A_B_0: 0,
      L_A_C_0: 1,
    });
  });

  it("reads chains, groups and every link style as edges between ids", () => {
    const { nodes, edges } = read(
      "graph TD\n  A & B --> C ==> D\n  D -.- E ~~~ F\n  F <--> G --o H",
    );
    expect(Object.keys(nodes)).toEqual(["A", "B", "C", "D", "E", "F", "G", "H"]);
    expect(Object.keys(edges)).toEqual([
      "L_A_C_0",
      "L_B_C_0",
      "L_C_D_0",
      "L_D_E_0",
      "L_E_F_0",
      "L_F_G_0",
      "L_G_H_0",
    ]);
  });

  it("ignores link text and node labels that look like links or ids", () => {
    const { nodes, edges } = read(
      'flowchart LR\n  A["x --> y"] -- calls --> B{Is it B?}\n  B -->|no & yes| C>flag]\n  C -. maybe .-> D(("D-->E"))',
    );
    expect(Object.keys(nodes)).toEqual(["A", "B", "C", "D"]);
    expect(Object.keys(edges)).toEqual(["L_A_B_0", "L_B_C_0", "L_C_D_0"]);
  });

  it("numbers repeated links between one pair the way Mermaid does: 0, 2, 3", () => {
    expect(read("flowchart LR\n  A --> B\n  A --> B", "  A --> B").edges).toEqual({
      L_A_B_0: 0,
      L_A_B_2: 0,
      L_A_B_3: 1,
    });
  });

  it("puts a subgraph in the block where it opens, with its nodes where they are named", () => {
    expect(read("flowchart LR\n  A", "  subgraph Group[Title]\n    B\n  end", "  A --> B")).toEqual(
      {
        nodes: { A: 0, B: 1 },
        edges: { L_A_B_0: 2 },
        subgraphs: { Group: 1 },
      },
    );
  });

  it("does not count styling, class and click lines as mentions", () => {
    expect(
      read(
        "flowchart LR\n  A\n  style B fill:#fff\n  classDef hot stroke:red\n  class C hot\n  click D call()",
        "  B --> C",
      ).nodes,
    ).toEqual({ A: 0, B: 1, C: 1 });
  });

  it("strips class shorthand and statement separators from ids", () => {
    expect(read("flowchart LR\n  A:::hot --> B; B --> C").nodes).toEqual({ A: 0, B: 0, C: 0 });
  });

  it("keeps a semicolon inside a node label from splitting the statement", () => {
    const { nodes, edges } = read('flowchart LR\n  A["load; parse"] --> B(one; two)', "  B --> C");
    expect(nodes).toEqual({ A: 0, B: 0, C: 1 });
    expect(edges).toEqual({ L_A_B_0: 0, L_B_C_0: 1 });
  });
});
