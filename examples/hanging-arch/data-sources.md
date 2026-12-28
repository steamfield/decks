# What holds an arch up?: data provenance

Retrieved 27 December 2026.

## Slide 1 (01-cover): What holds an arch up?

| Claim | Value | Status | Source |
| --- | --- | --- | --- |
| Stones in the arch | 21 | Set by the model | `STONES` in `scene/shape.ts` |

## Slide 2 (02-half-circle): A thin half circle folds when the frame goes

| Claim | Value | Status | Source |
| --- | --- | --- | --- |
| Thickness of these stones over the radius | 8% | Set by the model | `THICKNESS` in `scene/shape.ts` |
| Least thickness of a half-circle arch over its middle radius | 0.1074, shown as "about 11%" | Verified | Rizzi, Rusconi, Cocchetti |
| In the simulation, folds at 11%, stands at 11.5% (notes) | 0.11 and 0.115 | Verified, own run | `scripts/check-physics.ts`, below |
| A builder's frame carries an arch until it is complete | - | General knowledge | The wooden frame is called centring |

Source: E. Rizzi, F. Rusconi, G. Cocchetti, "Analytical and numerical DDA analysis on the collapse mode of
circular masonry arches", Engineering Structures 60 (2014) 241-257, doi:10.1016/j.engstruct.2013.12.023.
Accepted manuscript: https://aisberg.unibg.it/retrieve/handle/10446/30274/903737/ERizziESPaperDDA14-Accepted.pdf

Excerpt: "complete semi-circular arch (alpha = 90°) ... according to classical Heyman's solution, eta = 0.105965
(thus truly sub-critical, since eta CCR = 0.107426 and eta M = 0.107478)".

Definition: thickness over the radius of the arch's middle line, own weight only, no sliding. The three
published solutions give 10.6% to 10.7%. The same paper's block simulations needed 11.1% to 11.2% with 18 to 24
blocks, which is where ours, with 21, lands too.

Own run (`bun examples/hanging-arch/scripts/check-physics.ts`), 240 steps a second, friction 0.7: at 8, 10, 10.5 and 11% the half circle falls. At 11.5, 12 and 13% the
crown settles 2 cm and stops. The chain's curve stands at 8% and at every thickness tried down to 2%.

## Slide 3 (03-hanging): Hung on a cord, the stones find a curve

No figures. A cord carries no push and no bending, so the pull at each joint runs along the row. Turning the
shape over reverses every force and keeps its size. In the model the stones are joined at the middle of each
face, so the turned-over row has its push through the middle of each joint. That is exact for this row of
stones. It isn't exact for every arch, because the joints' direction matters too (H. Alexakis, N. Makris,
Mathematics and Mechanics of Solids, 2023, doi:10.1177/10812865231183355).

## Slide 4 (04-stands): The same stones in the cord's curve

| Claim | Value | Status | Source |
| --- | --- | --- | --- |
| Still 8% as thick as the radius | 8% | Set by the model | `scene/shape.ts` |
| The block weighs about a quarter of the arch (notes) | 497 kg of 2,150 kg, 23% | Derived | 0.6 m cube; 21 stones of 0.36 x 0.2 x 0.62 m; 2,300 kg/m³ for both |
| The far side lifts first (notes) | Crown rises 13 cm before it falls | Verified, own run | `scripts/check-physics.ts` |

## Slide 5 (05-close): An arch is a hanging chain, turned over

| Claim | Value | Status | Source |
| --- | --- | --- | --- |
| Hooke's sentence | Usual English translation of "ut pendet continuum flexile, sic stabit contiguum rigidum inversum" | Verified | https://en.wikipedia.org/wiki/Catenary |
| Printed 1705, after his death | 1705 | Verified | Same. "In 1705 his executor provided it" |
| Published as an anagram in 1675 (notes) | 1675 | Verified; some editions are dated 1676 | Same |
| Died 1703 (notes: "two years after he died") | 3 March 1703 | Verified | https://mathshistory.st-andrews.ac.uk/Biographies/Hooke/ |

## Banned on-slide content (checked)

| Claim | Why it is wrong |
| --- | --- |
| "Lose the top stone and the arch falls" | It was on slide 4. In the simulation the two halves lean in and hold, so the click became a weight on one side. |

## Assets

| Asset | Made by | Licence |
| --- | --- | --- |
| `stills/*.webp` | Drawn from the scene by `scripts/stills.mjs` | Our own |
| Stone, wood and plaster textures | Made in code when the scene opens, `scene/look.ts` | Our own |
| Gloock (Duarte Pinto) and Bricolage Grotesque (Mathieu Triay) | npm, `@fontsource/gloock`, `@fontsource-variable/bricolage-grotesque` | SIL Open Font License 1.1, which allows redistribution |
| three.js | npm | MIT |
| Rapier | npm | Apache 2.0 |
