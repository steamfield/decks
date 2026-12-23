/** Content whose own paint would be lost if a transition split it. */
import { Morph, Step } from "@steamfield/decks/motion";
import { useState } from "react";
export function Surface() {
  const [pressed, setPressed] = useState(false);
  return (
    <>
      <Step at={0} as="p">
        Revealed
      </Step>
      <Step at={1}>Hidden step</Step>
      <span style={{ clipPath: "inset(50%)" }}>Screen reader</span>
      <button type="button" onClick={() => setPressed(true)}>
        {pressed ? "Saved" : "Save"}
      </button>
      <div>
        Own text{" "}
        <Morph name="text" as="span">
          Label
        </Morph>
      </div>
      <div style={{ borderLeft: "2px solid" }}>
        <Morph name="border">Border</Morph>
      </div>
      <div style={{ background: "teal" }}>
        <Morph name="paint">Paint</Morph>
      </div>
      <div style={{ boxShadow: "1px 1px currentColor" }}>
        <Morph name="shadow">Shadow</Morph>
      </div>
      <Morph name="outer">
        <Morph name="inner">Nested</Morph>
      </Morph>
      <div
        style={{
          position: "absolute",
          left: 400,
          top: 500,
          width: 120,
          height: 80,
          zIndex: -20,
          background: "lime",
        }}
      >
        Low
      </div>
      <div
        className="od-slide is-story"
        style={{ position: "absolute", left: 900, top: 0, width: 300, height: 200 }}
      >
        <span className="od-codeink is-link">Code</span>
        <span className="od-graph3d-host">Graph</span>
      </div>
    </>
  );
}
