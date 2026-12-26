# Presenting

This page covers keyboard shortcuts, the presenter window with your notes, the overview, and controlling a talk from a second device.

Open the deck's URL, press `f` for fullscreen and use the arrow keys to move. Press `p` for the presenter window, `o` for an overview of every slide, and `g` to jump to a slide by number or title. The control tray in the bottom-left corner has buttons for these too.

## Keyboard

Navigation, in the play view and the presenter window:

| Key | Action |
| --- | --- |
| `ArrowRight`, `Space`, `PageDown` | Next click, or the next slide after the last click. |
| `ArrowLeft`, `Shift+Space`, `PageUp` | Previous click, or the previous slide at its last click. |
| `ArrowDown` | Next slide, at click 0. |
| `ArrowUp` | Previous slide, at click 0. |
| `Home` | First slide. |
| `End` | Last slide. |

Views and display:

| Key | Action | Where |
| --- | --- | --- |
| `f` | Toggle fullscreen. | Every view, when the browser allows fullscreen. |
| `o` | Open the overview, or close it. | Every view. |
| `Escape` | Close the overview without moving. | The overview. |
| `p` | Open the presenter window. | The play view, when not embedded. |
| `g` | Open the go-to dialog. | The play view and presenter window, when not embedded or in the site player. |
| `Cmd/Ctrl` + `+` or `=` | Larger slide text. | Play view and presenter window. |
| `Cmd/Ctrl` + `-` | Smaller slide text. | Play view and presenter window. |
| `Cmd/Ctrl` + `0` | Slide text back to its authored size. | Play view and presenter window. |
| `b` or `.` | Blank the audience screen to black, or show the slide again. | Play view and presenter window, when not embedded. |
| `w` or `,` | Blank the audience screen to white, or show the slide again. | Play view and presenter window, when not embedded. |
| `l` | Laser pointer on or off. | Play view and presenter window. |
| `k` | Play or pause the video on the current slide. | Play view and presenter window, on a slide with a `<Video>`. |

In the overview the arrow keys move between tiles instead: `ArrowRight` and `ArrowDown` to the next tile, `ArrowLeft` and `ArrowUp` to the previous, `Home` and `End` to the first and last.

Keys are ignored while you type in an input, textarea, select or editable element, and a held key acts once. When a button has focus, `Space` and `Enter` press that button. The arrow keys still move the talk, for example after you click "Reset timer".

## Control tray

Move the pointer to the bottom-left corner of the play view to show a row of controls: previous, next, the position ("3 / 12", which opens the go-to dialog), overview, presenter, fullscreen, and smaller or larger text. You can also reach it with `Tab`. The tray is not shown in the presenter window, the overview, print, or a deck running `?embedded`.

Previous and next are disabled at the first and last click of the deck, and the fullscreen button is absent where the browser does not allow fullscreen.

The tray fades out when the pointer leaves. A tray button you clicked also loses focus then, so `Space` advances the talk again instead of pressing the button.

Tray clicks can be lost during a slide change. With any transition other than `carry`, the browser sends pointer clicks to a snapshot of the slide until the change ends. Keys always work.

## Go to a slide

Press `g`, or click the position in the tray. Type a number to pick that slide, or any other text to filter slides by title. `ArrowUp` and `ArrowDown` move the selection, and `Enter` goes to that slide at click 0. `Escape` or a click outside closes the dialog without moving.

A search that is only digits always means a slide number, so to find a title that contains a number such as "2026", type another word from it.

In a synced talk, going to a slide from the presenter window moves the audience window too, as any other navigation does.

## URLs

The position is in the URL hash, so a reload, a bookmark or a shared link opens at the same slide and click.

| URL hash | Shows |
| --- | --- |
| `#/5` | Slide 5, click 0. |
| `#/5?clicks=2` | Slide 5, click 2. |
| `#/presenter/5?clicks=2` | The presenter view at that position. |
| `#/overview/5` | The overview, with the talk at slide 5. |

