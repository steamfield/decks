# RFCs

These are proposals for infrastructure, tooling and shared components that would make the next deck faster or safer to build. Each one comes from a specific problem met while building a real deck, and its "Evidence" section says what happened.

They are follow-up work: nothing here blocks the deck in progress. An RFC is drafted as soon as the problem shows up, while the details are fresh, and is picked up once that deck lands.

| RFC | Title | Status | Found while building |
|---|---|---|---|
| [0001](0001-parallel-agent-tooling.md) | Tooling that works with parallel agent runs | Done | texas-2026 |
| [0002](0002-deck-design-tokens.md) | Shape tokens in the theme, a hex guard, and a serif font slot | Done | texas-2026 |
| [0003](0003-presenter-notes-contract.md) | A presenter-notes format, template and guard | Done | texas-2026 |
| [0004](0004-story-primitives.md) | Promote the parliament layout math, and gate the credit from the addon | Done | texas-2026 |
| [0005](0005-prose-review.md) | Prose review beyond the regex lint | Done | texas-2026 |
| [0006](0006-codex-deck-orchestration.md) | A repo kit for orchestrating deck builds through Codex | Done | texas-2026 |
| [0007](0007-react-decks.md) | react-decks, a React slide framework to replace Slidev | Done (1.0.0-rc.0) | every deck so far |
| [0008](0008-live-terminal.md) | A live terminal pane on a slide, with a recorded fallback | Done | building-for-agents |
| [0009](0009-remote-presenter.md) | A remote presenter on a second device | Done | a mirrored-screen demo talk |
| [0010](0010-motion-reel-vocabulary.md) | The motion-reel style as the kit's motion vocabulary | Done | motion-reel |
| [0011](0011-agent-session-hero.md) | An agent session as the landing hero, and a guide page on working with agents | Done | agent-hero |
| [0012](0012-data-templates.md) | Data templates: fourteen animated charts as one MDX tag, themed from the `data` token group | Done | data-templates |
| [0013](0013-themes.md) | Themes: one stylesheet per theme, styled by facts each slide publishes | Accepted | the Planes default look |
| [0014](0014-live-canvas.md) | Tools for agents that build live 3D slides: see one running, break it, and a host for the canvas | In progress | agent-experience |

Statuses: Draft, Ready (reviewed and executable, awaiting a go-ahead), Accepted, In progress, Done, Rejected. An RFC that's done keeps its file, with a line at the top naming the commit that landed it.

Template: Problem, Evidence, Plan (each item with a "Done when" check), Scope, Verification, Open questions.

Order: 0001, 0003, 0002, 0005, 0004, then 0006. 0005 builds on 0001 (the alias form of `shot`) and 0003 (the shared notes parser); 0006 points at what 0001, 0002, 0003 and 0005 add.
