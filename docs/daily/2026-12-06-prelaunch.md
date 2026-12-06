---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-06
lifecycle_stage: launched
last_deploy: "b61033d (as of 2026-12-06 P1; reverify.yml and page-check.yml GREEN on the push runs at b61033d; GitHub Pages built; no Render service)"
on_hold_items: 1
top_action_today: the new knot constant 22c gets a row on the index and its own page
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-06

## BLUF

The two-day upstream burst is resolved and pushed: four bounds moved, the public page shows them, and all ten drift issues are closed. Today's product step is to give the new knot constant (22c) a row and a page, because a reader looking it up currently finds nothing.

## What changed

- `A-2` (the drift-resolution log) — drift cycle 27. `npm run verify` at `7f9abce` exited 1 on `check:drift` only, with 10 files drifted. Upstream last pushed at 08:59Z, so the burst rule allowed one resolution. Arithmetic was recomputed here before the snapshot (1b, 89a, 9a, 98a, the rounding edits, and 22c's 31.32 against the abstract of its source paper). Resolved in `b190611`, `72839d9` (second render) and `b61033d` (catch-table row, 27 cycles). Pushed `4cbee6a..b61033d` together with the six held analytics and close commits, as the orchestrator ruled (bus 2a462134).
- CI at `b61033d`: reverify run 47704045180 success, page-check run 47704045198 success, Pages built. Issues #62 to #71 were closed by hand with a comment naming `b190611`, and 0 issues are open.
- Pins moved: value changes on 1b (upper), 89a (upper), 98a (lower) and 9a (lower); text-only changes on 22b (lower) and 89d (upper).

### P1 selection packet

- **Outcome:** the new constant 22c (minimum ropelength of a nontrivial knot) gets a row on the index and its own page. Item: `A-121` (to mint at P3; no row exists for it yet). User problem, in the user's words: "I looked up the knot ropelength bound and this ledger doesn't have it."
- **Evidence:**
  - OBSERVED · `grep -c '<tr id=' index.html` = 135 against 136 mirrored constant files at `b61033d`; `c/22c.html` does not exist · population: every mirrored constant · window: today · limits: none.
  - OBSERVED · `extract-pins` printed `22c.md: upper: no table rows; lower: no table rows` · cause: 22c is the only mirrored file whose tables have no leading `|` (`Select-String '^Bound \| Reference'` matched 22c.md alone, of 136) · `lastDataRow()` and `tableIsContiguous()` in `scripts/extract-pins.mjs:68-79` keep only lines that start with `|`.
  - OBSERVED · `npm run reports`: 0 outside arrivals of 59 raw issues, parts reconcile (59 + 0 + 0) · the G-4 instrument · window: 120 days since the flip.
  - MISSING · any read of whether a reader has looked for 22c. The page has no analytics (`docs/evangelism-bar.md`, metric NOT MEASURABLE).
  - positive control: the same `grep -c '<tr id='` read returned 135 rows, so the count can find rows; `Test-Path c/1b.html` returned True in the same session, so the page check can find a page; and `extract-pins` wrote 270 pins from the other 135 files in the same run, so the parser reads tables of the usual shape.
  - HYPOTHESIS · the same gap recurs for any upstream file written in this table style. It cannot be measured until a second one appears.
- **Permission:** an internal renderer and parser change, inside the lane's standing authority. It publishes on push (AGENTS.md), so it goes through the outward rule: an adversarial review before the push, and `render-site --check` and `render-constant-pages --check` after the commit. No David card bears on it.
- **Next action (improve):** make the bounds-table reader accept a GitHub-style table without a leading pipe (a header line followed by a `---|---` separator), then check every other reader of the mirrored tables (`check-claims`, `render-site`, `render-constant-pages`, `scripts/lib/mirror-shape.mjs`) for the same assumption. Per the rule for a guard over a format, the fix is stated as a rule with a refusal, not as another special case. First command:

```
node C:/dev/skylark/bounds-ledger/scripts/extract-pins.mjs --selftest
```

- **Acceptance:** `grep -c '<tr id=' index.html` prints 136; `c/22c.html` exists; `ledger/claims.json` carries `pin:22c:U` (the [PP2014] row) and `pin:22c:L` (the [Schoen2026v9] row), each a verbatim line of the mirrored file; `npm test`, `check:claims`, `check:site` and `check:pages` exit 0; a selftest case for the no-leading-pipe table fails when the fix is reverted.
- **Delivery and encounter checks:** delivery is the Pages build row for the push tip, then a live fetch of `https://u00dxk2.github.io/bounds-ledger/c/22c.html`. Encounter: the page is static and has no analytics, so the only readable event is an outside per-row report counted by `npm run reports`, readable at N = 1. Expected zero.
- **USER-FACING: yes** — paths: `scripts/extract-pins.mjs` (and any other table reader that needs the same rule), `ledger/claims.json`, `index.html`, `c/22c.html`, `c/22c.xml`, `sitemap.xml`, `changes.xml`, `README.md` (coverage counts).
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice: none. The only dated gate due today, `A-2`, was the cycle itself and is dispositioned above (read: `check-due-gates-dispositioned --snapshot`, 1 due).
  - (b) owed child rows in the orchestrator's ledger: none (kickoff read: 0 of 865).
  - (c) state reads marked CROSSED: none (kickoff reads: stale-actionable 0 of 34; missingLinkedCommits swept nothing, 0 of 0, which licenses nothing; queued rows 0).

### P3 — the 22c row and page (`A-121`, the shared table-row rule)

- Shipped and live. `scripts/lib/table-row.mjs` holds one rule: a header line, then a separator line, with leading pipes optional, and rows that must match the header's style. Both `extract-pins` and `boundCell`/`compareCell` use it, and so does `citedKeys`. Commits: `d872536`, `bd25234` (second render), `b5b6dda` and `6cb7369` (Codex fixes), `4fb5912` (README count 136, `A-121` minted). Pushed `8103a3e..4fb5912`.
- Pins: 272 from 136 files. The only change to `ledger/claims.json` was ADDED `pin:22c:U` and `pin:22c:L`, both verbatim lines of the mirrored file.
- Live read, after Pages built `4fb5912` at 22:47:45Z: `/c/22c.html` returned 200 and shows `upper bound: $32.7429345$` and `lower bound: $32.20121853$*`; the live index has 136 rows (it had 135). CI at `4fb5912`: reverify run 47712257514 success, page-check run 47712257367 success.
- Review: three Codex rounds (gpt-6.2-sol, high, read-only; each banner's workdir checked). Round 1: three findings fixed as refusals, one deliberate. Round 2: the same class again, so the scan now claims less (the row-style rule) instead of listing block starts. Round 3: two more shapes in the same class, both pre-existing in the old extractor and absent from the mirror. Under portable rule 2 they were not patched a third time; the shape decision is on `A-121`, due 2026-12-13.
- Red-arm: seven mutations, each turns its selftest red, and each restore is green (`tmp/redarm-a121.cjs`).

## Inputs (controllable)

- One drift cycle, nine commits pushed, ten issues closed.

## Outputs (lagging)

- Outside arrivals: 0 of 59 raw issues (`npm run reports`). Expected zero.

## Recommendation

- P3: the 22c table-reader change above. After the push, `A-120` (the analytics capture) runs its remaining steps in order: cap receipt, one control read back, then `--send`.
- Revenue: no step is possible this session. The job events in `A-120` count our own jobs, not readers, so they do not change last session's answer: a stranger paying needs a reader count first (`A-59`).

## On hold pending data

- `A-59` — outside arrivals, readable at N = 1.

## State Appendix

- HEAD `b61033d` = origin/main (`git rev-list --count origin/main..HEAD` → 0), read after the push.
- `check:lines` exits 1: "85 at their line, 13 moved, 11 changed" of 109. This is the known red under `A-47` (the source-line audit; fix due 2026-12-10); CI does not run that leg.
- Upstream oddity, no contact: on 4b the lower bound now reads about 0.753742, above the value it rounds, while the row's comment says the column truncates.

### Close

- ACTION: COMPLETED · item A-121 · P3 6cab99c9. The manager review (bus 78c10f6b) read the cut acceptance as met: 136 rows live, both 22c pins byte-identical to the mirror, the live /c/22c.html bound cells "$32.7429345$" and "$32.20121853$*", and CI green on commits 4fb5912 and 7bea47f.
- Hygiene draft: 0 lines (no input rows). READ-MUTATED: none. check-wait-justification: "RESULT: PASS — 3 of 144 row(s) carry waitJustification; 0 warn / 0 info (exit 0)". check-engineering-zero: "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable (exit 0)".
- Due gates: `check-due-gates-dispositioned` (no flag): "verdict: CLEAR — every gate due at Phase 0 was dispositioned", against this morning's snapshot, CURRENT (taken 2026-12-06).
- Ledger delta: `A-2` (the drift-resolution log) gained the cycle-27 record and moved to 2026-12-13 (in 8103a3e). `A-121` (the shared table-row rule) was minted (in 4fb5912). At this close its onTrigger is re-ordered so that part 1 is the reference matcher for 22c's "* [Key]" entries, because readers see "could not match" on the live page now. Part 2 is the seven other table readers, part 3 the round-3 shape decision, plus the burst rule for 22c's Schoen v9 row (22c.md:33). Due 2026-12-13. `A-120` (the analytics capture) carries the orchestrator's answer to bus status caf4dff3, verbatim.
- Analytics, recorded as the orchestrator asked: b3b7a15 (the stdlib job sender) reached main under answer 4 (bus 2a462134), inside the drift push 4cbee6a..b61033d, before the later answer to bus status caf4dff3. Nothing has been sent: no `--send` has run. The orchestrator ruled no revert, and every `--send` is held until the parity test against skylark-site's server.mjs passes (A-120, due 2026-12-08); a new cross-family round is owed only if that test changes code. Bus relay 7f698a51 is closed with that answer in this close's post.
- Pending reads: G-4's outside arrival through `npm run reports` (A-59, 2026-12-09); the scheduled reverify run on the resolved mirror (A-2, 2026-12-13); the A-121 parts above (2026-12-13).
