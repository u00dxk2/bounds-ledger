---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-11-30
lifecycle_stage: launched
last_deploy: "49f2f24 (as of 2026-11-30 P1; reverify.yml RED at HEAD on the scheduled drift run and the 11-29 push run, page-check.yml GREEN; GitHub Pages; no Render service)"
on_hold_items: 0
top_action_today: bring the public page level with upstream's second 2026-11-29 editing burst (11 mirrored files, one moved last-listed row), resolved once at a settled upstream sha
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-11-30

## BLUF

The source we watch kept changing after yesterday's update, so our page is behind it again on eleven files, and one of the rows the page shows has a new wording. Today's work is to check those changes against their sources and bring the page level once.

## What changed

### P1 selection packet

- **Outcome:** the public page and every constant page agree with upstream again, at one settled upstream sha: the moved 94a last-listed row shows its new text with its date, and the ten changed constant files and the README are mirrored byte for byte. Item: `A-2` (the standing drift-resolution log), drift issues #56, #57 and #58 (one upstream burst, three alarms).
- **The user problem, in the user's words** (`docs/evangelism-bar.md`): "I cited a bound and a referee told me it had been improved. I had no way to know." Until the mirror is resolved, a reader who opens 94a gets the old row under a date that no longer describes it, and the ten other changed files sit unmirrored, so the page cannot tell anyone whether a row in them moved.
- **Evidence:**
  - OBSERVED · scheduled `reverify.yml` run 46390380316 at `49f2f24`, 2026-11-30T09:25Z · "11 file(s) drifted" and "272 claim(s): 269 hold, 1 broken/unreachable, 2 unverified (manual)", the one being `BROKEN pin:94a:U` · filed issue #58. The 11-29 push runs at `7bfe68e` (46303337284) and `49f2f24` (46305579373) failed the same two steps on the same burst, which filed #56 and #57; the push run at `dc4971b` was green, so the code did not break and the source moved.
  - OBSERVED · `node scripts/reverify.mjs --check` locally, 2026-11-30 P1 · "Snapshot: `6c948db` · Live: `9044cca`" (both upstream shas; neither exists in this repo) · 11 CHANGED, counted with `Select-String -Pattern '^CHANGED '` over `tmp/p1-reverify-check.txt`: README.md and constants 12a, 1b, 3a, 47a, 49a, 59a, 5b, 7b, 94a, 9a; 0 ADDED, 0 REMOVED; exit 1. <!-- pragma: allowlist sha -->
  - OBSERVED · `node scripts/check-claims.mjs` locally, same session · "272 claim(s): 269 hold, 1 broken/unreachable, 2 unverified (manual)", exit 1; the one is `BROKEN pin:94a:U`, none UNREACHABLE. Hand claims C-1 to C-14 all hold or are manual.
  - OBSERVED · upstream has settled · `gh api repos/teorth/optimizationproblems/commits?since=2026-11-29T00:00:00Z` lists the last commit at 2026-11-30T02:18:46Z (`9044cca`, "Merge pull request #477"), more than 13 hours before this read at 15:50Z. Under the burst rule (CLAUDE.md, "resolve once and stop"), one resolution to that tip covers all three issues. <!-- pragma: allowlist sha -->
  - HYPOTHESIS · ten constant files changed but only one last-listed row moved, so most of the edits sit in rows above the last one, in notes, or in references (the commit titles name consolidations, a triage script fixing "two cells", and a 1b improvement). The 1b and 7b titles name improved bounds; why neither moved its last-listed row is the first thing prep reads, because a record that improved while our pin held would mean the page's row is not the one a citer wants.
  - OBSERVED · `npm run traffic`, 2026-11-30 P1 · "9 unique REPO viewer(s), 208 unique cloner(s)" in the trailing 14 days. Limit: repo views on github.com only; the published page has no analytics.
  - MISSING · any count of Pages visits to 94a or the other changed constant pages (no analytics, `A-59`).
- **Permission:** `A-2` is open, owner bounds-ledger, and the board holds no card for this lane (`answered-cards.mjs`: "3989 terminal card(s) hidden" by its window, so the board was read). Resolving drift is the lane's standing cadence (CLAUDE.md, snapshot-on-drift discipline): verify against primary sources, then `npm run resnap` and commit deliberately. Every push publishes (Pages), so any hand-written sentence that ships gets a cross-family claims pass before push (AGENTS.md, Hard invariants; portable rule 6). No upstream contact.
- **Next action:** deliver built value (keep the watch true). While held: read the 94a row and the 1b and 7b changes against the sources they cite, with a positive control from the same fetch, and explain why 1b and 7b did not move a pin. No commit until the manager's review. In P3: confirm the tip has not moved, `npm run resnap` once to it, commit, the second `render-site` and `render-constant-pages`, push, close #56, #57 and #58 by hand naming the resolving sha.
  ```
  gh api repos/teorth/optimizationproblems/commits?per_page=1 --jq ".[0].sha,.[0].commit.committer.date"
  ```
