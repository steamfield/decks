# Live terminal

`LiveTerm` puts a real shell on a slide. Each click types the next command into it and runs it.

Where a shell can't run, the pane shows a fallback you supply, usually a recording of the same commands. That covers a built deck, `decks export`, the presenter's preview, the overview and a dev server started without `--live-term`.

The shell only runs when the deck is served by `decks dev --live-term` on your own machine at `localhost`. A dev server bound to any other address logs `Live terminal disabled: host "…" is not loopback` and shows the fallback. A deck served from anywhere else, including this site, always shows the fallback.

Live terminals work on macOS and Linux. The shell is `zsh`, run through Python's standard `pty` module, so the speaker's machine needs both `zsh` and Python. On Windows the dev server logs one line and every pane shows its fallback.

## Add a terminal

```tsx
// components/Demo.tsx
import { useSlide } from "@steamfield/decks";
import { LiveTerm } from "@steamfield/decks/kit";

const pane = {
  id: "hello",
  rows: 12,
  cols: 60,
  cwd: "temp",
  commands: ["echo hello", "ls", "git status"],
};

export function Demo() {
  const { clicks } = useSlide();
  return (
    <LiveTerm
      pane={pane}
      click={clicks}
      fallback={<pre>{RECORDING.slice(0, clicks + 1).join("\n")}</pre>}
    />
  );
}
```

The demo below shows the fallback, because a built deck has no shell. Its recording is the real output of the three commands, captured in an empty project. The component is in `examples/guide-demos/components/term-demo.tsx`:

```mdx demo="guide-demos/live-term"
---
title: Live terminal
clicks: 3
---

<TermDemo />
```

Set `clicks:` in the slide's frontmatter to the number of commands. Moving from click n − 1 to n types `commands[n - 1]` and runs it. Returning to click 0 restarts the shell.

| `pane` field | Meaning |
| --- | --- |
| `id` | Unique in the deck. One shell runs per id, shared by every window showing it. |
| `rows`, `cols` | The size of the terminal in characters, which never changes. The font is sized to fill the pane with whole-pixel glyphs. |
| `cwd` | `"temp"` for a fresh temporary directory, or a key of `term.dirs` in `deck.config.ts`. Any other value is an error naming the pane. |
| `commands` | The commands, one per click. |

Run it live with `decks dev <deck> --live-term`. The pane runs the shell when it is in the play view, its slide is the current one, the deck is not embedded and motion is not `instant`. Otherwise it shows the fallback.

## Working directories

To run a pane in a real project, give the directory a key in `term.dirs` in `deck.config.ts`:

```ts
export default defineDeck({
  title: "Agents",
  term: { dirs: { repo: "../.." } },
});
```

Then set `cwd: "repo"` on the pane. Paths are relative to the deck directory. The browser only sends the key, never a path.

Every `decks` command checks that `dirs` is a record of strings. Only `decks dev --live-term` checks that each directory exists, because the deck may be built on a machine that doesn't have the speaker's directories.

## Styling and status

The kit doesn't style the terminal. Set `--deck-term-font`, `--deck-term-font-size`, `--deck-term-foreground` and `--deck-term-background` in CSS.

By default, a pane that tried to run the shell and went back to its fallback shows the reason below it in a `role="status"` element. To draw the status yourself, along with a window around the pane, pass `frame`:

```tsx
<LiveTerm
  pane={pane}
  click={clicks}
  fallback={recording}
  frame={(content, status) => (
    <figure className={styles.window}>
      {content}
      <figcaption>
        {status.live ? "Live" : "Recorded"}
        {status.queued ? " · queued" : status.busy ? " · busy" : ""}
        {status.reason && ` · ${status.reason}`}
      </figcaption>
    </figure>
  )}
/>
```

`status` has four fields:

| Field | Meaning |
| --- | --- |
| `live` | The shell is on screen. |
| `busy` | A command is running. |
| `queued` | Clicks are waiting for a prompt. |
| `reason` | Why the pane went back to its fallback. Optional. |

The fallback stays visible until the shell has drawn its first prompt, so the slide never shows an empty pane.

## While presenting

Click into the pane to type in the shell, and press `Escape` to return the keyboard to the deck.

If you press next while a command is running, the next command waits until the prompt returns. Two quick presses run both commands in order, even on a `morphSteps` slide where the browser shows them as one change. A move that skips clicks in one step runs none of the commands it skips.

Every audience window shows the same shell. Each command runs once, whichever window advanced, including the presenter's. The presenter's own preview of the slide shows the fallback.

Reloading a window reconnects it to the running shell and replays the recent output. If the shell exits or its connection drops, the pane goes back to its fallback and gives the reason.

The dev server only starts shells when all of these are true:

- It listens on a loopback address.
- Its hot-update socket shares the page's port.
- Vite's socket token and Host checks are on.

If a deck's `vite` config changes any of these, the terminal is turned off and the dev log says why. You can't bypass these checks, because anything that can reach the socket can type into the shell.

## Limits

- A full-screen program (`vim`, `htop`, a TUI) is not supported. Reconnecting to the shell replays only the end of its output, which redraws such a program wrongly.
- Jumping back to a terminal slide at click 0 from far away (the go-to dialog, the overview) replays the old session instead of restarting the shell. Step to click 1 and back to restart it.
- If the dev server restarts while a pane is past click 0, later commands wait until the pane returns to click 0.
- On the first load, wait for the terminal slide to appear before you press next. Pressing it earlier moves the click without running its command, and later commands then wait until the pane returns to click 0.
- Typing into a focused pane during the short pause before a command's Enter is sent edits that command.
- Keep every window of one talk in the same browser profile. Windows order their reports to the shell by the deck's sync stamp, which two separate browsers (or a private window) don't share.
- Reloading a window can, rarely, leave its pane ignoring clicks, if the old page's connection closes after the reloaded page has reconnected. Close every window showing the deck and open it again.
- After you edit a `pane` object in dev, a stale hot update can briefly restart the pane with the old values. Save again to restore the new ones.
