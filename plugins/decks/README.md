# Decks plugin

Requires Node 22.12 or newer, including in projects without `@steamfield/decks`.

In a project with `@steamfield/decks` installed, run `decks init`. It adds the
versioned Steamfield marketplace and enables this plugin in `.claude/settings.json`,
copies the same skills to `.agents/skills/` for Codex, and adds guidance to `AGENTS.md`.
Re-run init after upgrading the package. It preserves edits to files it installed;
`decks init --force` replaces those edits. Files init did not install stay untouched.

Each collaborator runs once:

```sh
claude plugin install decks@steamfield --scope project
```

Enabling a plugin in project settings does not install it for collaborators.
After upgrading `@steamfield/decks` and re-running init, each collaborator updates
the installed plugin and restarts Claude Code:

```sh
claude plugin update decks@steamfield --scope project
```

To try this checkout directly, run `claude --plugin-dir ./plugins/decks` from this repo.

## Cowork and Claude Desktop

Cowork users install this plugin from the `steamfield/decks` marketplace (Customize, Plugins,
Add marketplace) for the skills, and keep the Decks extension installed in Claude Desktop for
the tools that create, preview and export decks.
[Decks in Claude Desktop](https://decks.steamfield.io/docs/claude-desktop/) walks through
both, with no project or terminal needed.

## Codex

The same directory is a Codex plugin: `plugin.json` at its root is the portable manifest,
and the repo's `.agents/plugins/marketplace.json` lists it as `decks@steamfield`. It carries
the eight skills only; the agent and hooks stay Claude Code's, and the manifest sets an empty
hook list so Codex doesn't load `hooks/hooks.json`.

```sh
codex plugin marketplace add steamfield/decks
codex plugin add decks@steamfield
```

A project that ran `decks init` already has these skills in `.agents/skills/`; use one or
the other there, or Codex loads each skill twice. `codex plugin marketplace upgrade steamfield`
picks up a new release.

The plugin contains eight skills (`building-a-deck`, `writing-slides`, `deck-design`,
`deck-motion`, `deck-scenes`, `visualization`, `deck-data`, `working-with-decks`), the `deck-author`
agent, and hooks that check prose before writes and remind agents of slide-writing
rules. Hooks use the project's installed package. In projects without
`@steamfield/decks`, they exit silently.
