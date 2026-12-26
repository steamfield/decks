/** All five checks as five openings, for the end of the talk and the photographs. */
import { CHECKS, HANDOUT_URL } from "../data/checks";
import { Light, Opening, Say } from "./parts";
import { Room } from "./Room";

const TOP = 122;
const PITCH = 152;
const HEIGHT = 128;

export function FiveChecks() {
  return (
    <Room wall={5}>
      <Light
        from="check"
        credit="ink"
        floor={900}
        sun={[0.2, 0.7]}
        haze={0.3}
        glow={0.16}
        thick={48}
      />
      <Say as="h1" x={104} y={38} size={52}>
        Five checks for a tool that agents use.
      </Say>
      {HANDOUT_URL && (
        <Say x={1816} y={38} size={52} align="right">
          {HANDOUT_URL}
        </Say>
      )}
      {CHECKS.map(({ name, inShort }, k) => {
        const y = TOP + k * PITCH;
        return [
          <Opening key={`${name}-opening`} id={`check-${k}`} x={56} y={y} w={1808} h={HEIGHT} />,
          <Say key={name} as="h2" x={100} y={y + 24} size={78} tone="ink">
            {name}
          </Say>,
          <Say key={`${name}-how`} x={1040} y={y + 21} size={33} face="text" tone="ink">
            {inShort[0]}
            <br /> {inShort[1]}
          </Say>,
        ];
      })}
    </Room>
  );
}
