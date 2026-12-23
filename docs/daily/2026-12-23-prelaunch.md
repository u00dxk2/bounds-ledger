---
north_star_metric: a second outside project cites this ledger, seen when it happens (G-6; read with its readCommand, a GitHub code search for the site's address outside our repositories)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-23
lifecycle_stage: launched
last_deploy: "20f9b06d (the page refresh, 2026-12-23; reverify and page-check passed on it; no Render service)"
on_hold_items: 1
top_action_today: bring the 12 constant pages that upstream changed, and constants.json, up to date at one fixed upstream commit (A-2)
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-23

## BLUF

Eleven constants we publish had older numbers than the source, including the diagonal Ramsey one; the pages now show the newer ones.

## What changed

### Section 0

- Primer: `docs/cold-starts/2026-12-22.md`. Its first rule is that a new drift comes first, and the scheduled run is red.
- Listener: SSE alive (hello 2026-12-23T16:47:55Z, replay 0) and the idle wake armed by tool call.
- Codex: GREEN per the kickoff's `[codex-probe: …]` line (16:52:24Z). No Codex run until the queue says YOUR TURN.
- CI at `f2288c29`: the scheduled `reverify.yml` run 51296370063 failed on the drift check, and issue `#97` lists 13 changed files. The same commit passed on push the day before, and `page-check.yml` is green. It is the alarm working, not a broken build.
- Deployed-sha drift: NOTHING SWEPT, because this is a Pages lane with no Render service (`docs/daily-config.md`, as of 2026-09-06; not re-run today).
- Harness: running 2.1.357 · fleet UNIFORM (30 of 30 panes) · installed 2.1.357 (SAME).
- North star: the binding constraint is product-love, read here as an outside project citing this ledger (`G-6`), not acquisition.
- Recommendations of 2026-12-22: `A-2` (the drift-resolution log), executed that day; `G-6` (the outside search running by itself), carried, after today's drift; the approved prompt edit (`A-133`), carried to 2026-12-24.

## Inputs (controllable)

- One drift cycle at a frozen upstream commit.
- The two paper searches due today, `W-17` (newer papers on the constants) and `A-81` (newer papers on Ramsey numbers).

## Outputs (lagging)

- `npm run reports`, 2026-12-23: "parts reconcile: 83 + 0 + 0 = 83", outside arrivals 0. It cannot see a citation outside this repository.
- Outside-mention searches, 2026-12-23: the repository name printed `[12,false,6]` and the site address `[2,false,2]`, both unchanged since 2026-12-21. They cover GitHub's indexed public code only.
- `npm run upstream`, 2026-12-23: "0 transition(s) across 3 recorded report(s)".
- `npm run traffic`, 2026-12-23: 16 unique repository viewers in the latest 14-day window. Page readers are not counted by anything.
- For the zeros in this report, positive control: the report counter fetched 83 issues and accounted for each one; the repository-name search returned 12 files; the upstream check read 3 live rows; the kickoff's owed-rows read considered 867 rows.

## Recommendation

- [A — user-visible] `A-2` (the drift-resolution log): resolve the drift once at upstream `7ff9fcd4` (an upstream sha; it does not exist in this repo) and close issue `#97` by hand, naming the resolving commit. <!-- pragma: allowlist sha -->
- [A — user-visible] `W-17` (newer papers on the constants), then `A-81` (newer papers on Ramsey numbers). The refresh above also triggers `W-17`.
- [B] `G-6`: make the two outside-mention searches run by themselves, printing counts only.
- Revenue: no paid step this session. What a stranger might pay for is being told when a number they cite moves, and that is worth nothing while our own numbers lag the source.

## On hold pending data

- `A-131` — the per-row check fields: its shape is reconsidered before it is built. The local branch `hold/lean-audits-2026-12-13` waits on it.

## State Appendix

### P1 selection packet

- **Outcome and item:** the 12 changed constant pages and `constants.json` match upstream at one named commit (`A-2` — the drift-resolution log).
- **Smallest harm to stop:** a person or agent about to cite one of 11 constants gets a bound from us that is no longer the last one the source lists. The largest gap is 17a, the growth rate of diagonal Ramsey numbers: we show an upper bound of 3.41783 and the source now lists 2.981863661.
- **People reached:** UNREAD. There is no request log for the site.
- **Cost to a visitor:** none. No page gains a step or a control.
- **What the existing rule does today:** the daily alarm noticed within half an hour of the merges and filed issue `#97`. Nothing on our pages tells a reader that the source has moved since, beyond the date of our copy.
- **User problem** (our own illustration, from `docs/evangelism-bar.md`; no real reader said it): "I cited a bound and a referee told me it had been improved. I had no way to know."
- **Evidence:**
  - OBSERVED — the published copy is stale. The scheduled `reverify --check`, 2026-12-23T09:20:36Z: 13 files differ (README and 12 constants: 102a, 10c, 13a, 17a, 1a, 22a, 45a, 47a, 57a, 90a, 97a, 98a). Limits: this counts files, not changed bounds.
  - OBSERVED — 11 last-listed rows moved, one in each of those constants except 22a, which gained a comment and a reference but no new bound. Upper: 102a, 10c, 13a, 17a, 1a, 45a, 90a. Lower: 47a, 57a, 97a, 98a. All 11 new rows carry upstream's asterisk, which its README gives to bounds whose available verification is at minimal levels.
  - OBSERVED — upstream's `main` is 29 commits ahead of our copy, and its latest commit is the one the alarm read (GitHub API, 17:02Z).
  - OBSERVED — each of the 11 values is stated in material its row or reference cites: seven in a README at the linked commit, 47a in its verifier's own header, 57a on the paper's page, and 102a and 13a in the public DOI record, because Zenodo itself refused the read. Limits: stated is not proved. No proof, certificate or verifier was run.
  - OBSERVED — every local check was run on f2288c29: 67 of 67 steps ran and one failed, the drift check, as expected. The claims check still reads "314 hold, 0 broken/unreachable" of 316, because it sees whether a pinned row is still in its table, not whether it is still last.
  - MISSING — any count of people or agents reading the pages or fetching `constants.json` (`A-129`, the reader-counting design).
- **Permission:** standing steward work under the paced rail. It contacts nobody. The public text gets a cross-family review before the push. No card is open on it.
- **Next action (deliver built value):**

  ```
  node C:/dev/skylark/bounds-ledger/scripts/reverify.mjs --check
  ```

  Then: snapshot; regenerate the pins and pages; re-point the moved audit rows; update the README counts; render again after the commit.
- **Acceptance:** at the pushed commit every verify leg exits 0, or the only red is an upstream push made after the frozen commit; the commit message gives counts and names what was not read; issue `#97` is closed by hand.
- **Delivery and encounter:** the Pages build row for the push tip, `npm run served`, and live reads of the 12 changed pages and `constants.json`. Encounter: an outside report or a new outside file in the code search, each readable at N = 1.
- **USER-FACING: yes** — `ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `ledger/open-pull-requests.json`, `continuity/depth-audit.json`, `README.md`, `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`, `sitemap.xml`, `constants.json`, `llms.txt`; for the paper search, `ledger/newer-results.json`.
- **Risk named now:** upstream merges daily, so it may move again before the push. Resolve once at the frozen commit and leave later movement to the scheduled run.
- **Problem 36, nothing owed.** The live page was last edited on 21 December 2026 and gives 0.38068352 ≤ c ≤ 0.380854836…. The orchestrator checked the hosted page on 2026-12-23 and nothing needs porting.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice, 14: `A-93` (Anthropic formal-math map), `A-125` (independent replay of a row), `A-128` (agent index shape decision), `G-5` (AI-era results tracking goal), `A-121` (shared table-row rule), `A-131` (per-row check fields), `A-110` (first-screen design candidate), `A-114` (strict bounds-row grammar), `A-117` (feed readers through gate), `A-78` (OpenAI math release map), `A-91` (67a citation, held outward), `W-8` (amended text back to David), `A-115` (reviewed names for feeds), `W-20` (open pull request ceiling; read today: 40 of 200).
  - (b) owed child rows in the orchestrator's ledger: none — read "rows owed to you", 0 of 867.
  - (c) state reads CROSSED: HEAD CI RED, which is the choice above. The kickoff also reads "no list yet" for this lane's `docs/key-metrics.json`.
- **Prior-day retro findings that bear on the choice:** yesterday's report commit landed between the drift commit and its pages and made a commit message false. Today the report is committed last.

### Close

ACTION: COMPLETED · item `A-2` (the drift-resolution log) · P3 `e3a6fa01`

**What is live.** `5620e95c` (the mirror and pins) and `20f9b06d` (the pages), both commits of this repo. The 12 changed constant pages and `constants.json` show upstream's last-listed rows at one commit. They do not say best or proved. `reverify.yml` run 51416574189 and `page-check.yml` run 51416574269 passed on `20f9b06d`; all 165 changed public files were fetched live and matched it. Issue `#97` is closed by hand.

**Checked before the push.** A second reader, without the first reader's notes, opened all 11 cited sources: each supports the value, 17a's by rounding up, and none is UNREAD. All 67 local steps passed. No proof, certificate or verifier was run.

**What the outside review changed** (Codex round 1, three wording findings). A README timing phrase was narrowed. One sentence in upstream's own 102a row overstates what one checker covers; we copy it word for word, and it is noted on `A-47` (the depth audit). The third is `A-138`, below.

**The one thing to carry: `A-138` (the newer-papers sentence).** 140 live pages say "we read each one" of papers that were mostly searched, not read. The 2026-12-23 search (33 papers, 151 constants, no stronger bound found) was therefore left out of the push and is held on the local branch `hold/w17-search-2026-12-23`. That branch is not to be pushed: its commit message carries the same overclaim. The new wording needs an outside check and David's yes. Card `bb49f005` asks David, with the old and new sentences side by side. The outside check was requested and had not run when this was committed. Next read 2026-12-26.

**Update, same day: `A-138` is closed and live.** David approved the new wording on card `bb49f005`. It shipped in `97228de5`, a commit of this repo, with the 2026-12-23 search. An outside check of that exact commit found no false sentence on the pages. `reverify.yml` run 51433832170 and `page-check.yml` run 51433832093 passed on it. All 151 constant pages were fetched live: every one matches the commit, and none says we read each paper. The check's four other findings are on `A-139` (inputs the newer-papers store should refuse, 2026-12-30). The paragraph above is the state before that.

**Ledger changes.** `W-20` (the open pull request ceiling) closed: 43 open, and under 120 at every committed read for over a month. `A-115` (names in the feeds) moved to 2027-01-06 with a longer read limit. `W-17` (newer papers on the constants) next runs 2026-12-30, and `A-81` (newer papers on Ramsey numbers) 2027-01-06; the `A-81` run covered 246 papers and has one candidate, details in tmp. New rows: `A-136` (`constants.json` does not explain the asterisk, 2026-12-29), `A-137` (what the page says about the `A-81` run, 2026-12-26), `A-138` (2026-12-26).

**Hygiene draft:** 14 lines, 14 accepted, 0 amended, 0 rejected. The `A-110` read that had timed out was rerun and finished (exit 0, no outside reports). Its six READ-MUTATED lines name files this session was changing at the time. Wait-justification: "RESULT: PASS — 3 of 160 row(s) carry `waitJustification`; 0 warn / 0 info (exit 0)". Engineering zero: "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable (exit 0)".

**Findings, one judgment.** The refresh was the alarm working on numeric updates that check out against their sources, not a record-facing catch. The day's defects were in our own sentences, so it reads as instrument-facing. The 102a wording is a small citation-quality note on upstream's row, found while reading its source; no number disagreed.

**Encounter:** blind (`A-127`, no instrument sees a reader of a page or of `constants.json`). The outcome stays open.