A slide change adds a browser history entry and a click does not, so the browser's Back button goes back one slide. A number past the end of the deck is clamped.

Two search parameters change behaviour: `?motion=instant` turns animation off (see [motion.md](motion.md)), and `?embedded` marks the deck as running inside another page, which turns off the presenter key and window sync.

## Presenter window

Press `p` in the play view to open a presenter window at the current position. Drag it to your own screen and leave the first window, the audience window, on the projector. Pressing `p` again focuses the existing presenter window.

If nothing happens, the browser has blocked the popup. Allow popups for the page and press `p` again.

The presenter window shows:

- the current slide, at the current click;
- what the next key press leads to, or "End of deck" on the last one;
- the speaker notes for the slide, with the part for the current click marked and scrolled into view (write them with `<Notes>` and `[click]` markers, see [slides.md](slides.md));
- a status bar with the position ("5 / 12"), the click ("click 2 of 3") when the slide has clicks, the local time, the talk timer, your pace, and play and pause for a video on the slide.

The slides in the presenter window have the same proportions as the audience window, so you see the same framing. Nothing animates here; each click shows its finished state.

The timer starts the first time you navigate and counts up unless the talk has a length. "Reset timer" stops it at `00:00` until the next navigation. The timer and pace keep going if you open the overview or reload the presenter window.

To count down instead, set `duration` in `deck.config.ts` (see [config.md](config.md)) or use "Set talk length" in the status bar. A length set in the window is remembered per deck in the browser and overrides the config's `duration`; "Clear" goes back to the config's value.

The countdown reads "12:30 left". It turns the warning colour at five minutes left and red at one minute left, and shows `+02:15` in red once you run over. Hover or focus it to see the time elapsed.

