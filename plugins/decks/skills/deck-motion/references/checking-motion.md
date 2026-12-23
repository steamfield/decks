# Checking motion

## Locate the bad frame

Run `decks check` from the project root, then
`decks inspect <deck> --motion --slide 2` for a slide you're editing.
Omit the slide filter for the whole talk. Read arrival, every click and
each reverse. Add `--json` for element paths. Find the named element at the
reported time and compare its box, opacity, text and colours on either side.

| Finding | What to look for and try |
| --- | --- |
| `still` | Nothing visible changed. Check the frontmatter total and label order. Remove an empty press unless it cues something off screen. |
| `delay` | The first visible move took over 200 ms to start. Check for travel behind a mask or a wait for an entrance. Aim for 50 ms even if the report is quiet. |
| `long` | Over 1.5 s forward. Overlap support, cap the stagger or give a second spoken point its own click. Check whether a deliberately paced demo needs the extra time. |
| `slow-back` | Over 300 ms in reverse. Check for a fresh entrance or a custom engine replaying at forward speed. Use the shorter reverse budget. |
| `overlap` | Two readable texts share space. Check the actual glyphs. If they collide, push the old line out with the new one behind a common mask. |
| `together` | Three or more pieces start within one frame. Offset independent ideas. Keep parts of a single object locked together. |
| `jump` | More than a third of the path went by in one frame. Look for a remount, a font change or a fast initial curve. Keep a deliberate cut if the comparison needs it. |
| `same-time` | The whole change happened at time zero. Check for a deliberate instant replacement. For a move, put a tween with duration between the labels. |

The clock samples whole frames. A 300 ms Back can read 317 ms. Findings
give exit 1. Record why you kept any intentional one. An error in place of
a trace leaves that step unchecked. A canvas marked “drawn surface, motion
not measured” needs visual review. A counter rolling behind a mask can be
reported as a `delay` while it moves, so look at the digits at 50 ms and
halfway, both ways.

## Film the step

For a deck called `talk`, use `decks film talk 2 1 --out next.png` to see
click 0 to 1. Add `--back` and change the output name to see 1 to 0.
Click 0 films the boundary from the preceding slide's last click. Slide 1
has no such boundary.

- Omit the click for the slide's whole sequence. Use `decks film talk --all`
  for every step. Add `--back` to reverse each press. Filenames keep
  the forward numbering.
- Give a batch a directory with `--out`. Read `index.json` for failed,
  instant or motionless steps and look at the full-size settled images.
  A slide with only one filmable step uses a single file when selected alone.
- Use `decks film talk 2 1 --video --out next.mp4` for 60 fps playback.
  Install ffmpeg on PATH first. Leave off `--frames`. The last half second
  holds the final pose. See the installed `docs/cli.md` for all flags.

Read a sheet left to right, row by row. Frames cluster around changes.
Read the millisecond labels before judging speed. For equal time intervals
use the video. At 60 fps check frame 3 for a response and frame 6 for how
far the lead got. Scrub the handoff for a blank frame, a clipped letter or
a number ahead of its mark. Check the last frame at full size. Fix the
earliest defect and film again.

If the two passes disagree, film exits 1 and writes before and after stills.
Report the step as unverified. Inspect the stills for different starting
conditions, watch live and rerun after fixing the cause.

## Interrupt the move

Film starts each step at rest. Open `decks dev talk` and press Right again
about a quarter of the way through the first move. Repeat with Left as
the second press. Try both during the slide change and during the entrance.
Watch the leading edge. It should continue or turn from where you saw it,
without snapping to either endpoint. Check the resulting click in the URL.
To keep a take of it, record the page with Playwright (`recordVideo`) and
press the second key from the script. Slow the CPU four times through a CDP
session (`Emulation.setCPUThrottlingRate`) for one take: film steps a virtual
clock, so it never shows what a slow laptop does.

Reload there. Compare with `?motion=instant#/2?clicks=1` for slide 2 click 1,
reduced motion, presenter, preview, overview and print at their respective
clicks. In automation wait for navigation, then `window.__deck.settled()`.
Use `window.__deck.busy()` to diagnose a wait. Run layout separately with
`decks inspect talk --every-click`.
