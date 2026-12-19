# Decks in Claude Desktop

Install the Decks extension in Claude Desktop and ask Claude for a talk. Claude writes the slides, shows you a live preview and saves a file you can send.

## What you get

The extension gives Claude a set of tools for making slide decks on your computer. When you ask for a talk, Claude creates a deck, writes each slide, checks the deck for problems and looks at screenshots of the slides before it tells you it is done. A preview opens in your web browser and changes as Claude edits. When you are happy with it, Claude saves the deck as one HTML file (a web page) that plays offline and can be emailed, or as a PDF.

The decks are ordinary files in a folder on your computer, so they stay yours after the chat ends.

## What you need

- The Claude Desktop app, on a Mac or a Windows PC.
- About 150 MB of free space and an internet connection the first time Claude takes a screenshot or saves a PDF. That first time, the extension downloads a browser engine (the part of a web browser that draws pages) to take pictures of your slides. Saving an HTML file does not need it.

You don't need Google Chrome or any other software.

## Install the extension

1. Download [decks.mcpb](https://github.com/steamfield/decks/releases/latest/download/decks.mcpb). This one file is the whole extension.
2. Double-click the file. Claude Desktop opens and offers to install it.

   If double-clicking doesn't open Claude Desktop, open the app yourself, go to **Settings**, then **Extensions**, and drag `decks.mcpb` into that window.
3. Claude Desktop shows a warning before it installs the extension. It warns about every extension that hasn't been signed (a check that proves who published it), and Decks isn't signed. Choose **Install** to continue.

The extension runs on your computer, and the files Claude writes through it stay inside your Decks folder.

## Choose where decks are saved

Decks are saved in a folder called `Decks` inside your `Documents` folder. To use another folder, open **Settings**, then **Extensions**, then **Decks**, and set **Decks folder**.

On a Mac, the first time Claude uses the folder, macOS asks whether Claude may access files in your Documents folder. Choose **Allow**. If you choose **Don't Allow**, Claude can't save your decks there; see [Troubleshooting](#troubleshooting) to fix it.

Each deck gets its own folder inside `Decks`. The folder also holds a `decks.json` file and a `node_modules` item that Decks needs to show your slides; leave them where they are.

## Make your first deck

Start a new chat in Claude Desktop and describe the talk: who it is for, what it should show and roughly how long it is. Some prompts to start from:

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

To hand Claude numbers, paste them into the message as above, or attach the spreadsheet saved as a CSV file. Check the figures on the slides against your spreadsheet before you present.

Then ask for changes in plain sentences, one at a time: "Make the title on slide 2 shorter", "Add a slide about costs after slide 3", "Use a bar chart instead of a line on slide 4".

## See your deck

Claude opens a preview in your web browser. It updates by itself each time Claude changes a slide, so you can keep it open while you chat.

In the preview, the right and left arrow keys move through the slides and each step within a slide. Press `P` to open the presenter view in a separate window, with your speaker notes and what comes next. Press `F` for full screen. The [presenting guide](presenting.md) lists every key.

To see the deck again in a later chat, ask Claude to open the preview for it by name. "List my decks" shows the names.

## Have Claude review a slide

After Claude changes a slide, it can review it the way an audience will see it, with the extension's `review_slide` tool. The review takes a picture of the slide as it first appears and one after each click, and lists any problems the deck's checks find on that slide: a click count that stops before the last reveal, speaker-note cues that don't match the clicks, or text that runs off the slide at any step. Ask for it by slide number:

```text
Review slide 4 and tell me what the audience sees on each click.
```

The review opens with a one-line verdict, such as `2 problems, 1 click unverified.` or `No problems; every click captured and checked.` When the deck's check can't count the slide's clicks (its chart data comes from a data file), the verdict says `click count unverified`. If one of the pictures can't be taken, the review still returns the others and names the step it could not check, so Claude can tell you what is unverified instead of calling the slide done.

Each picture builds the deck, so a slide with many clicks takes a few minutes. The review reports its progress after each picture and each check.

## Share your deck

Ask Claude to export the deck. There are two kinds of file:

| Ask for | You get |
| --- | --- |
| An HTML file (the default) | One file that plays the deck in any web browser, offline, with its animations. Double-click it to present. The fonts and images are inside the file, so you can email it or copy it to a USB stick on its own. |
| A PDF | A document with one page per slide, each showing everything on that slide, for printing or for someone who wants to read the deck. |

Both are saved in the `Exports` folder inside your Decks folder, named after the deck, and that folder opens in Finder (on a Mac) or File Explorer (on Windows) when the file is ready. Exporting again replaces the earlier file.

## Use Decks in Cowork

Cowork can use Decks too. Do both steps:

1. Install the Decks plugin, which teaches Cowork how to write good slides: in Cowork, choose **Customize**, then **Plugins**, then **Add marketplace**. Enter `steamfield/decks`, then install **Decks**.
2. Keep the Decks extension installed in Claude Desktop, as described in [Install the extension](#install-the-extension). Cowork works in a closed-off space on your computer, and the extension runs outside it, which is what lets it open previews and save exports.

Give Cowork the same Decks folder to work in that the extension uses (`Documents/Decks` unless you changed it), so both see the same decks.

## ChatGPT and Codex

ChatGPT's chat can't run Decks yet: it only connects to tools on the internet, and Decks runs on your computer.

The Codex desktop app can, with the Decks plugin. Codex writes the deck as files in a project folder and runs the `decks` command to check and preview it. [Working with an agent](agents.md#set-up) shows how to set that up.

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
