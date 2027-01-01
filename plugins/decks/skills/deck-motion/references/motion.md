# Clicks, tokens and stage lifecycle

Use the installed `docs/motion.md` for signatures and examples. Section names
below refer to that file unless another guide is named.

## MDX counts

Count the stops where the speaker can pause. Arrival is 0, so three poses
need two clicks. Check “How clicks are counted” before setting `clicks:`.
Literal MDX and named re-exports let the compiler count. A wrapper that
renders a step inside React hides it from the compiler. For that, imported
stop arrays or a custom timeline, set the last click in frontmatter.
That replaces inference for the entire slide, including any code fences.

## Primitive details

See “Step components” for props and hidden poses. Hidden steps hold space.
For a replacement, stack both lines in one grid cell, give the outgoing
line `exit="mask"` and the incoming line `enter="mask"`. Match the first
line's `until` to the second's `at`. Check the longest line at rest.

`Step` and `Stagger` let you choose an exit separately. Both poses default
to fade. Give either pose your own name and style its hidden state in CSS
when you need another direction. Use `Steps` only for separate clicks.

`CountUp` counts back to `from` in 0.3 s when you step back across its
start in live motion. Classic snaps back. A jump or instant view shows
the value for that click. For a synchronized mark, drive both yourself.

## Mark

Circle a short phrase with `Mark`. A wrapped phrase gets one box around
all its lines, so check where it breaks. Use `Highlight` for a background
sweep. Both leave the words readable before the click.

## Magic move

See `docs/code-blocks.md` for the nested fences. Budget a click for each
additional emphasis range inside a version. Check the morph by stepping
forward one click. Back and a direct link show the destination code at once.

## Camera

Size the viewport first. Prefer a scoped `target` selector when a landmark
moves as the diagram resizes. The first match wins. For a fixed shot use
CSS pixels in the picture, converting SVG viewBox units first. Start with
the whole map so a long pan has context.

## Drift

`Drift` keeps a slide moving very slowly, in on one slide and out on the
next, and turns back after a minute. It needs a version after Decks 1.7.0.
Put it around everything on a slide, and use it on every slide of a talk or
on none, since a single moving slide looks like a mistake. Keep the default
size unless the user asks for more. Look at the close pose of each slide for
text near an edge. In a scene with its own camera, call `useDrift` and run
the move there. If that scene stays up across slides, go on from where the
camera is at the same slow speed. Don't catch up to the next slide's `from`,
which shows as a quick zoom on every slide change.

## ShapeMorph

Use `ShapeMorph` when the outline changes. Use `Draw` for construction or
`RouteMarker` when a traveller must stay on the drawing tip. Centre its
children at the SVG origin. Stops are fractions of path length. In all
three sequences with arrays (`Camera`, `ShapeMorph`, `RouteMarker`), index
zero is the starting pose and index one arrives at `at`. Use a positive
integer for `at` on these three. A route needs a stroke on the path, so
set it on the enclosing SVG group and override it on the traveller if needed.

## Tokens

See “Motion tokens” for the CSS names and curve table. Import the registered
`gsap`, `ease`, `duration`, `rise` and numeric `stagger` from
`@steamfield/decks/motion`. The kit's `stagger` is a function.

- Start a large move on `ease.heavy` with `duration.long`. Try `ease.land`
  for precise stops and `ease.soft` for a small rebound on an accent.
- Check older `ease.snap` moves at 100 ms. If nearly over, change the
  curve first. Adding time to a long tail makes the speaker wait.
- For a custom spring, pass `bounce` and a duration token to `spring()`.
  Use its `ease` in gsap and `css` in CSS or Web Animations. Its duration
  is in seconds. Multiply by 1000 for Web Animations.
- For story marks see the kit's `DUR`, `SETTLE`, `DRAW` and `TRACE`.
  Check the whole beat against the budget even when using tokens.

## React stage construction

Read “Hooks” and the installed `docs/kit.md` for story stages. Read
`useSlide().clicks` from `@steamfield/decks` for this instance. A preview
can be one click ahead of the talk.

With `useTimeline`, call `beat(0)` first, then add tweens and label each
rest in order. A lone zero-duration tween between labels throws. Use
`fromTo` so rebuilding from a later pose still gets the right start.
The hook returns a ref. Read `current` after build for timing or callbacks.
Leave playback to the hook so a jump, reload or reverse finds the same pose.

For a pinned story, give `useStage` one copy entry per pose, including
arrival. Keep evidence on the beat timeline. An entrance establishes the
scene once on arrival at zero. Back to zero within a visit leaves it built.
An early click can hurry the running entrance alongside beat one. If both
write the same transform, put the entrance on a parent and the beat on its
child. In a waterfall, start the next column at the live balance so it
stays attached even as the first column finishes growing.

## Handles and identity

Keep Ink refs outside subtrees keyed by `playCount`. A remount leaves the
timeline holding the old node. Use the kit's exported handle types. An
omitted gsap position appends. `"<"` aligns with the last inserted tween's
start, even across a beat label.

## Contexts and transitions

The earlier slide owns an adjacent boundary in both directions. The deck
setting comes next, then `carry`. Give it real headings, paragraphs and lists.
A top-level wrapper can make them travel as one piece. A title drawn inside
an SVG travels with the figure. Film it against the next heading. If both
occupy the same corner during the swap, move one or use an HTML heading
that `carry` can time separately. Give a shared
`Morph` its own space and one matching name per slide. Avoid `cut` for
that handoff. For a click within one slide see “Morph” and `morphSteps`.

`transition: "fade"` changes the boundary. `motion: "classic"` in
`deck.config.ts` restores the 1.4 default fade, step timing and curves.
It leaves the new template choreography in place.

For a custom boundary follow “Write a transition in JavaScript”. Register
`defineTransition` in `setup.ts`. Build a paused track, respect `budgetMs`
and let `seek(ms)` run in either direction. Register inline properties with
`restore` before writing them. Dispose of your animations and temporary
nodes with `tl.revert()`, since gsap remembers a killed tween's transform.
`ms` counts up on Back too: read `direction` to play it reversed. While
`useSlide().isLeaving` is true, preserve the outgoing pose.

For a custom entrance read `arrivedByBack()` in a layout effect. Show the
end on a live return. Otherwise use `afterTransition` to start when the
transition releases entrances, which can be before `carry` finishes. Cancel
the wait and clean up any motion you started on teardown.

Use `useMotionMode()` to react to changes, or `motionMode()` in a handler.
Play only in the active live slide. In instant mode, presenter, preview,
overview and print, render the local click directly. Stop timers and loops,
use a poster for WebGL and scope SVG ids with React's `useId()`.
