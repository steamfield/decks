# A wheel draws a straight line

Checked on 2026-12-27 against the ideal rolling model in `data/wheel.ts`.
I ran `bun examples/straight-line/scripts/measure.ts` and compared the output
with the derivations in the corresponding slide sections of `data-sources.md`,
the captions, speaker notes, live drawings and PDF pages.

| Slide and claim | Model inputs | Expected | Measured | Status |
| --- | --- | --- | --- | --- |
| All slides, ring to wheel ratio | ring, radius | 2 to 1 | 440 / 220 = 2 | VERIFIED |
| 1, the rim pin draws a straight line | radius, position | Horizontal diameter | Width 880, height 0 | VERIFIED |
| 2, opposite turns at equal rates | ring, radius, spin | Spin −1, zero slip | −1 and 0 | VERIFIED |
| 3, vertical offsets cancel | position | Hub moves vertically while pin stays level | Maximum hub y 220, pin span 0 | VERIFIED |
| 4, moving outward flattens the ellipse | inset, radius | Width 660 then 880, height 220 then 0 | 660 × 220 then 880 × 0 | VERIFIED |
| 5, each rim point follows a diameter | pins, position | Zero perpendicular distance | Below 0.000000000001 for all eight pins | VERIFIED |

Six claims verified. No mismatches, missing sources, failed queries, stale
figures or personal claims. The general result on slide 5 follows from the
angle addition identity in the source notes. Sampling checks the drawn examples.
