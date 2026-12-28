# What to look for in the pictures

Put the frame next to the reference at full size, and cover half of each. Write the differences down as a list first.

- Light. Do shadows leave from the point where things touch the ground, and do they all point the same way? Is the darkest part as dark as in the reference? A scene lit too evenly is the usual difference.
- Contact. Do objects sit on the surface, or float or sink a little? Does a floor or wall cut through something that should hang free?
- Edges. Are they jagged or shimmering in `film --seconds`? Do edges facing the light catch it?
- Scale. Does the texture's grain fit the size of the object? The same grain on a wall and a pebble looks like a toy.
- Colour. Compare the brightest and the most saturated spots. Tone curves change hue: a filmic curve turns bright orange yellow.
- Banding in skies and soft shadows. A little noise in the last step hides it.
- Words. Can every word be read over the brightest and the busiest frame of the film, and not only the first?
- Motion. In a film of the scene doing nothing, does anything repeat, drift out of view, jitter or never come to rest?

## Mistakes that cause it

| What you see | Cause |
| --- | --- |
| The screen is black at some window sizes only | A division by zero or a root of a negative number at one pixel, spread by a blur or bloom. Guard each division and `sqrt`, and clamp before `pow` |
| Lines or specks along the edges of a texture | A texture read inside a branch or a loop. The GPU can't work out how far to blur it there. Take the gradients outside and use `textureGrad` |
| A fade that works on one machine and not on another | `smoothstep(high, low, x)`. With its edges reversed the result is undefined. Write `1.0 - smoothstep(low, high, x)` |
| Stripes or gaps in long shadows | Too few steps along a low sun. Take more, start each pixel at a random offset, and stop at the light |
| Orange turns yellow, blue turns purple | The tone curve works on each channel alone. Apply it to brightness and scale the colour, or choose a curve that keeps hue |
| Colours look washed out or too dark next to the page | Linear and sRGB mixed up. Colour textures are sRGB, everything else is linear, and the last step converts once |
| A dark or light outline where the canvas meets the page | Alpha multiplied twice or not at all. Match `premultipliedAlpha` to what the shader writes |
| Everything is upside down or see-through in a still, and right live | The still was read after the frame had gone, or with a different size |

The same scene filmed twice should give the same frames. If it doesn't, something reads `Math.random`, `Date.now` or `performance.now`, or works in a Web Worker. Find it, because the still and Back depend on it too.
