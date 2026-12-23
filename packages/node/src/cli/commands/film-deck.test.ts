/** Batch output from the real film command. */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { PNG } from "pngjs";
import { expect, it, onTestFinished } from "vitest";
import { cli, fixture, skipBrowserTests } from "../../dev/server.test-support";

it.skipIf(skipBrowserTests)(
  "builds once and finishes the deck after an author error",
  { timeout: 90000 },
  async () => {
    const { dir } = await fixture(onTestFinished, {
      "deck.config.ts": `import {appendFileSync} from "node:fs";
 export default {title:"Film",vite:{plugins:[{name:"count",buildStart(){appendFileSync("builds","x")}}]}}`,
      "slides/01-first.mdx": "---\nclicks: 5\n---\n<Reveal />",
      "components/Reveal.tsx": `import {useSlide} from "@react-decks/runtime";
 import {useEffect,useRef} from "react";
 export function Reveal(){
 const {clicks}=useSlide();
 const start=useRef(clicks);
 useEffect(()=>{if(start.current===0 && clicks===1)console.error("broken reveal")},[clicks]);
 return <div style={{position:"absolute",inset:0,background:clicks>=2?"white":"black"}}/>;
 }`,
    });
    const run = cli(dir, ["film", dir, "--all", "--width", "240", "--height", "120"]);
    const [code] = await run.exit;
    const out = join(dir, "film");
    const error = `Cannot film ${dir}: broken reveal`;
    expect({ code, ...run.output() }).toEqual({
      code: 1,
      stdout: "",
      stderr: `decks film: ${join(out, "01-1.png")}: ${error}\n`,
    });
    expect(await readFile(join(dir, "builds"), "utf8")).toBe("x");
    const entries = JSON.parse(await readFile(join(out, "index.json"), "utf8"));
    expect(entries).toEqual(
      ["unverified", "instant", "no motion", "no motion", "no motion"].map((state, i) => ({
        step: { from: { slide: 1, click: i }, to: { slide: 1, click: i + 1 } },
        state,
        span: i ? 0 : null,
        wallMs: expect.any(Number),
        ...(i ? {} : { error }),
      })),
    );
    expect((await readdir(out)).sort()).toEqual([
      ...[2, 3, 4, 5].flatMap((n) => [`01-${n}-settled.png`, `01-${n}.png`]),
      "index.json",
    ]);
    const sheet = PNG.sync.read(await readFile(join(out, "01-2.png")));
    expect([60, 180].map((x) => sheet.data[(30 * sheet.width + x) * 4])).toEqual([0, 255]);
  },
);

it("rejects an existing file as a batch directory", async () => {
  const { dir } = await fixture(onTestFinished, {
    "slides/01-first.mdx": "---\nclicks: 2\n---\n# Test",
  });
  const run = cli(dir, ["film", dir, "1", "--out", "package.json"]);
  const [code] = await run.exit;
  expect({ code, ...run.output() }).toEqual({
    code: 1,
    stdout: "",
    stderr: `decks film: Cannot create output directory "${join(dir, "package.json")}". Pass --out with a writable directory.\n`,
  });
});
