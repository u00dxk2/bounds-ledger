---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-01
lifecycle_stage: launched
last_deploy: "0b60302 (as of 2026-12-01 P1; reverify.yml RED at HEAD on the scheduled drift run, page-check.yml GREEN; GitHub Pages; no Render service)"
on_hold_items: 0
top_action_today: bring the public page level with upstream's 2026-11-30 merge batch (12 changed files and one new constant, 4c), resolved once at a settled upstream sha
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-01

## BLUF

The source we watch changed again overnight: twelve pages moved and one new constant was added, so our public page is behind it. On three rows the only change is that the source no longer marks the bound as unconfirmed. Today's work is to check those changes and bring the page level once.

## What changed

### P1 selection packet

- **Outcome:** the public page and every constant page agree with upstream again, at one settled upstream sha: the three last-listed rows whose asterisk upstream dropped (1a upper, 70a lower, 89c lower) show their new text, the new constant 4c has its own page and index row, and the other changed files are mirrored byte for byte. Item: `A-2` (the standing drift-resolution log), drift issue #59.
- **The user problem, in the user's words** (`docs/evangelism-bar.md`): "I cited a bound and a referee told me it had been improved. I had no way to know." Until the mirror is resolved, a reader of `c/70a.html` or `c/89c.html` sees an asterisk upstream has removed, and 4c is missing from the page.
- **Evidence:**
  - OBSERVED · scheduled `reverify.yml` run 46616698796 at `0b60302`, 2026-12-01T09:27Z, conclusion failure · "272 claim(s): 267 hold, 3 broken/unreachable, 2 unverified (manual)" in its log, the three being `BROKEN pin:1a:U`, `pin:70a:L`, `pin:89c:L` · filed issue #59. This was the first scheduled read after the 2026-11-30 resolution; the push runs at `b0bcbbd`, `99fe509` and `0b60302` were green, so the code did not break and the source moved.
  - OBSERVED · `node scripts/reverify.mjs --check` locally, 2026-12-01 P1 · "Snapshot: `9044cca` · Live: `8a8e5dc`" (both upstream shas; neither exists in this repo) · 12 CHANGED (README.md and constants 17a, 1a, 1b, 1c, 1d, 45a, 49a, 70a, 81a, 89c, 9a) and 1 ADDED (`constants/4c.md`), 0 REMOVED; exit 1; output in `tmp/p1-reverify-check-1201.txt`. <!-- pragma: allowlist sha -->
  - OBSERVED · `node scripts/check-claims.mjs` locally, same session · "272 claim(s): 267 hold, 3 broken/unreachable, 2 unverified (manual)", exit 1; the same three BROKEN, none UNREACHABLE.
  - OBSERVED · upstream has settled · `gh api repos/teorth/optimizationproblems/commits?since=2026-11-30T00:00:00Z` lists the newest commit at 2026-12-01T02:22:19Z (`8a8e5dc`, "81a: record PT's published 2.288490, and the check of #487"), about 13 hours before this read. One resolution to that tip covers issue #59. <!-- pragma: allowlist sha -->
  - OBSERVED · a read-only helper (Opus) diffed each of the 13 files, our mirror against copies fetched from raw.githubusercontent.com pinned at `8a8e5dc` (an upstream sha), all HTTP 200, all LF. I re-checked its central claim with a regex over the fetched files: each of the three broken pins' rows is still last in its table with the same value, and only the trailing `*` is gone. Detail in "P1 prep" below. <!-- pragma: allowlist sha -->
  - OBSERVED · `npm run traffic`, 2026-12-01 P1 · "11 unique REPO viewer(s), 182 unique cloner(s)" in the trailing 14 days. Limit: repo views on github.com only; the published page has no analytics.
  - MISSING · any count of Pages visits to the changed constant pages (no analytics, `A-59`).
- **Permission:** `A-2` is open, owner bounds-ledger; `answered-cards.mjs` shows 0 cards for this lane and 4 portfolio-wide riders, none about the drift cycle. Resolving drift is the lane's standing cadence (CLAUDE.md, snapshot-on-drift discipline): verify against primary sources, then `npm run resnap`, commit deliberately. Every push publishes (Pages), so any hand-written sentence that ships gets a cross-family claims pass before push (AGENTS.md, Hard invariants; portable rule 6). No upstream contact.
- **Next action:** deliver built value (keep the watch true). No commit until the manager's review. In P3: confirm the tip has not moved, `npm run resnap` once to it, commit, the second `render-site` and `render-constant-pages`, push, close #59 by hand naming the resolving sha.
  ```
  gh api repos/teorth/optimizationproblems/commits?per_page=1 --jq ".[0].sha,.[0].commit.committer.date"
  ```
