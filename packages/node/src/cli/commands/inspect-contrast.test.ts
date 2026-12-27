import { expect, it, onTestFinished } from "vitest";
import { fixture, skipBrowserTests } from "../../dev/server.test-support";
import { runDecks } from "../cli-run.test-support";

// The letters are large and bold so their middles are solid colour in any system font.
const big = 'fontSize: 60, fontWeight: 700, fontFamily: "sans-serif", background: "#fff"';

it.skipIf(skipBrowserTests)(
  "notes text that is hard to read against what is behind it, once per deck, and passes",
  async () => {
    const { dir } = await fixture(onTestFinished, {
      "slides/01-first.mdx": [
        `<p className="faint" style={{${big}, color: "#999"}}>Faint words</p>`,
        `<p className="faint" style={{${big}, color: "#bbb"}}>Fainter words</p>`,
        `<p className="clear" style={{${big}, color: "#666"}}>Clear words</p>`,
        // A deck's own important colour must not hide the letters from the check.
        '<p className="stubborn">Stubborn words</p>',
        `<p style={{${big}, color: "#eee"}}><span className="shadowed">Shadowed words</span></p>`,
        '<p className="gradient">Gradient words</p>',
        '<p style={{color: "transparent"}}>Drawn by a picture</p>',
        '<p style={{color: "oklch(0.5 0.1 20 / 0)"}}>Drawn by another</p>',
        // 12 units drawn five times as large: 60 px, so 3:1 is enough.
        '<svg className="chart" width="1000" height="100" viewBox="0 0 200 20" style={{background: "#fff"}}><text y="14" fill="#888" style={{font: "700 12px sans-serif"}}>Large label</text></svg>',
      ].join("\n\n"),
      "slides/02-second.mdx": `<p className="faint" style={{${big}, color: "#bbb"}}>Fainter words</p>

<Step at={1}><p className="faint" style={{${big}, color: "#ccc"}}>Late words</p></Step>`,
      "styles/index.css": [
        "p { margin: 0; }",
        ".stubborn { font: 700 60px sans-serif; background: #fff; -webkit-text-fill-color: #aaa !important; }",
        ".shadowed { filter: drop-shadow(0 0 2px #000) drop-shadow(0 0 4px #000) drop-shadow(0 0 8px #000); }",
        ".gradient { font: 700 60px sans-serif; color: transparent; background: linear-gradient(#ccc, #ccc) text, #fff; }",
      ].join("\n"),
      "layers/credit.tsx":
        'export default function Credit() { return <p className="credit" style={{position: "absolute", bottom: 0, font: "700 60px sans-serif", background: "#fff", color: "#999"}}>Made here</p>; }',
    });
    const note = (contrast: string, text: string, state = "slide 1 click 0 (01-first.mdx)") =>
      `note: ${state}: contrast ${contrast}:1, needs 3:1: ${text}`;
    expect(await runDecks(dir, ["inspect", ".", "--every-click"])).toEqual({
      code: 0,
      stdout: [
        note("1.9", 'p.faint "Fainter words" and 1 more'),
        note("2.3", 'p.stubborn "Stubborn words"'),
        note("1.6", 'p.gradient "Gradient words"'),
        note("2.8", 'p.credit "Made here"'),
        note("1.6", 'p.faint "Late words"', "slide 2 click 1 (02-second.mdx)"),
        "note: contrast not measured for 2 texts",
        "no layout findings in 2 slides\n",
      ].join("\n"),
      stderr: "",
    });
  },
);
