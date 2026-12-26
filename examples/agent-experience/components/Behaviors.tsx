/** The talk's three sentences on one wall. Light comes through the ones being talked about. */
import { useSlide } from "@steamfield/decks";
import { BEHAVIORS } from "../data/behaviors";
import type { LightName } from "../scene/light";
import { Light, Say } from "./parts";
import { Room } from "./Room";

const TOP = 116;
const PITCH = 216;

/**
 * One slide of the three sentences.
 *
 * @param lit - The sentences that are lit at each click, by index.
 * @throws {Error} at a click `lit` has no entry for.
 */
export function Behaviors({
  wall,
  hour,
  lit,
}: {
  wall: number;
  hour: LightName;
  lit: readonly (readonly number[])[];
}) {
  const { clicks } = useSlide();
  const now = lit[clicks];
  if (!now) throw new Error(`No sentence is chosen for click ${clicks}.`);
  return (
    <Room wall={wall}>
      <Light
        from={hour}
        floor={810}
        eye={[960, 400]}
        sun={[0.26, 0.56]}
        haze={0.55}
        glow={0.55}
        thick={24}
        ambient={0.045}
      />
      {BEHAVIORS.map((sentence, k) => (
        <Say
          key={sentence}
          as={now.at(-1) === k ? "h1" : "p"}
          x={98}
          y={TOP + k * PITCH}
          size={107}
          face="poster"
          tone="quiet"
          cut={now.includes(k) ? "through" : undefined}
        >
          {sentence}
        </Say>
      ))}
    </Room>
  );
}
