/** All five checks as five openings, for the end of the talk and the photographs. */
import { encode } from "uqr";
import { CHECKS, HANDOUT } from "../data/checks";
import { Alt, Cells, Light, Opening, Say } from "./parts";
import { Room } from "./Room";

const TOP = 122;
const PITCH = 152;
const HEIGHT = 128;

/** The code's dark modules are left as wall and its light ones, quiet border included, are cut through. */
const CODE = encode(HANDOUT.url, { ecc: "M", border: 4 });
const MODULE = 13;
const LIGHT = CODE.data.flat().flatMap((dark, index) => (dark ? [] : [index]));

export function FiveChecks() {
  return (
    <Room wall={5}>
      <Light
        from="check"
        floor={900}
        eye={[1650, 336]}
        sun={[0.2, 0.7]}
        haze={0.1}
        glow={0.13}
        thick={14}
      />
      <Say as="h1" x={104} y={38} size={52}>
        Five checks for a tool that agents use.
      </Say>
      {CHECKS.map(({ name, inShort }, k) => {
        const y = TOP + k * PITCH;
        return [
          <Opening key={`${name}-opening`} id={`check-${k}`} x={56} y={y} w={1330} h={HEIGHT} />,
          <Say key={name} as="h2" x={96} y={y + 14} size={64} tone="ink">
            {name}
          </Say>,
          <Say key={`${name}-how`} x={98} y={y + 80} size={29} face="text" tone="ink">
            {inShort}
          </Say>,
        ];
      })}
      <Cells
        id="handout"
        x={1435}
        y={TOP}
        w={CODE.size * MODULE}
        h={CODE.size * MODULE}
        columns={CODE.size}
        rows={CODE.size}
        hole={[MODULE, MODULE]}
        lit={LIGHT}
      />
      <Alt>A QR code that opens {HANDOUT.name}.</Alt>
      <Say x={1435} y={580} size={68}>
        {HANDOUT.name}
      </Say>
      <Say x={1438} y={664} size={32} face="text" tone="dim">
        The article is on the blog.
      </Say>
    </Room>
  );
}
