# The Claude Desktop extension

This folder holds the source of `decks.mcpb`, the Decks extension for Claude Desktop, which
`bun run pack:mcpb` builds and `bun run test:mcpb` tests (see `scripts/pack-mcpb.mjs`).
`manifest.json` is the bundle's manifest without its version, which the pack script fills in
from this package's `package.json`; it starts the server as
`node <bundle>/node_modules/@steamfield/decks/dist/cli.js mcp`. `icon.png` is the Decks mark,
framed, at 512 by 512 pixels, rendered with `markPng(512, { framed: true })` from
`site/src/lib/brand.ts`; render it again that way when the mark changes. Nothing here ships in
the npm package.