- **Acceptance condition:** at the resolved upstream sha, `node scripts/reverify.mjs --check` prints "No drift" and `node scripts/check-claims.mjs` prints 0 broken/unreachable; `render-site --check` and `render-constant-pages --check` pass after the second render (0 "date unknown" on the 94a row); `reverify.yml` and `page-check.yml` green on the final pushed commit; a Pages build row for the push tip and a live GET of `c/94a.html` showing the new row; issues #56 to #58 closed by hand with a comment naming the resolving sha.
- **Delivery and encounter checks:** delivery, a Pages build row for the push tip (`gh api repos/u00dxk2/bounds-ledger/pages/builds`) and a live GET of the index and `c/94a.html` after it, in P3. Encounter: at about 9 repo viewers a fortnight nothing can read who opens 94a; the event that would show it is an outside per-row "looks wrong?" issue, counted by `npm run reports`, readable at N = 1.
- **Revenue:** what would make a stranger pay is a watch that is reliably on time. Yesterday's step (resolving a 64-file burst within the day) produced a page that was level at `dc4971b` for about forty minutes before upstream's next push; today's step is the same promise kept again, and the next step toward revenue is still `A-108`'s 2026-12-02 read, whose own-views question gets settled before that date so its answer can tell a view from an outsider.
- **A prior retro finding that bears on today:** "a sentence stating more than its record supports", three Codex rounds running on 11-29. Today's only likely hand sentence is the drift-cycle log line and the issue-close comments; write them narrow first (what moved, at which sha, read against what).
- `USER-FACING: yes`. Paths: `ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`, `README.md` (state block), `ledger/open-pull-requests.json`, and if the renderers ask, `scripts/lib/plain-titles.mjs` and `ledger/openai-math-map.json`.
- `HYGIENE INPUTS`:
  - (a) due rows not bearing on the choice: 2. `G-4` (expectedSignalBy 2026-11-30; its instrument read plus `note8`, upstream issue #348 meeting `closeWhen` as worded but not its intent: propose, do not apply) and `A-78` (expectedSignalBy 2026-11-30; screen 89d and 91a to 95a against the map, or re-date with the reason). Read: dated gates due today, `check-due-gates-dispositioned.mjs --snapshot`, PASS, "listed: 2 of 2 due id(s)".
  - (b) owed child rows: none. Read: rows owed to you in skylark-site's ledger, 0 of 855.
  - (c) state reads marked CROSSED: none. Read: the kickoff's state block (stale-actionable 2 of 35, not marked crossed; missingLinkedCommits nothing swept, 0 of 0). HEAD CI RED is today's selected item, not a hygiene input.

### P1 prep: the changed rows read against upstream's tip (held, nothing committed)

One read-only helper (Opus) diffed each changed file's bounds tables, our mirror against upstream's tip copies fetched with `gh api`, and read 94a's cited source. Tags: REPRODUCED (recomputed or re-run), SUPPLIED (the source states it), STATIC (read only).

Rewritten at P3 to claim less, after two Codex rounds found sentences here stating more than the record supports. This P1 account records a helper comparing bounds tables against files fetched for upstream `9044cca` (an upstream sha) and reading 94a's cited source. `git diff 49f2f24 0a1de52 -- ledger/teorth-optimizationproblems/` independently shows the differences between the two committed mirrors. <!-- pragma: allowlist sha -->

- **The 1b and 7b hypothesis is refuted.** The old 1b upper, 1b lower and 7b upper pin strings were still present after upstream added rows below them, so the presence check (`holds()`, `scripts/check-claims.mjs:44-47`) still passed them. The 7b lower row is unchanged.
- **Eleven pins were in that state:** 1b:U, 1b:L, 7b:U, 12a:U, 12a:L, 47a:U, 47a:L, 49a:L, 5b:U, 5b:L, 9a:L. The old `94a:U` string was the only one the check failed. The presence check's header names this blind class (`scripts/check-claims.mjs:30-43`); the mirror check reported changes in all 11 files. The resnap re-pointed the eleven pins.
- **94a:** the displayed value `$1.570479158429$*` is unchanged; the row's text changed. The mirrored row supplies the Lean formalization claim. This P1 account records a source inspection without a Lean build.
- **Bound cells:** in the ten changed constant files, no existing bound cell changed. The mirrored README's summary table changed nine rows (1b, 5b, 7b, 9, 10a, 12, 20a, 47, 49).
- **Not read:** the mathematics of any newly added row against its own source.

## Recommendation

- [A, today's outcome] Resolve the second 2026-11-29 burst once, at upstream `9044cca` (an upstream sha; it does not exist in this repo) unless the tip moves before P3, and close #56 to #58 by hand. <!-- pragma: allowlist sha -->

## On hold pending data

- none.

## State Appendix

As of 2026-11-30 P1 (MT), from live commands:

- HEAD `49f2f24` = `origin/main` (`git rev-parse HEAD origin/main`). Working tree: one modified file, `continuity/traffic.json`, written by today's `npm run traffic`.
- `check-ci-status.mjs --workflow reverify.yml`: RED, exit 3, "2 completed run(s) for HEAD did not succeed" (the scheduled drift run and the 11-29 push run, above).
- `check-ci-status.mjs --workflow page-check.yml`: GREEN, exit 0, "1 completed non-scheduled success(es) for HEAD, 0 failures, 0 pending".
- Deployed-sha drift: this lane has no Render service; GitHub Pages only, so nothing of ours is swept.
- `check-due-gates-dispositioned.mjs --snapshot`: 2 rows due on or before 2026-11-30 (`A-78`, `G-4`), PASS; "0 of 2 due" unread.
- `check-cycle-rotation.mjs --lane bounds-ledger`: "no product-love cycle picks this lane today", exit 0.
- `answered-cards.mjs --project bounds-ledger`: no cards for this lane.
- Harness: running 2.1.332 · fleet UNIFORM · installed 2.1.332 (SAME).
- Codex: GREEN (the kickoff's machine probe, 2026-11-30T15:29:14Z).
- Listener: SSE alive (hello 2026-11-30T15:26:36Z), loop armed by tool call.
- Recs yesterday (`docs/daily/2026-11-29-prelaunch.md`): A executed (`97944af..dc4971b`, the burst resolved at upstream `6c948db`, an upstream sha); B carrying today as hygiene input (a), G-4's `note8`. <!-- pragma: allowlist sha -->

### Close

ACTION: COMPLETED · item `A-2` (the drift log), issues #56, #57, #58 · P3 `44943f1e`. The acceptance in force was the P1 packet's, approved by the manager as written; the manager's P3 review read it COMPLETED with no defects. At `0a1de52`, `reverify.mjs --check` printed "No drift. 130 files match upstream" and `check-claims.mjs` "272 claim(s): 270 hold, 0 broken/unreachable, 2 unverified (manual)"; `render-site --check` and `check:pages` passed after the second render (`6194b03`); `reverify.yml` and `page-check.yml` green on `b0bcbbd`; Pages build `b0bcbbd` built; a live GET of `c/94a.html` was byte-equal to the commit; #56 to #58 closed by hand.

- **State since the P3 post:** none of the shipped state moved. HEAD and `origin/main` were `b0bcbbd` until this close's commit.
- **Ledger delta** (`continuity-edit.mjs`, each exit 0): `A-2` (the drift log) gains two notes: today's cycle, and the refuted P1 hypothesis, naming `A-11` (closed 2026-08-11, "BC-2 accepted as a documented blind class") as the owner of the presence check's blind class, and saying the 94a label's 2026-11-30 is the MT day of this ledger's commit, not upstream's 2026-11-29 edit. `G-4` (the Tier-0 goal) re-dated to 2026-12-14 with today's read and the closeWhen proposal recorded as NOT applied. `A-78` (the OpenAI math map) re-dated to 2026-12-07 on both of its clocks, the six-constant screen still owed.
- **Hygiene draft:** 2 lines, 0 accepted · 2 amended · 0 rejected. `G-4` amended: the drafted `--extend` plus a note carrying the closeWhen proposal, so it survives `tmp/`. `A-78` amended: the drafted `--extend` plus `--set nextCheckDate`, because the row carries two clocks. READ-MUTATED, quoted: "READ-MUTATED G-4 README.md — NOT named in the readCommand: may be the lane's own concurrent P3 edit; lane checks" (and the same for `ledger/claims.json`, the mirrored README, `manifest.json` and ten mirrored constant files). These are this lane's own resnap, run while the helper read; HEAD did not move in that window. Its two checks: `check-wait-justification` "RESULT: PASS — 3 of 140 row(s) carry `waitJustification`; 0 warn / 0 info (exit 0)"; `check-engineering-zero --project bounds-ledger` "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable".
- **Due-gate verify** (`check-due-gates-dispositioned.mjs`, no flag): "snapshot CURRENT: taken today (2026-11-30)", "RESULT: PASS (exit 0)".
- **Pending reads:** the scheduled `reverify.yml` run on 2026-12-01 (09:17 UTC cron), the first scheduled read at this resolution; `A-108` (the change feed) outcome read, its Codex read of `063afbc..0fe74d5`, `A-112` and `A-116` on 2026-12-02; `A-2`, `A-47`, `A-77` on 2026-12-03; `A-78` on 2026-12-07; `G-4` on 2026-12-14.
- **Findings classification** (one sentence of judgment, never a counter): today's window holds no record-facing catch, since the drift alarm fired on an upstream update that checks out (the alarm working), the P1 hypothesis that a better record might sit above a held pin was refuted, and every finding made was about our own text (three Codex rounds on sentences stating more than their record supports), which makes 5 consecutive instrument-facing days; of the twelve changed generated pins, eleven moved to a row with a different number and one (`94a:U`) was byte-only; the standing prediction (the next record-facing catch will be a citation-quality defect in a mirrored upstream entry, found by a human reading the cited source in the depth audit, `A-47`, not by any alarm) is neither met nor falsified today.
- **Observed, not fixed:** yesterday's committed report `docs/daily/2026-11-29-prelaunch.md` ends with two stray lines of tool markup (lines 127 and 128). Left as is under the rule against retro-editing historical reports.
- **Receipt:** P3's line stands unchanged (exposure still blind, `A-59`; outcome still open).
