# Decks in Claude Desktop

Install the Decks extension in Claude Desktop, then ask Claude for a talk. Claude writes the slides, shows a live preview and saves a file you can send.

## What the extension does

The extension lets Claude make slide decks on your computer. When you ask for a talk, Claude creates a deck, writes each slide, checks the deck for problems and looks at screenshots of the slides before it tells you it is done. A preview opens in your web browser and changes as Claude edits.

When you are happy with the deck, Claude can save it as a PDF or as one HTML file (a web page), which plays offline and can be emailed.

The decks are ordinary files in a folder on your computer, and they stay there after the chat ends.

## Requirements

- The Claude Desktop app, on a Mac or a Windows PC.
- About 150 MB of free space and an internet connection the first time Claude takes a screenshot or saves a PDF. The extension downloads a browser engine then (the part of a web browser that draws pages), which it uses to take pictures of your slides. Saving an HTML file does not need it.

You don't need Google Chrome or any other software.

## Install the extension

1. Download [decks.mcpb](https://github.com/steamfield/decks/releases/latest/download/decks.mcpb). The whole extension is in this one file.
2. Double-click the file. Claude Desktop opens and offers to install it.

   If double-clicking doesn't open Claude Desktop, open the app yourself, go to **Settings**, then **Extensions**, and drag `decks.mcpb` into that window.
3. Claude Desktop shows a warning, because Decks isn't signed (signing proves who published an extension). It shows this for every unsigned extension. Choose **Install** to continue.

The extension runs on your computer, and the files Claude writes through it stay inside your Decks folder.

## Choose where decks are saved

Decks are saved in a folder called `Decks` inside your `Documents` folder. To use another folder, open **Settings**, then **Extensions**, then **Decks**, and set **Decks folder**.

On a Mac, the first time Claude uses the folder, macOS asks whether Claude may access files in your Documents folder. Choose **Allow**. If you choose **Don't Allow**, Claude can't save your decks there; see [Troubleshooting](#troubleshooting) to fix it.

Each deck gets its own folder inside `Decks`. The `Decks` folder also holds a `decks.json` file and a `node_modules` item. Leave them where they are, because Decks needs them to show your slides.

## Make your first deck

Start a new chat in Claude Desktop and describe the talk. Say who it is for, what it should show and roughly how long it is. For example:

```text
Make a 6-slide talk introducing our new volunteer program to the parents at Tuesday's school meeting. Keep it friendly and short.
```

```text
Here are our monthly sales from the spreadsheet. Turn them into a 5-slide talk for the team that shows how the summer months compared with last year.

Month, 2025, 2026
June, 41200, 48900
July, 39800, 51300
August, 42500, 55100
```

```text
Make a story deck about how our city's bus ridership recovered after 2020, one chart per slide, for a 10-minute talk to the council.
```

To give Claude numbers, paste them into the message as in the second example, or save the spreadsheet as a CSV file and attach it. Check the figures on the slides against your spreadsheet before you present.

Then ask for changes in plain sentences, one at a time: "Make the title on slide 2 shorter", "Add a slide about costs after slide 3", "Use a bar chart instead of a line on slide 4".

## Preview a deck

Claude opens a preview in your web browser. It updates by itself each time Claude changes a slide, so keep it open while you chat.

Use the right and left arrow keys to move through the slides and the steps within each slide. Press `P` to open the presenter view in a separate window, with your speaker notes and what comes next. Press `F` for full screen. The [presenting guide](presenting.md) lists every key.

To see the deck again in a later chat, ask Claude to open the preview for it by name. "List my decks" shows the names.

## Review a slide

Claude can review a slide the way an audience will see it, using the extension's `review_slide` tool. Ask for a review by slide number:

```text
Review slide 4 and tell me what the audience sees on each click.
```

The review takes a picture of the slide as it first appears and another after each click. It also lists any problems the deck's checks find on the slide:

- The click count is too low to reach the last item that appears.
- Cues in the speaker notes don't match the clicks.
- Text runs off the slide at any step.

The review starts with a one-line result, such as `2 problems, 1 click unverified.` or `No problems; every click captured and checked.` It says `click count unverified` when the check can't count the slide's clicks because its chart data comes from a data file. If one of the pictures can't be taken, the review still returns the others and names the step it could not check, so Claude can tell you what wasn't checked.

Decks rebuilds the deck for each picture, so reviewing a slide with many clicks takes a few minutes. The review reports its progress after each picture and each check.

## Export a deck

Ask Claude to export the deck as one of two kinds of file:

| Ask for | You get |
| --- | --- |
| An HTML file (the default) | One file that plays the deck in any web browser, offline, with its animations. Double-click it to present. The fonts and images are inside the file, so you only need to email or copy this one file. |
| A PDF | A document with one page per slide, each showing everything on that slide, for printing or for someone who wants to read the deck. |

Both are named after the deck and saved in the `Exports` folder inside your Decks folder. That folder opens in Finder (on a Mac) or File Explorer (on Windows) when the file is ready. Exporting again replaces the earlier file.

## Use Decks in Cowork

To use Decks in Cowork, you need both the plugin and the extension:

1. Install the Decks plugin, which gives Cowork instructions for writing slides. In Cowork, choose **Customize**, then **Plugins**, then **Add marketplace**. Enter `steamfield/decks`, then install **Decks**.
2. Keep the Decks extension installed in Claude Desktop, as described in [Install the extension](#install-the-extension). Cowork runs in a closed-off space on your computer. The extension runs outside that space, so it can open previews and save exports.

Give Cowork the same Decks folder to work in that the extension uses (`Documents/Decks` unless you changed it), so both see the same decks.

## ChatGPT and Codex

ChatGPT's chat can't run Decks yet, because it only connects to tools on the internet and Decks runs on your computer.

The Codex desktop app can run Decks with the Decks plugin. Codex writes the deck as files in a project folder and runs the `decks` command to check and preview it. [Working with an agent](agents.md#set-up) shows how to set that up.

## Update the extension

Download [decks.mcpb](https://github.com/steamfield/decks/releases/latest/download/decks.mcpb) again and install it the same way. The new version replaces the old one. Your decks and your folder setting stay as they are.

## Troubleshooting

### Claude says it can't open the Decks folder

On a Mac, this usually means Claude isn't allowed into your Documents folder. Open **System Settings**, then **Privacy & Security**, then **Files and Folders**, find **Claude** and turn on **Documents Folder**. Then ask Claude to try again. You can also choose a folder outside Documents in the extension's settings (see [Choose where decks are saved](#choose-where-decks-are-saved)).

On Windows, check that the folder exists and that you can create files in it.

### The first screenshot or PDF takes a long time

The extension is downloading its browser engine, about 150 MB. This happens once; later screenshots take a few seconds. On a slow connection it can take several minutes. If the download fails, Claude says so, and asking again starts it over.

### The preview didn't open

Claude's reply includes the preview's address, which starts with `http://localhost`. Copy it into your web browser's address bar. If the address no longer works, for example after you restarted Claude Desktop, ask Claude to open the preview again.
