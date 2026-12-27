# agent-experience: where each claim comes from

Every number, quote and claim on a slide maps to a row here, and every number and quote in the slides comes from a module in `data/`. Checked 2026-12-26.

**Confirmed** means the source supports the claim as the slide words it. **Author's account** means Riley Hilliard says so from their own work and no public record shows it. **Schematic** means a position or shape is drawn for the picture and isn't data.

Repositories: [rr](https://github.com/rileyhilliard/rr), [OpenChart](https://github.com/tryopendata/openchart), [OpenData](https://github.com/tryopendata/opendata), [Decks](https://github.com/steamfield/decks). The diagram tool's repository isn't public.

## Slides 2 to 4: rr

Module: `data/rr.ts`

| Claim | Status | Source |
|---|---|---|
| rr started in January 2026 with a spinner, colors and a progress bar | Confirmed | rr commits `76a0ac8` (January 8) and `3345689` (January 9) |
| How full the bar is on slide 2 | Schematic | The bar has thirty cells; 11 and 27 of them are lit |
| January: a flag for agents, and "This shouldn't affect the main human flows." | Confirmed | Riley's instruction to a coding agent on January 13, shipped the same day in rr `5a32fa2`. As typed: "to be clear, this shouldnt affect the main human flows" |
| May: agents became the default, and "The human-readable outputs should be opt in via flag, not the other way around." | Confirmed | Riley's instruction on May 10, shipped in rr `5d39f67` (0.21.0). As typed: "the human-readable outputs should be opt in via flag (not the other way around)" |
| `{"type":"result","status":"success","exit_code":0}` | Confirmed | rr's docs, shortened to three fields. The slide says so |
| `--machine` was the flag for agents, and `--pretty` is now the one for people | Confirmed | rr `5a32fa2` and `5d39f67` |
| `--pretty` brings back the spinner and colors | Confirmed | rr `README.md` and `docs/ARCHITECTURE.md` |
| Agents use rr far more than Riley does (notes) | Author's account | No usage counts exist |

## Slides 5, 8, 15, 23, 28 and 30: the five checks

Module: `data/checks.ts`. These are Riley's advice, drawn from the stories around them. Checks 2, 3 and 4 have not been run as written on any tool yet.

The QR code on slide 30 opens https://steamfield.io, whose blog has the article this talk goes with.

## Slides 6, 9 and 16: three behaviors

Module: `data/behaviors.ts`. Riley's own framing, reworded December 27, 2026. The term "agent experience" is from Mathias Biilmann, Netlify, January 2025.

## Slide 7: sorting bars

Module: `data/cities.ts`

| Claim | Status | Source |
|---|---|---|
| The library rejected `"sort": "-y"`, and now accepts it | Confirmed | OpenChart `plans/completed/spec-vl-alignment.md` (July 3, 2026), commit `38b401b7` (July 11) and `spec-sugar.test.ts` |
| About ten things an agent would write that the library got wrong (notes) | Confirmed | The same audit: "roughly ten idioms that OC rejects or silently ignores" |
| Agents would write it | Inferred by the audit | The audit asked which values an agent would guess. It didn't count failures |
| Houston 879.0, San Antonio 435.8, Dallas 432.5, Austin 354.0, Fort Worth 250.1, Round Rock 203.9, in millions of dollars | Confirmed | Texas Comptroller, [sales tax allocation by city](https://tryopendata.ai/datasets/tx-comptroller/sales-tax-by-city), `payment_to_date` for November 2026. These are the six largest of the year so far |

## Slides 10 to 12: test output

Module: `data/rr.ts`

| Claim | Status | Source |
|---|---|---|
| Agents read the whole log at first | Author's account | |
| 5,041 passed, 2 failed, 4,387 log lines, and the two names | Confirmed | A run of this repository's gate on December 24, 2026 |
| Where the two failures sit in the grid | Schematic | The grid has exactly 5,043 holes |
| "aren't able to see what went wrong, so they always re-run the entire test suite just to see the failure" | Confirmed | Riley's instruction to a coding agent on June 24, 2026, shipped in rr 0.22.2. As typed: "They arent able to see what went wrong, so they always re-run the entire test suite just to see the failure." |
| `"failed":2`, and agents ran everything again | Confirmed | rr `CHANGELOG.md`, 0.22.2 (June 24, 2026). The line there is `{"failed":2,"passed":1,"total":3}`. The slide shows only the first count, so nobody takes it for the run on slide 10 |
| `test_login`, `tests/test_auth.py:42`, `AssertionError: ...` | Confirmed | The example in rr's docs |
| The full log stays on disk, and the result gives its path | Confirmed | rr `docs/troubleshooting.md`: `details.log_file` |

## Slides 13 and 14: diagrams

Module: `data/counts.ts`

| Claim | Status | Source |
|---|---|---|
| Fifteen diagrams compiled on the first try, seven folded into columns, and the tool had measured them | Confirmed | The diagram tool's design notes, December 22, 2026 (not public) |
| The agent wrote four throwaway scripts to find out | Confirmed | The same notes |
| Which seven are upright | Schematic | |
| 1022 px needed, 1020 px available | Confirmed | The check's own message, in the same notes |
| The gap at 40 times its size | Schematic | Drawn from the same two widths, times `WIDTHS.drawnAt` |

## Slide 17: 72 calls to 8

| Claim | Status | Source |
|---|---|---|
| One research task on healthcare costs took 72 calls, then 8 | Confirmed, one task | "Designing an API for LLMs, Not Humans", OpenData's blog, March 29, 2026 |
| "I don't remember anyone checking the answers" | Author's account | |
| Asking the agent what hurt is how 72 became 8 (slides 17 and 25) | Author's account | |

## Slides 18 to 21: county economies

Modules: `data/counties.ts` and `data/counties.csv`. The question is item `p1-016` of OpenData's phase 1 benchmark (`bench/questions/phase1.jsonl`, thirty questions). Both runs were on claude.ai with the same model, Claude Sonnet 5, on the night of September 18, 2026, once each: without OpenData at 10:33 pm Central, and with it at 12:21 am. "Ignoring inflation" is nominal GDP, in current dollars, and "after inflation" is real GDP, in chained 2017 dollars.

| Claim | Status | Source |
|---|---|---|
| The question | Confirmed | Its first sentence, as asked. The second says to compare real GDP and count only counties with a figure in both years |
| The run with OpenData answered 38, and left out nine counties with missing data | Confirmed | `bench/results/phase1-claude-1-superseded-v41-grades.jsonl`, line 14, and the transcript, conversation `8bc79eba` |
| It said "values already in chained/real dollars" | Confirmed | The same answer |
| The run without OpenData downloaded the Bureau of Economic Analysis's table and answered 579 | Confirmed | The same grades file, line 5 |
| 579 of 3,104 counties after inflation, 38 ignoring inflation | Confirmed, as of September 2026 | [County GDP](https://tryopendata.ai/datasets/bea/regional-accounts-county), tables CAGDP9 and CAGDP2, line 1, 2024 against 2019, for counties with a figure in both years. Checked against the Bureau's own file on September 18 and rerun on the live service on December 26 |
| 635 and 43 on the newer figures (notes) | Confirmed | The Bureau's files dated December 2, 2026, which revised 2013 to 2024. Check again before March 2027 |
| Connecticut isn't on the map (notes) | Confirmed | It replaced its eight counties with nine planning regions, so none has a figure for both years. The six other areas without one are in Alaska. The nine counties the run left out are Connecticut's eight and Valdez-Cordova, Alaska |
| Which counties are lit | Confirmed | The last column of `data/counties.csv`: `both` shrank in current dollars and after inflation, `real` only after inflation. All 38 are among the 579 |
| Where each county is, and how big | Placed by `scripts/counties.mjs` | The Census Bureau's 2020 gazetteer. A bigger county has a bigger opening, within limits, and eastern ones are pushed apart so they don't touch. Alaska and Hawaii are moved, and Alaska is reduced |
| Our own answer key said 47, from the same table (notes) | Confirmed | `plans/2026-09-11-benchmark-infra/phase1-bank-v4-notes.md`, "v4.1", which also says the run without OpenData is what showed it. It is 38 plus nine counties with a zero for 2024 |
| 27 of 30 right with the tool and 15 without (notes) | Confirmed, one run each | The hand grades in `bench/results/phase1-claude-1-review.csv` and `phase1-claude-1-superseded-v41-review.csv` |
| 25 and 6 after nine questions were rewritten (notes) | Confirmed, one run each | The hand grades in `bench/results/phase1-v5-combined-review.csv` |
| The old and new descriptions | Confirmed | OpenData `64ab63bec` (September 26, 2026), `datasets/bea/regional-accounts-county/dataset.yaml`. The same commit added the inflation-adjusted table |
| The run with OpenData read a search result that said "CAGDP2 (real GDP by industry)" (notes) | Inferred | It called only search and SQL, and its first query used that table name. The transcript keeps the first 200 characters of each result. The stored summary was written in July and still said this on December 26 |
| Search results still showed the old description in December | Confirmed | The live search, December 26, 2026 |
| The new description fixed the answer | Not claimed | Not tested yet |

## Slide 22: net migration

| Claim | Status | Source |
|---|---|---|
| +51,687 from every row, −254,332 from the default view | Confirmed | 2024 American Community Survey state-to-state migration, OpenData `85c149cd6` (December 24, 2026). Both queries were run on the live service on December 26 |

## Slide 24: 351 calls

| Claim | Status | Source |
|---|---|---|
| One client made 351 calls and never got a result, August 28 to November 14, 2026 | Confirmed | OpenData's query logs, grouped by client (not public) |
| It worked within a day of the field becoming optional | Confirmed | The same logs |
| Riley noticed in November, on grouping the logs by client | Author's account | |
| The client is an agent | Not claimed | It looks like a script. The slides say "client" |
| The long opening under the shut ones | Schematic | It stands for results arriving, not a count |

## Slides 26 and 27: scripts and saved questions

| Claim | Status | Source |
|---|---|---|
| 735 one-off screenshot scripts in 202 sessions | Confirmed | An agent's review of Riley's coding sessions, December 26, 2026 (not public) |
| `shot 3000 -w 390,1280 -t light,dark` | Confirmed | A command on Riley's machine that came out of that review |
| Twenty saved questions with known answers | Confirmed | OpenData `bench/questions/answer-quality.jsonl`. The county question isn't one of them |
| Austin had 354,187 requests to 311 in 2023 | Confirmed | Question `aq-013` in the same file, from the City of Austin's [311 requests](https://tryopendata.ai/datasets/austin/service-requests-311), counted by creation date and rerun on December 26. The city's own portal gives the same count |

## Surfaces

The wall and the floor are scans of real concrete by ambientCG, released under [CC0](https://docs.ambientcg.com/license/): [Concrete030](https://ambientcg.com/view?id=Concrete030) is the wall and [Concrete036](https://ambientcg.com/view?id=Concrete036) the floor. `scripts/surfaces.mjs` packs each into one image in `surfaces/`.