- **Acceptance condition:** at the resolved upstream sha, `node scripts/reverify.mjs --check` prints "No drift" and `node scripts/check-claims.mjs` prints 0 broken/unreachable; `render-site --check` and `render-constant-pages --check` pass after the second render, with 0 "date unknown"; `grep -c '<tr id=' index.html` prints 130 (129 plus 4c); `reverify.yml` and `page-check.yml` green on the final pushed commit; a Pages build row for the push tip; live GETs of `c/70a.html` and `c/4c.html` equal to the commit; issue #59 closed by hand with a comment naming the resolving sha.
- **Delivery and encounter checks:** delivery, the Pages builds API and live GETs of the index, `c/70a.html` and `c/4c.html`, in P3. Encounter: at about 11 repo viewers a fortnight nothing can read who opens these pages; the event that would show it is an outside per-row "looks wrong?" issue, counted by `npm run reports`, readable at N = 1.
- **Revenue:** what would make a stranger pay is a watch that is reliably on time. Yesterday's step, resolving the second 2026-11-29 burst within the day, produced a page whose pushes were green at `99fe509` and `0b60302`; this morning's scheduled run shows upstream merged its next batch overnight, so today repeats that promise. The next step toward revenue is new: settle `A-108`'s own-views question before its 2026-12-02 read. Proposed test for P3 (not run in P1): one signed-in owner view of a repo path nobody else would open, then see whether it appears in `traffic/popular/paths`. Its limit: that endpoint lists only the top 10 paths, so a single view can be crowded out, and an absence would settle nothing.
- **A prior retro finding that bears on today:** "a sentence stating more than its record supports", three Codex rounds running on 11-29 and 11-30. Today's hand sentences are the drift-cycle log line, the issue-close comment and this report; written from the mirror diff, with anything read outside the repo attributed to its fetch.
- `USER-FACING: yes`. Paths: `ledger/teorth-optimizationproblems/**` (including the new `constants/4c.md`), `ledger/claims.json`, `index.html`, `c/*.html`, `c/*.xml` (including new `c/4c.html` and `c/4c.xml`), `changes.xml`, `README.md` (state block), `ledger/open-pull-requests.json`, and `ledger/openai-math-map.json` if the renderers ask.
- `HYGIENE INPUTS`:
  - (a) due rows not bearing on the choice: 1. `A-81` (the newer-result watcher for the Small Ramsey Numbers area; expectedSignalBy 2026-12-01; its readCommand is `node scripts/arxiv-watch.mjs --check`, after `--fetch` and a reading of every listed paper; last run 2026-11-16, exit 2, UNREADABLE because that day's papers.json did not exist). Read: dated gates due today, `check-due-gates-dispositioned.mjs --snapshot`, PASS, "listed: 1 of 1 due id(s)".
  - (b) owed child rows: none. Read: rows owed to you in skylark-site's ledger, 0 of 860.
  - (c) state reads marked CROSSED: none. Read: the kickoff's state block (stale-actionable 1 of 35, not marked crossed; missingLinkedCommits nothing swept, 0 of 0). HEAD CI RED is today's selected item, not a hygiene input.

### P1 prep: the changed rows read against upstream's tip (held, nothing committed)

From the helper's reading of the 13 files fetched at `8a8e5dc` (an upstream sha), each with its H1 title found in the same fetch as a positive control. Full notes: the session scratchpad (not committed). <!-- pragma: allowlist sha -->

- **The three broken pins are byte-only:** the old last row of 1a (upper, [Kir2026]), 70a (lower, [Pin2026]) and 89c (lower, [Pin2026r3]) is still the last row with the same value cell, minus its asterisk; each comment cell gained a sentence naming further independent checks. No row was added after them and none removed. Upstream's commit titles for two of them: "70a: drop the asterisk on the 1.20194336 finite certificate (two independent replays)" and "89c: drop the asterisk on the 0.000033123924116 lower bound (independent replay on #308)".
- **Rows added after an existing last row** (pins that still pass, the presence-check blind class owned by the closed `A-11`; the resnap re-points them): 17a upper, 1b upper and lower, 1d upper, 9a lower, 45a upper (five rows).
- **Comment cells only:** 1c, 1d and 49a gained a Lean kernel-check sentence and its reference.
- **81a:** a row above the last changed its value (the [PT2018] entry, 2.288513 to 2.288490, per the commit title the published version), and a new row was added at the end.
- **4c, new:** "Behrend constant for three-term progression-free sets"; an upper table of 3 rows and a lower table of 1 row.
- **Listing position is not the record, twice:** in 45a and 17a the newly last-listed upper row is larger than a row above it. Our generated pins assert listing position only (CLAUDE.md), so this is expected and nothing changes; recorded so no one reads those pins as records.
- **Not read:** the mathematics of any added row against its own source. The links in the three byte-only rows resolved when the helper fetched them; the 89c replay comment itself says the step from the finite check to the asymptotic bound was not checked.

<!-- findings:begin -->
### P3 findings (the packet's premise held; two things it did not foresee)

- **The page dated rows with a search that could return a wrong commit.** The second render (`f6cef5c`) relabelled `c/20c.html`'s lower bound "text edited 2026-12-01 — bound unchanged", though 20c was not in the batch: `git log -S` returned the resnap commit for that pin, at which and at whose parent the pin occurs once each. On 2026-11-29 the same search had returned no commit for the same pin. Second appearance of one class, so the search was replaced: `pickaxeLog()` in `scripts/lookup.mjs` now walks the first-parent commits that touch `ledger/claims.json` and compares parsed `expect` values, refusing ("date unknown") on any revision it cannot read as a regular file holding the known shape. Five commits, `866ff60` to `1d6d87e`, after five read-only Codex rounds (four FIX FIRST, each fixed and red-armed against the previous code). Over all 274 claims the 260 generated pins date exactly as before; five hand claims (C-1, C-3 to C-6) were wrongly dated by the old search and now date to `f888ade` (2026-07-23). Round 5's two findings sit in older readers (`claimsVersions()`, `claimsAtParent()`) on histories this repository does not contain; dispositioned PLAUSIBLE, carried to the close as a follow-up row, not a sixth round.
- **A local `npm run check` was owed after adding a constant, and I ran only `npm test`.** The push run of `reverify.yml` on `1d6d87e` failed on `render-state-block --check`: two README sentences said 129 constants where the page renders 130. Run with full history, the same check also found the catch table one cycle behind since 2026-11-30 (`0a1de52`), invisible in CI because its depth-1 checkout prints that leg UNKNOWN. Fixed in `bddd96c` and `e42c633` (a claims pass narrowed two sentences, one of them a standing sentence that over-stated source checking).
<!-- findings:end -->

## Recommendation

- [A, today's outcome] Resolve upstream's 2026-11-30 merge batch once, at `8a8e5dc` (an upstream sha; it does not exist in this repo) unless the tip moves before P3, and close #59 by hand. <!-- pragma: allowlist sha -->

## On hold pending data

- none.

## State Appendix

As of 2026-12-01 P1 (MT), from live commands:

- HEAD `0b60302` = `origin/main` (`git rev-parse HEAD origin/main`). Working tree: one modified file, `continuity/traffic.json`, written by today's `npm run traffic`, plus this report.
- `check-ci-status.mjs --workflow reverify.yml`: RED, exit 3, "1 completed run(s) for HEAD did not succeed" (the scheduled drift run above).
- `check-ci-status.mjs --workflow page-check.yml`: GREEN, exit 0, "1 completed non-scheduled success(es) for HEAD, 0 failures, 0 pending".
- Deployed-sha drift: this lane has no Render service; GitHub Pages only, so nothing of ours is swept.
- `check-due-gates-dispositioned.mjs --snapshot`: 1 row due on or before 2026-12-01 (`A-81`), PASS; "0 of 1 due" unread.
- `check-cycle-rotation.mjs --lane bounds-ledger`: "no product-love cycle picks this lane today", exit 0.
- `answered-cards.mjs --project bounds-ledger`: 0 cards for this lane, 4 portfolio-wide riders, 0 new.
- `grep -c '<tr id=' index.html`: 129.
- Upstream shas in this report are absent here: `git cat-file -t 8a8e5dc` and `git cat-file -t 9044cca` each printed "fatal: Not a valid object name", exit 128. Positive control: `git cat-file -t 0b60302` printed "commit", exit 0, in the same shell. <!-- pragma: allowlist sha -->
- Codex: GREEN (the kickoff's machine probe, 2026-12-01T15:24:49Z).
- Listener: SSE alive (hello 2026-12-01T15:21:42Z), loop armed by tool call.
- Recs yesterday (`docs/daily/2026-11-30-prelaunch.md`): A executed (`0a1de52..b0bcbbd`, the burst resolved at upstream `9044cca`, an upstream sha). <!-- pragma: allowlist sha -->

### Close

ACTION: COMPLETED · item `A-2` (the drift log), issue #59 · P3 `4824060b`. The acceptance in force was the P1 packet's plus the manager's addition (claims pass before push); the manager's P3 review read it COMPLETED with no defects. At `63a6aa3`, `reverify.mjs --check` printed "No drift. 131 files match upstream" and `check-claims.mjs` "274 claim(s): 272 hold, 0 broken/unreachable, 2 unverified (manual)"; `render-state-block --check` exit 0 ("catch table: 24 cycles, and README.md says 24."); `reverify.yml` and `page-check.yml` green on `e42c633`; Pages build `e42c633` built; live GETs of seven changed paths equal to HEAD, 130 index rows, 0 "date unknown"; #59 closed by hand.

- **State since the P3 post:** none of the shipped state moved. HEAD and `origin/main` were `e42c633` until this close's commit.
- **Ledger delta** (`continuity-edit.mjs`, each exit 0): `A-2` (the drift log) gains today's cycle note, claims-passed in Codex rounds 3 to 4 and narrowed as advised. `A-117` minted (open, 2026-12-15): route the feed and label readers of `claims.json` history (`claimsVersions()`, `claimsAtParent()`) through the one regular-file gate, from review round 5's two PLAUSIBLE, pre-existing findings. `A-81` (the Small Ramsey Numbers watcher) re-dated to 2026-12-03 on both clocks.
- **Hygiene draft:** 1 line, 1 accepted · 0 amended · 0 rejected. `A-81`: the drafted `--extend A-81 --new-target 2026-12-03`, run as written; `git diff -U0` showed it moved both `nextCheckDate` and `expectedSignalBy`, so no `--set` was owed. READ-MUTATED, quoted: "none — 1 read guarded". Its two checks: `check-wait-justification` "RESULT: PASS — 3 of 140 row(s) carry `waitJustification`; 0 warn / 0 info (exit 0)"; `check-engineering-zero --project bounds-ledger` "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable".
- **Due-gate verify** (`check-due-gates-dispositioned.mjs`, no flag): "snapshot CURRENT: taken today (2026-12-01)", "RESULT: PASS (exit 0)".
- **Pending reads:** the scheduled `reverify.yml` run on 2026-12-02 (the first scheduled read at this resolution); `A-108` (the change feed) outcome read, its Codex read of `063afbc..0fe74d5`, `A-112` and `A-116` on 2026-12-02; `A-2`, `A-47`, `A-77`, `A-81` on 2026-12-03; `A-117` on 2026-12-15; the outcome read for today's ship (an outside per-row "looks wrong?" issue, `npm run reports`, readable at N = 1) stays open.
- **Findings classification** (one sentence of judgment, never a counter): today holds no record-facing catch, since the drift alarm fired on an upstream update that checks out against upstream's own content (the alarm working), and both findings made were about our own machinery (the row-dating search and the README counts this lane failed to update), which makes 6 consecutive instrument-facing days; of the ten existing generated pins that changed (`git diff 0b60302 63a6aa3 -- ledger/claims.json`, plus two new `4c` pins), three (`1a:U`, `70a:L`, `89c:L`) were byte-only, an asterisk dropped with no number moving, and seven moved to a newly last-listed row; the standing prediction (the next record-facing catch will be a citation-quality defect in a mirrored upstream entry, found by a human reading the cited source in the depth audit, `A-47`, not by any alarm) is neither met nor falsified today.
- **Receipt:** P3's line stands unchanged (exposure still blind, `A-59`; outcome still open).
