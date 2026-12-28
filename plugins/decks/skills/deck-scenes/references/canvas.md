# What a live canvas has to handle

Work through this list while you write the component. Each item says what goes wrong without it.

With `useLiveCanvas`, these are done for you: "Where it runs", when to show the still, the canvas's size, "Slow machines", waiting for the scene in `settled()`, and stopping when the slide is left. The rest is yours: making the stills, time, clicks, fewer bodies for a slow simulation, and a settle probe for the moves.

## Where it runs

Draw only on the active slide, in the `slide` context, with live motion. A deck mounts the slides either side of the current one, and the presenter's window, the overview and print each render every slide again. Everywhere else show the still.

```tsx
const { isActive, renderContext } = useSlide();     // @steamfield/decks
const mode = useMotionMode();                       // @steamfield/decks/motion
const live = isActive && renderContext === "slide" && mode === "live";
```

Load a large library inside the effect that needs it (`await import("three")`), so the first slide doesn't wait for it. The effect may be cleaned up before the import arrives, so check for that before touching the canvas.

## The still

Make one picture for each state from the scene itself, so the two match. A WebGL canvas is cleared after each frame, so read it in the same task you drew it in: `draw(); canvas.toBlob(save)`. Keep the still in the page from the start, or it begins to load when the scene fails and leaves a gap. Hide it with `opacity: 0` once the canvas has drawn (`visibility: hidden` takes its alt text away from a screen reader), and show it again when the scene stops: `stress` calls a slide `still` when a picture appears in place of the canvas, and can only say `check` about one that was there all along.

Nine clicks need nine stills, and they change whenever the scene does, so write a script for them. In `decks dev`, put a function on `window` that draws a state at its end into a canvas of its own and returns `toDataURL("image/webp")`. The script opens the page with `?motion=instant`, calls it for every state and writes the files after the last one, because the dev server reloads the page when a still changes. Draw them 2560 × 1440 if the scene reaches past the slide's edges in a wide or tall window.

A 2D scene made of paths needs no script. Write the paths as data, draw them with `Path2D` on the canvas, and put the same ones in an SVG for the still. `examples/straight-line` in the Decks repository does this.

Show the still when any of these happens, and write one `console.warn` with the cause:

- `getContext` returns null, or the library throws while it opens. three.js throws.
- The scene throws while it draws. An error in a frame callback stops the loop and nothing else notices.
- The context is lost. Listen for `webglcontextlost` on the canvas, and take the canvas off the slide: Chrome draws a broken picture on it.
- The scene hasn't drawn a second or so after the slide opened. Decide whether it may still take over when it arrives.
- Even the smallest canvas is too slow. See below.

If the canvas and the still trade places by fading, give both the same position and size, or the picture jumps.

## Time

- Drive everything from the time `requestAnimationFrame` passes in. Step a physics engine by a fixed amount (1/60 s) as often as that time asks for, with a limit of a few steps per frame, or it runs at double speed on a 120 Hz screen and falls behind forever on a slow one.
- Take the number of steps from the simulation and not from the picture. A run that ends when the bodies are at rest also ends whatever else that loop was moving.
- Leave a hair of space between bodies that start in contact. Cut to touch exactly, they overlap by a rounding error and the engine throws them apart.
- Give randomness a seed. Then two films match, the still matches the scene, and Back returns to the same picture.
- A hidden window gets no frames. Don't count that time as slow loading, and don't try to catch up on it when the frames come back.

## Size

Draw at the size the canvas has on screen: its layout size times `useSlideScale()` times `devicePixelRatio`, with a limit (about 2560 × 1440 is plenty for most scenes). The slide scales with the window, so this changes on a resize and in full screen.

Setting `canvas.width` clears the canvas. Set it just before you draw, in the same task, or each change shows an empty frame.

## Slow machines

Measure how long frames take. When most are over about 24 ms, draw fewer pixels. Give up for the still at a much slower limit, somewhere from 45 to 125 ms at the smallest acceptable size: a scene at 20 frames a second is better than a picture of it. Count very long frames too: a laptop drawing on the CPU may take 2 seconds for each. Try again after the window changes size. Fewer pixels don't help a simulation that is slow on the CPU, so give that one fewer bodies.

## Clicks

- Read the click from `useSlide()` and make each click a state the scene can be put into directly. Someone may open the deck there, reload there, or arrive from the next slide.
- A scene that several slides share goes on from where it was when the slide changes. Film the change of slide (`decks film --all`), because `stress` doesn't notice a jump there.
- Pressing forward plays the change. Anything else (Back, a jump, a reload) may cut to the end state, or start the state again.
- A press during a change continues from what is on screen.
- Pressing to a click and opening the deck there are two paths through your code, and they have to end in the same picture. `stress` compares them.
- Put the scene's words in HTML over the canvas. The still, the overview, print and screen readers then have them too. Give the canvas `aria-hidden` and describe the picture once in text.

## `settled()`

`film`, `shot`, `export` and `inspect` wait for the deck to settle. Register a probe with `registerSettleProbe` that is busy until the scene has drawn or failed, and during a change that follows a click. Being ready as soon as the still is up isn't enough: `film` then presses the key while the scene is still loading, and its two passes differ. Don't leave it busy while the scene idles, because then the slide never settles.

## Leaving and coming back

Stop the loop when the slide isn't active. Free what you made on cleanup: geometries, textures, the renderer, and the context (`renderer.forceContextLoss()` in three.js). A browser allows about sixteen contexts on a page and takes the oldest away without asking. When several slides share a scene, keep one canvas for all of them instead of opening one on each.
