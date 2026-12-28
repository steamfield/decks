# A wheel draws a straight line

The source for all five slides is an ideal wheel rolling without slip inside a fixed ring.
Run `bun examples/straight-line/scripts/measure.ts` from the repository root.
Results below were collected on 2026-12-27. The model in `data/wheel.ts` uses drawing
units and clockwise angles, with positive y downward. The script samples one orbit
at 3,600 equally spaced angles starting at zero, excluding the duplicate endpoint.
The plotted tracks are the exact loci for the current pin setting, including during
the adjustment. They are not a record of ink already on the paper.

## Slide 1 (01-cover)

We chose ring radius R = 440 and wheel radius r = 220. The footer normalizes
both by r, giving 2 to 1. For a spoke initially pointing right, a rim pin has
horizontal span 880 and vertical span 0. At either end its horizontal speed
vanishes and changes sign, since its position is 440 cos(t) for orbit angle t.

## Slide 2 (02-orbit)

The hub travels on a circle of radius R − r = 220. The instantaneous contact
point must be stationary. Per radian of orbital motion, the hub travels R − r
units and spin contributes r times the spin rate in the same tangent direction.
Their sum must be zero, giving spin = −(R − r)/r. The script returned spin −1
and contact speed 0. The spokes turn counterclockwise for a clockwise orbit.

## Slide 3 (03-height)

The hub coordinates are (r cos(t), r sin(t)). The spoke contributes
(r cos(t), −r sin(t)). Measured maximum hub y was 220, with zero pin height
over the whole orbit. The ticked segments mark the equal vertical distances.

## Slide 4 (04-ellipse)

For a pin at distance d, adding hub and spoke gives
((r + d) cos(t), (r − d) sin(t)). This is an ellipse for 0 < d < r.

| Click | Constant | d | Measured width | Measured height |
| --- | --- | --- | --- | --- |
| 0 | inset = radius / 2 | 110 | 660 | 220 |
| 1 | radius | 220 | 880 | 0 |

## Slide 5 (05-diameters)

For any rim pin at angular offset b, the same sum is
2r cos(t − b/2) times the fixed unit vector (cos(b/2), sin(b/2)).
It travels along a diameter at angle b/2. For the displayed eight pins
(`pins`, offsets evenly spaced around the rim), maximum perpendicular errors in
drawing units were 0, 8.53e-14, 8.53e-14, 7.11e-14, 6.31e-14, 8.53e-14,
1.14e-13 and 1.14e-13, rounded to three significant digits.

## Stills

`scripts/still.ts` draws each slide and pin setting as an inline SVG on render.
It takes the same paths as the canvas at the opening angle. To save a standalone
copy of slide 4 at click 0, run this from the repository root.

```sh
bun -e 'import {still} from "./examples/straight-line/scripts/still"; import {inset} from "./examples/straight-line/data/wheel"; console.log(still(4,inset))' > .tmp/ellipse.svg
```
