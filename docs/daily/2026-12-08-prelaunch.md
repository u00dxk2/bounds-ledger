---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-08
lifecycle_stage: launched
last_deploy: "e587ac8 (as of 2026-12-08 P1; page-check.yml GREEN and reverify.yml RED at e587ac8, the red being the drift alarm, issue #73; no Render service)"
on_hold_items: 2
top_action_today: the seven constant pages whose bounds upstream changed on 7-8 December show the new values with the right dates
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-08

## BLUF

The seven constant pages whose bounds upstream changed overnight (1a, 3a, 3c, 84b, 90a, 91a, 98a) now show the new values, each marked as changed on 8 December.

## What changed

### P3 result

- Drift cycle (issue #73, closed by hand with a comment naming `ccfa99d`): `ccfa99d` moves the mirror to upstream's `924b677` (an upstream sha; it does not exist in this repo), and `fad1b47` is the second render. 12 mirrored files changed, no constant was added, and 8 generated pins changed their expected text: 7 carry a new last-listed value, and 19a's text changed with its value unchanged (a diff of `ledger/claims.json`, `e587ac8` against `ccfa99d`). <!-- pragma: allowlist sha -->
- `A-47` (the depth-audit sentence): `7224426` makes the audited pages say "N row(s) drawn by position still match the current table" in both branches. `783ce49` and `299aec9` put the stored corpus size in the past tense ("named a source when the corpus was counted on 2026-10-29"), fix the comment above the count, re-point the 1a entry the resnap moved (`A-47-0025`, line 45 to 46), and add the README catch row for this cycle. Across `c/*.html` the old wording went from 55 pages to 0 and the new from 0 to 55. On 1a the figure reads 92 (79 read, 13 unread).
- Red-arms: five mutations (two branches of the sentence, the dated denominator, the undated denominator, the no-corpus unread count), each `--selftest` exit 1 on its named assertion, the file restored byte for byte each time.
- Gate: `npm run verify` at `c3abd5b`, exit 0, every leg run. `299aec9` is the same tree with only its commit message amended (tree `e4d61759` before and after). Pushed `e587ac8..299aec9`; CI `reverify.yml` and `page-check.yml` both green on `299aec9`. Pages built `299aec9` (builds API, 18:23:51Z). Live fetch of `c/1a.html`, `c/3a.html`, `c/3c.html`, `c/84b.html`, `c/90a.html`, `c/91a.html` and `c/98a.html`: each carries its new value and the "value changed 2026-12-08" label.
- Codex: three read-only rounds (high effort, banner workdir checked each time). Round 1 on `7224426`: 3 findings fixed in `783ce49`, 1 body sentence refuted (corrected in `783ce49`'s body). Round 2 on `783ce49`: 1 MEDIUM and 2 LOW fixed in `299aec9`, 1 LOW carried to `A-47`. Round 3 on `c3abd5b`: 1 HIGH, a sentence in that commit's own body that paraphrased a note marked local. Fixed by amending the unpushed message before the push; 1 LOW carried to `A-47`. Private-content verdict on every pushed body: clear.

<!-- findings:begin -->
- `README.md:114`, written on an earlier day, describes a defect in an upstream row (in the `b190611` catch row). Round 3 flagged it as outward content of the same class as the `3cd51c8` body, which David ruled to leave (card `5ade6a8e`, that commit only). Not changed today; raised in the P3 post for the orchestrator.
<!-- findings:end -->

### P1 selection packet

- **Outcome:** a reader about to cite one of seven constants (1a, 3a, 3c, 84b, 90a, 91a, 98a) sees the bound upstream listed on 7-8 December, with a "changed" date that says when, instead of yesterday's value. In the reader's words (`docs/evangelism-bar.md`): "I cited a bound and a referee told me it had been improved. I had no way to know." Item: the drift cycle for issue #73 (the steward cadence), with `A-47`'s one-sentence copy correction beside it.
- **Evidence:**
  - OBSERVED · `node scripts/reverify.mjs --check` (exit 1, `tmp/reverify-check-1208.txt`; snapshot `82efea5` → live `924b677`, both upstream shas; neither is a commit of this repo) · 12 `CHANGED` lines: upstream's README and 11 constant files (19a, 1a, 1d, 21b, 21c, 3a, 3c, 84b, 90a, 91a, 98a). Seven README rows carry a new asterisked bound; 1d, 19a, 21b and 21c change notes and references only. <!-- pragma: allowlist sha -->
  - OBSERVED · compare API (`gh api repos/teorth/optimizationproblems/compare/82efea5…main`), read at P1 · 24 commits ahead (`total_commits` 24, an uncapped count), oldest 2026-12-07T10:41:26Z, newest 2026-12-08T09:08:35Z. Nothing was pushed in the following six and a half hours, so the burst rule allows resolving once, at `924b677`. <!-- pragma: allowlist sha -->
  - OBSERVED · five read-only helpers read the cited source of each added or changed row (`tmp/drift-verify-2026-12-08.md`, local) · 36 claims: 35 SUPPORTED, 0 NOT SUPPORTED, 1 UNRESOLVED (a source that did not load, on a row whose bound did not move). The source cited for each new bound value was read, and each value agrees with it. Hashes: 11 recomputed, 11 match, 1 not run (the file did not load). Each verdict names a positive-control token from the same fetch.
  - OBSERVED · `node C:/dev/skylark/skylark-site/scripts/check-ci-status.mjs --workflow reverify.yml` (exit 3, RED at `e587ac8`): the scheduled run's two drift steps failed (adopted surface, ledger claims). `--workflow page-check.yml` exit 0, GREEN.
  - OBSERVED · `npm run reports` (exit 0, `tmp/reports-1208.txt`) · 0 outside arrivals of 61 raw issues; parts reconcile (61 ours + 0 + 0). This is the bar's metric; it stays at 0.
  - positive control: the same `npm run reports` run fetched 61 issues and classified every one of them (all 61 ours), so its 0 comes from a probe that sees issues. The helpers' 0 NOT SUPPORTED stands beside 35 SUPPORTED verdicts, each naming a token found in the fetch.
  - OBSERVED · `scripts/render-constant-pages.mjs:1096` and `:1112` · the audited pages' ledger-wide sentence ("Across this whole ledger N row(s) have been drawn by position") counts only draws that are not stale (`!isStale(a)`), so it is a count of draws that still match the current table, not of every draw (`A-47`'s 2026-12-07 note, from Codex r1 on `cfca170`: 92 against 102 that day).
  - HYPOTHESIS · that readers use a page's "changed" date when deciding whether to cite. No reader is measured (the page carries no analytics; card 9a0b579e keeps it that way).
  - MISSING · page readership: nothing measures it.
- **Permission:** the drift cycle is the steward cadence (CLAUDE.md, "drift cycle if red") and needs no card; the copy fix is a renderer change on our own page. Both are public on push, so each gets the read-only Codex round, and the commit body gets a claims pass BEFORE the push (12-07's lesson: a note marked local stays out of every commit body). No row is parked; no card is open on either.
- **Next action:** deliver built value (the refreshed mirror), then improve (the sentence). First P3 step, in order: (1) `npm run resnap`, commit, then the second `render-site.mjs` and `render-constant-pages.mjs` after that commit, then each `verify:steps` leg after `check:drift` on its own; (2) `A-47`'s sentence → "N drawn row(s) still match the current table", with a selftest red-armed against the old wording; (3) `A-121` part 2 if time remains (due 12-13). Close #73 by hand with a comment naming the resolving sha.

  ```
  npm run resnap
  ```

- **Acceptance:** `reverify --check` exits 0 at the new snapshot; `npm run check` legs exit 0 after the second render (each leg run on its own); the live `c/1a.html`, `c/3a.html`, `c/3c.html`, `c/84b.html`, `c/90a.html`, `c/91a.html` and `c/98a.html` carry the new pinned values after the Pages build; the audited pages say "still match the current table", and the selftest goes red when the old wording is restored.
- **Delivery and encounter checks:** after the push, the builds API shows a row for the push tip, and each of the seven pages is fetched live and grepped for its new value. Encounter: no page analytics exist, so it stays unmeasured. The event that would show it is an outside issue filed through one of these rows' report links, readable at N = 1 through `npm run reports`.
- **USER-FACING: yes.** Paths: `ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `ledger/open-pull-requests.json`, `README.md` (state block and catch table), `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`; for the sentence, `scripts/render-constant-pages.mjs` and the re-rendered audited `c/*.html`.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice: 1 — `A-119` (history-sweep output can still print a secret; due 2026-12-08, its read `node C:/dev/skylark/bounds-ledger/scripts/history-sweep.mjs --selftest`, never run). From the morning snapshot `tmp/due-gates-snapshot.json` ("1 gate(s) due on/before 2026-12-08").
  - (b) owed child rows: none — read the orchestrator ledger index (kickoff: 0 of 865 owner-stamped rows name this lane).
  - (c) state reads marked CROSSED: none marked CROSSED in the kickoff. HEAD CI for `reverify.yml` is RED (live read above, matching the kickoff); the red is the drift alarm, resolved by the drift cycle.

### Section 0

- Primer: `docs/cold-starts/2026-12-07.md` (written yesterday; today's absent, as expected). Banner followed; it agrees with the kickoff.
- Listener: SSE alive (hello 2026-12-08T15:22:19Z), idle wake armed by tool call, waker ranks 1-3 running. Posted as status `96fe471a`.
- Codex: GREEN (the kickoff's machine-level probe, 2026-12-08T15:30:51Z).
- CI: `reverify.yml` RED at `e587ac8` (drift alarm, issue #73); `page-check.yml` GREEN. Deployed-sha drift: not applicable; this is a Pages lane with no Render service, so the fleet read sweeps nothing for it (neither a stop nor a pass).
- Harness: running 2.1.339 · fleet UNIFORM (28 of 29 panes read) · installed 2.1.339 (SAME).
- Cycle rotation: no product-love cycle picks this lane today (exit 0).
- Yesterday's recommendations: (1) P3 drift cycle, `A-123`, `A-121` part 1, one Codex round: executed (`3cd51c8`, `b882463`, `cfca170`, pushed to `5df4754`). (2) Revenue, no step: carried; answered below.
- Recurring finding from 12-07, bearing on today: "a sentence stating more than its record supports". Today's burst window is the compare API's uncapped count, not a capped listing.

## Inputs (controllable)

- The drift cycle and the copy correction, above.

## Outputs (lagging)

- Outside arrivals (`A-59`, G-4's indicator): 0 of 61 raw issues today. Positive control: 61 issues read and all 61 classified.

## Recommendation

- P3, in order: resnap and the second render pair, then the `A-47` sentence with its red-arm, then a Codex round on the code and a claims pass on the commit bodies before the push.
- Revenue: no step this session. Nothing here charges anyone, and the reader count the last answer waited on still does not exist: `A-59`'s read today is 0 outside arrivals, and tomorrow's read (12-09) counts GitHub issues, not page readers. So it cannot give one. Positive control: that read returned 61 issues, so it works; it just measures issues, not readers.

## On hold pending data

- `A-59` — outside arrivals, readable at N = 1.
- `A-122` — the PostHog parity read, 2026-12-09.

## State Appendix

- Written at P1; the close rewrites this section from live commands.
- At P1: HEAD `e587ac8`, `git status` clean apart from untracked `tmp/`; issue #73 open.
- At P3: pushed `e587ac8..299aec9`; issue #73 closed by hand; Pages build row for `299aec9` (18:23:51Z); CI green on `299aec9` for both workflows.

### Close

- ACTION: COMPLETED · item issue-73 (drift cycle) with `A-47` · P3 75d4fd0c. The acceptance condition met with its evidence in the P3 result above: `reverify --check` exit 0 at the new snapshot, every `verify:steps` leg exit 0 at `c3abd5b` (same tree as `299aec9`), a live fetch of the seven pages from the `299aec9` Pages build, and the selftest red when the old wording is restored.
- Since the P3 post: the manager review read COMPLETED and found every pushed commit body clear of the local notes. `README.md:114` stays with the orchestrator, not edited.
- Hygiene draft: 1 line, 1 accepted · 0 amended · 0 rejected. `A-119` re-dated to 2026-12-10 (both clocks), its read re-pointed to `git -C C:/dev/skylark/bounds-ledger log --oneline --grep=A-119 a1ae6db..HEAD -- scripts/history-sweep.mjs` (empty today; positive control: the same command shape with `--grep=A-47` over `scripts/render-constant-pages.mjs` printed 3 commits). The note went through `--note-file` with the drafted text. READ-MUTATED: none. Wait-justification: "RESULT: PASS — 3 of 147 row(s) carry `waitJustification`; 0 warn / 0 info". Engineering zero: "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable".
- Ledger delta: `A-47` note (the sentence shipped; three LOW items carried; the 11 CHANGED entries still its call on 12-10); `A-121` note (parts 2-3 not started, still due 2026-12-13); `A-119` re-dated and re-pointed; `continuity/read-outputs/A-119.txt` (the helper's `--run` sidecar); `continuity/depth-audit.json` re-point of `A-47-0025` already pushed in `299aec9`.
- Due gates: `check-due-gates-dispositioned.mjs` "RESULT: PASS (exit 0)", snapshot CURRENT (taken 2026-12-08), `A-119` re-dated.
- Receipt: P3's line stands; no bracket changed.
- Pending reads: `A-122` 2026-12-09; `A-59` 2026-12-09; `A-119` and `A-47` 2026-12-10; `A-121` 2026-12-13; `A-78` 2026-12-14.
- Dependabot open alerts, `gh api repos/u00dxk2/bounds-ledger/dependabot/alerts?state=open --jq length`: 0. No Sentry project is registered for this lane.