With a talk length the status bar also shows your pace, measured when you reach each slide: "on pace" within 30 seconds of the plan, otherwise "1:30 behind" or "1:00 ahead". The plan gives each slide the minutes set as `time` in its frontmatter (see [slides.md](slides.md#frontmatter)), then splits the rest of the talk length evenly across the other slides.

## Blank screen

Press `b` (or `.`, which most clickers send for their blank button) to turn the audience screen black, and `w` (or `,`) for white. Press the same key to show the slide again.

You can press these keys in the presenter window too. The audience window goes blank, and the presenter window keeps showing the slide, with a banner saying the audience screen is blank and which key brings it back.

Navigation keeps working while the screen is blank, so you can move to another slide before you show it again. A window that joins the talk while the screen is blank is blank too. An embedded deck has no blank keys.

## Laser pointer

Press `l` in either window to turn the pointer over the slide into a dot with a short fading trail. Press `l` again to turn it off. The dot is red by default; a theme can change it with `--deck-laser`.

The dot shows at the same spot on the slide in every window of the talk, whatever the windows' sizes, so you can point from the presenter window and the audience sees it. It disappears when the pointer leaves the slide, when you turn the laser off, or when the slide changes.

## Video in the presenter window

On a slide with a `<Video>` (see [slides.md](slides.md#video)) the presenter window's status bar shows the video's progress ("0:02 / 0:06") and a Play or Pause button, and `k` does the same from the keyboard. The video plays only in the audience window; the presenter window shows the frame at `start`.

A browser may refuse to play sound before anyone has clicked the page. The video then plays muted, and the presenter window tells you. To get the sound back, click the audience window once or press `k` there.

## Window sync

Every window of the same deck in the same browser follows the others. Navigate in the presenter window and the audience window moves, and the other way around. A window opened or reloaded mid-talk joins at the talk's position.

- Sync runs over the browser's `BroadcastChannel`, so the windows must be in the same browser profile on the same machine, on the same origin. To present from another device, see [Remote presenter](#remote-presenter).
- Windows are matched by deck name and URL path. Two different decks served from one origin do not drive each other. `/dir/` and `/dir/index.html` count as the same deck.
- A slide change made in one window is added to every window's history, so Back in any window moves every window back one slide.
- An embedded deck (`?embedded`) does not sync.

## Remote presenter

`decks dev <deck> --remote` puts the notes and controls on a second device on the same network, such as an iPad, a phone or another laptop. Use it when you will switch from the deck to an editor, a terminal or a browser during the talk. The laptop's screen is usually mirrored to the projector then, which leaves no private screen for the presenter window.

```sh
bunx decks dev talk --remote
```

After the dev server's address the terminal prints `Remote presenter:` with one URL per network address and a QR code for the first. Open one of them on the second device before you go on stage.

The page shows the slide number and click, the current and next slide titles, the notes for the current click, the talk timer and the time. It shows titles and notes, not slide images. It has Previous, Next and a list of slides to jump to. Arrow keys, Page Up, Page Down and Space work too, so you can use a clicker paired with a second laptop.

Next on the remote advances the deck even while another app has focus on the laptop. When you switch back to the browser, the deck is at the slide the remote shows.

- "Blank screen" on the remote turns the audience screen black. While it is blank the button reads "Show slide", and Previous and Next still move the deck.
- The timer starts at the first slide change and keeps going if you reload the remote. Reset timer on the remote restarts it. With `duration` in the deck's config the remote counts down, with the same colours as the presenter window. A talk length set in the presenter window does not reach the remote.
- Over plain HTTP an iPad cannot keep its own screen awake, so set Auto-Lock to Never for the talk.
- If the connection drops, the remote keeps the last notes on screen under a "Disconnected" line and reconnects on its own. A link from an earlier `decks dev` run says it has expired; scan the new code.

Venue networks often keep devices from reaching each other. If the URL does not load, join both devices to a phone hotspot, or connect a second Mac with a Thunderbolt cable.

A hotspot is also safer than venue wifi, because the traffic is plain HTTP. Every URL contains a random token that changes each time `decks dev` starts, and the page and its socket are refused without it. But anyone on the same open network who sees the URL can read the notes and move the deck, which also runs a live terminal slide's prepared commands.

The dev server itself can only be reached from the laptop (loopback). `--remote` starts a second, small server on the network that serves the remote page and relays its requests to one deck window. It never serves slide code or the live terminal. `--remote-port` picks its port (by default, the first free port above the dev server's) and implies `--remote`.

## Overview

Press `o`. The overview is a grid with one tile per visible slide, each drawn at its last click and labelled with its number and title. The current slide's tile is focused.

- Move with the arrow keys or Tab, and press `Enter` or click a tile to go to that slide at click 0.
- Activating the current slide's tile, or pressing `Escape` or `o`, returns without moving, clicks included.
- The audience window does not move until you choose a tile.
- The overview returns to the view it was opened from: the presenter window goes back to the presenter view.

## Fullscreen and screen sleep

`f` toggles browser fullscreen for the window it is pressed in. The slide always fills its window with no letterbox, so on a screen that is not 16:9 the canvas gets wider or taller. [canvas.md](canvas.md) covers how slides use the extra space.

While the play view or presenter window is visible the deck asks the browser to keep the screen awake, where the browser supports it. In the play view the mouse cursor hides after three seconds without movement.

## Text sizing

`Cmd` or `Ctrl` with `+`, `-` and `0` resize slide text. They replace the browser's own zoom, which would not make the text any larger because the canvas is scaled to fit the window.

- Each press multiplies or divides the size by 1.1, within 0.5 to 2.5 times the authored size. `0` restores the authored size.
- The size is remembered per deck in the browser's local storage. Every open window of the deck follows, and it survives a reload. Where storage is blocked, the change applies to the current window only.
- Only text grows; boxes do not. A slide with a lot of text can overflow after a press or two.
- It affects text whose CSS follows the rule in [canvas.md](canvas.md): `font-size: calc(<size> * var(--deck-text-scale, 1))`. Text sized any other way stays as it is.

## Credit

Every slide shows a small "Created with Decks" credit at the lower right, linking to the Decks site, in the slide's own text color. It appears in every view. To remove it, set `credit: false` in `deck.config.ts`; to replace it, add `layers/credit.tsx`. See [config.md](config.md).
