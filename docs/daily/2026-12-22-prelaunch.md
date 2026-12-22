---
north_star_metric: a second outside project cites this ledger, seen when it happens (G-6; read with its readCommand, a GitHub code search for the site's address outside our repositories)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-22
lifecycle_stage: launched
last_deploy: "e644d508 (HEAD as of 2026-12-22 P1; its scheduled reverify run is red on the drift check; no Render service)"
on_hold_items: 1
top_action_today: bring the 12 constant pages that upstream changed, and constants.json, up to date at one fixed upstream commit (A-2)
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-22

## BLUF

Eleven of the constants we publish show older numbers than the source does, until today's update ships.

## What changed

### Section 0

- Primer: `docs/cold-starts/2026-12-21.md`. It names `G-6` (a second outside project cites this ledger) as the first job. Drift goes ahead of it because the red run at HEAD is a hard stop.
- Listener: SSE alive (hello 2026-12-22T15:27:58Z, replay 0) and the idle wake armed by tool call.
- Codex: GREEN per the kickoff's `[codex-probe: …]` line (15:29:21Z). No Codex run until the queue says YOUR TURN.
- CI, `check-ci-status.mjs --workflow reverify.yml` at `e644d508`: exit 3, RED. The run is 51020735349, started by the daily schedule. Its report, issue `#96`, lists 13 changed files. It is the alarm working, not a broken build.
- Deployed-sha drift: NOTHING SWEPT, because this is a Pages lane with no Render service (`docs/daily-config.md`, as of 2026-09-06; not re-run today).
- Harness: running 2.1.355 · fleet UNIFORM (30 of 30 panes) · installed 2.1.355 (SAME).
- North star: the binding constraint is product-love, read here as an outside project citing this ledger (`G-6`), not acquisition.
- Machine load: the processor queue read 101 at first, then 81 to 118 over five samples, above the kickoff's limit of 64. A later sample read 124 to 135. The local test suite and page checks have not been run today. The last receipt is exit 0 on `469ea1d8` from 2026-12-21, and only doc-shaped files have changed since.
- Recommendations of 2026-12-21: the drift, executed that day; `A-129` (measure readers), its options note executed that day, the rest carried to 2026-12-29.

## Inputs (controllable)

- One drift cycle at a frozen upstream commit.
- `G-6`: the outside-mention search made to run by itself, printing counts only.

## Outputs (lagging)

- `npm run reports`, 2026-12-22: "parts reconcile: 82 + 0 + 0 = 82", outside arrivals 0. It cannot see a citation outside this repository.
- Outside-mention searches, 2026-12-22: the repository name printed `[12,false,6]` and the site address `[2,false,2]`, both the same as on 2026-12-21. They cover GitHub's indexed public code only.
- `npm run upstream`, 2026-12-22: "0 transition(s) across 3 recorded report(s)".
- For the zeros in this report, positive control: the report counter fetched 82 issues and accounted for each one; the repository-name search returned 12 files; the upstream check read 3 live rows; the kickoff's owed-rows read considered 867 rows.

## Recommendation

- [A — user-visible] `A-2` (the drift-resolution log): resolve the drift once at upstream `7478b967` (an upstream sha; it does not exist in this repo) and close issue `#96` by hand, naming the resolving commit. <!-- pragma: allowlist sha -->
- [B] `G-6`: make the two outside-mention searches run by themselves, printing counts only.
- [B] After product work: apply the one approved prompt edit that names this lane (skip most local checks when GitHub is green).
- Revenue: no paid step this session. What a stranger might pay for is being told when a number they cite moves, and today's update is the condition for that being worth anything.

## On hold pending data

- `A-131` — the per-row check fields: its shape is reconsidered before it is built. The local branch `hold/lean-audits-2026-12-13` waits on it.

## State Appendix

### P1 selection packet

- **Outcome and item:** the 12 changed constant pages and `constants.json` match upstream at one named commit, and each moved bound has been compared with the material it cites or is named as not read (`A-2` — the drift-resolution log).
- **Smallest harm to stop:** a person or agent about to cite one of 11 constants gets a bound from us that is no longer the last one the source lists.
- **Smallest change that stops it:** one refresh of our copy at that commit, with its pins and pages. Making the outside search run by itself is separate work on its own row (`G-6`).
- **User problem** (our own illustration, from `docs/evangelism-bar.md`; no real reader said it): "I cited a bound and a referee told me it had been improved. I had no way to know."
- **Evidence:**
  - OBSERVED — the published copy is stale. The scheduled `reverify --check`, 2026-12-22T09:21:05Z: 13 files differ (README and 12 constants: 100a, 104a, 10b, 12a, 1a, 1b, 50a, 52a, 57a, 57c, 82a, 9a). Limits: this counts files, not changed bounds.
  - OBSERVED — 13 last-listed rows moved, in 11 of those 12 files, comparing our copy with upstream's files at the frozen commit (24 rows read). The new 1a row is not last in its table, so that page shows the same last-listed bound.
  - OBSERVED — upstream's `main` is 41 commits ahead of our copy, and its latest commit is still the one the alarm read (GitHub API, this session).
  - OBSERVED — new rows were added on both sides of 12a and 52a, and on one side of the other ten. The 52a rows claim to settle the random 3-SAT threshold; upstream marks them unrefereed and says it has not checked the Lean proof. Limits: these are upstream's claims.
  - OBSERVED — cited READMEs, read this session, state 11 of the 13 moved values. The two 52a endpoints lie inside the wider interval in Theorem 1.1 of arXiv:2612.21251v2, which is consistent with them but does not state them. Limits: the Lean archive cited for the exact 52a endpoints was not read, and no verifier or proof was run.
  - OBSERVED — the claims check still reads "314 hold, 0 broken" of 316. A pin whose row is still in the table, but no longer last, reads as holding, so that check cannot see this harm.
  - MISSING — any count of people or agents reading the pages or fetching `constants.json` (`A-129`).
- **People reached:** UNREAD. There is no request log; the reads we do have show 0 outside reports, and 7 outside projects that mention us, counted by hand on 2026-12-21.
- **Permission:** standing steward work under the paced rail. It contacts nobody. The public text gets a cross-family review before the push. No card is open on it.
- **Next action (deliver built value):**

  ```
  node scripts/reverify.mjs --check
  ```

  Then: compare each new last-listed row with the material it cites; snapshot; regenerate the pins and pages; re-point the moved audit rows; update the README counts; render again after the commit.
- **Acceptance:** at the pushed commit every verify leg exits 0, or the only red is an upstream push made after the frozen commit; the commit message gives counts and names what was not read; issue `#96` is closed by hand.
- **Delivery and encounter:** the Pages build row for the push tip, `npm run served`, and live reads of the 12 changed pages and `constants.json`. Encounter: an outside report or a new outside file in the code search, each readable at N = 1.
- **USER-FACING: yes** — `ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `ledger/open-pull-requests.json`, `continuity/depth-audit.json`, `README.md`, `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`, `sitemap.xml`, `constants.json`, `llms.txt`.
- **Risk named now:** upstream merges daily, so it may move again before the push. Resolve once at the frozen commit and leave later movement to the scheduled run.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice, 13: `A-93` (Anthropic formal-math map), `A-125` (independent replay of a row), `A-128` (agent index shape decision), `G-5` (AI-era results tracking goal), `A-121` (shared table-row rule), `A-131` (per-row check fields), `A-110` (first-screen design candidate), `A-114` (strict bounds-row grammar), `A-117` (feed readers through gate), `A-70` (phone tap-target encounter read), `A-78` (OpenAI math release map), `A-91` (67a citation, held outward), `W-8` (amended text back to David). The kickoff read all 13 as already answered on or after their due dates.
  - (b) owed child rows in the orchestrator's ledger: none — read "rows owed to you", 0 of 867.
  - (c) state reads CROSSED: HEAD CI RED, which is the choice above. The kickoff also reads "no list yet" for this lane's `docs/key-metrics.json`.
- **Prior-day retro findings that bear on the choice:** `22b` upper lists 6.992002 and cites a bundle that states 6.9828; the re-read is owed by 2026-12-28 on `A-2`, and upstream did not touch 22b in this drift.
