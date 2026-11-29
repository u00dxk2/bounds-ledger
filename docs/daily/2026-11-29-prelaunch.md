---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-11-29
lifecycle_stage: launched
last_deploy: "5b4a12f (as of 2026-11-29 P1; reverify.yml RED at HEAD on the scheduled drift run, page-check.yml GREEN; GitHub Pages; no Render service)"
on_hold_items: 0
top_action_today: bring the public page level with upstream's 2026-11-29 editing burst, once it settles (nine moved last-listed rows, six new constants, one hand claim), so the page stops telling a citer "unchanged" about rows that moved
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-11-29

## BLUF

The source we watch changed nine of the rows our page shows and added six constants overnight and this morning, so the page is behind it today. Today's work is to check those changes against their sources and bring the page level once the source stops changing.

## What changed

### P1 selection packet

- **Outcome:** the public page and every constant page agree with upstream again, at one settled upstream sha: the nine moved last-listed rows show their new rows with their dates, the six constants upstream added today (89d, 91a, 92a, 93a, 94a, 95a) get rows and pages, and hand claim C-2 records what the 1b row now says. Item: `A-2` (the standing drift-resolution log), drift issue #55.
- **The user problem, in the user's words** (`docs/evangelism-bar.md`): "I cited a bound and a referee told me it had been improved. I had no way to know." Until the mirror is resolved, a reader who opens 10b, 15a, 16a, 28a, 3e, 82a, 84a or 84b gets the old row and, for the rows that had not moved before, a dated "unchanged since" label that is now false. That label is the bar's own moment, so a stale one breaks the thing a reader would tell a friend about.
- **Evidence:**
  - OBSERVED · scheduled `reverify.yml` run 46246789063 at `5b4a12f`, 2026-11-29T09:19Z · steps "Check adopted surface for drift" and "Check ledger claims across cited surfaces" failed · filed issue #55. The push run at the same sha (46189864834) was green, so the code did not break; the source moved.
  - OBSERVED · `node scripts/reverify.mjs --check` locally, 2026-11-29T17:36:00Z · "Snapshot: `83e93c3` · Live: `6c948db`" (both upstream shas; neither exists in this repo) · 56 files CHANGED, 6 ADDED (`constants/89d.md`, `91a`, `92a`, `93a`, `94a`, `95a`), exit 1. (Corrected at P3: this line first said 57, a miscount of the grep output; `Select-String -Pattern '^CHANGED '` over the saved output counts 56, and Codex round 1 found the same from the committed diff.)
  - OBSERVED · `node scripts/check-claims.mjs`, same session · "260 claim(s): 248 hold, 10 broken/unreachable, 2 unverified (manual)", exit 1. The 10 are all BROKEN, none UNREACHABLE: generated pins 10b:U, 10b:L, 15a:L, 16a:L, 28a:U, 3e:L, 82a:L, 84a:L, 84b:U, and hand claim C-2.
  - OBSERVED · upstream is mid-burst · `gh api repos/teorth/optimizationproblems/commits` shows commits at 17:19, 17:21, 17:32 and 17:34Z, the last of them minutes before this read; `compare/83e93c3...main` lists 231 commits and 64 files. Under the burst rule (CLAUDE.md, "resolve once and stop"), the snapshot waits for the tip to settle and is taken once. <!-- pragma: allowlist sha -->
  - OBSERVED · C-2's break is a correction of the defect C-2 records. Upstream commit 86712a6 (an upstream sha) changes 1b's [H2016] row from 0.380926 to 0.380927 and 1a's [T2026] row from 1.502862 to 1.502863, citing upstream issue #348 by A. Canli (arhancanli), opened 2026-11-08, closed 2026-11-29T17:31:43Z. Its body replays both step functions exactly and gives 1b's value as 0.38092685343308697464…, "as the paper's own '0.3809268534330870' says". It does not mention this ledger. <!-- pragma: allowlist sha -->
  - OBSERVED · `npm run traffic`, 2026-11-29T17:42:27Z · "9 unique REPO viewer(s), 200 unique cloner(s)" in the trailing 14 days; "Exactly 1.00 means nobody came back twice". Limit: repo views on github.com only; the published page has no analytics.
  - HYPOTHESIS · most of the nine pin moves are upstream merging outside contributors' constructions (upstream's README news list now carries improvement entries dated 27 to 29 Nov 2026 for 16, 82 and 84a, among others), so they should check out against the sources their rows cite. Nothing has been read against a source yet.
  - MISSING · any count of Pages visits to the eight affected constant pages (no analytics, `A-59`).
- **G-4 judgment (the Tier-0 goal), recorded here, not acted on:** #348 meets G-4's `closeWhen` as worded ("one outside action on a watched record whose causal path contains no artifact we authored and sent"): C-2 has pinned that exact cell since 2026-09-05, and nothing of ours is in the path. It does not meet the goal's intent. `note2` asks whether our artifact works on its own, and `note3`'s upstream shape requires an author who "references the ledger"; #348 references nothing of ours. So G-4 stays open, and the gap in `closeWhen`'s wording goes to G-4's own read on 2026-11-30 as a finding. A Tier-0 close on a literal reading of my own wording would be self-rating.
- **Permission:** `A-2` is open, owner bounds-ledger, and the board holds no card for this lane (positive control: the same `answered-cards.mjs` read reports "3976 terminal card(s) hidden" by its window, so the board was read). Resolving drift is the lane's standing cadence (CLAUDE.md, snapshot-on-drift discipline): verify against primary sources, then `npm run resnap` and commit deliberately. Every push publishes (Pages), so each hand-written sentence that ships (the C-2 claim text, any new plain title, any changed note) gets a cross-family claims pass before push (AGENTS.md, Hard invariants; portable rule 6). No upstream contact: #348 is closed, and we say nothing on it.
- **Next action:** deliver built value (keep the watch true). First, while held, read each of the nine moved pins and C-2 against the source its row cites, with a positive control from the same fetch. No commit until the manager's review. Then in P3: wait for upstream's tip to stand for an hour, `npm run resnap` once to that tip, plain titles and the openai-math map as the renderers demand, commit, the second `render-site` and `render-constant-pages`, push.
  ```
  gh api repos/teorth/optimizationproblems/commits?per_page=1 --jq ".[0].sha,.[0].commit.committer.date"
  ```
- **Acceptance condition:** at the resolved upstream sha, `node scripts/reverify.mjs --check` prints "No drift" and `node scripts/check-claims.mjs` prints 0 broken/unreachable; `render-site --check` and `render-constant-pages --check` pass after the second render (0 "date unknown" on the moved rows); the live index carries one `<tr id=` per mirrored constant (123 today, so 129 if all six added files are constants with bounds tables) and `c/89d.html` … `c/95a.html` serve HTTP 200; `reverify.yml` and `page-check.yml` green on the final pushed commit; issue #55 closed by hand with a comment naming the resolving sha. If upstream is still moving at the end of P3, resolve once to the tip at that moment and let the scheduled run be the next check.
- **Delivery and encounter checks:** delivery, a Pages build row for the push tip (`gh api repos/u00dxk2/bounds-ledger/pages/builds`) and a live GET of the index and of each changed page after it, in P3. Encounter: at about 9 repo viewers a fortnight nothing can read who opens a moved row; the event that would show it is an outside per-row "looks wrong?" issue, counted by `npm run reports`, readable at N = 1.
- **Not taken today:** `A-116` (the feed title and the `c/` watch line), the retro's round-work candidate. It also re-renders every `c/` page and needs its own claims pass, so doing it inside today's resnap would put two review subjects in one push. It keeps its 2026-12-02 date.
- **Revenue:** what would make a stranger pay here is a watch that is reliably on time. Today's step toward it is resolving a 64-file upstream burst within the day it happened, so the free feed keeps that promise. Whether the paid watch is worth building still waits on `A-108`'s 2026-12-02 outcome read, and to count, that read must show at least one path to a feed or constant page that is not ours (the popular-paths read sees repository paths only, so a zero there says little).
- **A prior retro finding that bears on today:** "editing files while my own background npm test read them" recurred twice on 11-28, and a resnap is exactly that shape. No edits while a gate or a Codex round runs.
- `USER-FACING: yes`. Paths: `ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`, `README.md` (state block), `ledger/open-pull-requests.json`, and if the renderers ask, `scripts/lib/plain-titles.mjs` and `ledger/openai-math-map.json`.
- `HYGIENE INPUTS`:
  - (a) due rows not bearing on the choice: none. Read: dated gates due today, 0 (`check-due-gates-dispositioned.mjs --snapshot`, PASS).
  - (b) owed child rows: none. Read: rows owed to you in skylark-site's ledger, 0 of 855.
  - (c) state reads marked CROSSED: none. Read: the kickoff's state block (stale-actionable 0 of 35; missingLinkedCommits nothing swept, 0 of 0). HEAD CI RED is today's selected item, not a hygiene input.

### P1 prep: the moved rows read against their sources (held, nothing committed)

One read-only helper (Opus) read each row at upstream `6c948db` (an upstream sha) against the source the row cites, with a positive control from the same fetch. Tags: REPRODUCED (recomputed), SUPPLIED (the source states it), STATIC (read only). <!-- pragma: allowlist sha -->

- 10b:U, new [HJN26] 1.404898554746*: HOLDS (SUPPLIED: the paper's abstract reads "We show that 1.4 < K_G^C < 1.404898554746", and Theorem 1.1 states the same chain, ending < γ_H^-1 − 10^-5; that last expression, REPRODUCED, sits 5.78e-7 above the row, as the row says, so it is NOT what certifies the row's number: the theorem's own displayed bound is). Control: "Sharper Bounds for the Complex Grothendieck Constant". Certificate not run; the asterisk says so.
- 10b:L, new [HJN26] 1.4*: HOLDS (SUPPLIED). Same paper.
- 15a:L, new [OAI2026] 2.25*: UNVERIFIABLE-HERE. The Lean challenge statement `square_exponent` matches the row (STATIC); the replay is SUPPLIED by its archive, which names a different person from the row's replayer handle, a link no source shows.
- 16a:L, new [J2026] 2.156225528*: HOLDS (SUPPLIED; the bound rounds down from 2.1562255281542061 ± 6.1e-17). The reference's date is not shown on the cited page.
- 28a:U, [OAI2026] 9*, byte-only (a replay note): HOLDS (SUPPLIED, upstream issue #394).
- 3e:L, [M2026b] 1.27255802, byte-only: the bound HOLDS (SUPPLIED). The note's changed limiting ratio (1.2725580515… to 1.2725580202134…) is printed in no source the helper could reach. Recorded, not resolved.
- 82a:L, new [Son2026a] 0.24983225*: HOLDS (SUPPLIED; 999329/4000000 REPRODUCED; the archive's zip SHA-256 matches the row).
- 84a:L, new [CW2026] 1.0431722305539701*: HOLDS (SUPPLIED, Corollary 1.5). The date is 15 Nov on the page and 14 Nov in its version history.
- 84b:U, [Al26] 1.9993*, byte-only (0.0007150507 to 0.0007150508): HOLDS (SUPPLIED); the new digit is the outward rounding the cited replay report describes.
- C-2, 1b [H2016] 0.380926 to 0.380927: HOLDS (REPRODUCED). The 51-step function, recomputed in exact rationals from the paper's printed heights, gives 0.380926853433086974…, matching the paper's 0.3809268534330870. So 0.380927 is a valid rounded-up upper bound and 0.380926 was below the construction's value.
- The six added files (89d, 91a to 95a) each carry both bounds headings with a table under each; their rows were not read (their pins assert listing position only).
- Not reviewed: every other changed row in the 56 changed files, and anything upstream pushes after `6c948db`.

### P3: the burst resolved

Kind: deliver built value (keep the watch true), corrective for the red scheduled run. Upstream's tip stood at `6c948db` (an upstream sha) from 17:34:30Z and was re-read unchanged at 18:35:14Z, so one resnap. <!-- pragma: allowlist sha -->

- **Implementation:** `97944af` (resnap: 130 files, 258 generated pins, 129 constants; C-2 now pins 0.380927; a reviewed plain title for 89d's K₇; eight OpenAI-math notes on seven constants withdrawn because each mirrored page now lists the claim itself; one stale `arxiv-watch` live-mirror case updated, both answers shown), `94e3237` (second render; three moved rows that git's fixed-string pickaxe could not date now date through a regex fallback in `scripts/lookup.mjs`, red-armed: fallback disabled 6 "date unknown" on the index, restored 0), `7c79e75` and `dc4971b` (Codex rounds 1 to 3: C-2, two 15a map reasons and the README row each claim less; the README drift row, 22 cycles, 129 constants). Local `npm test` passed through the receipt writer at `94e3237`; CI `reverify.yml` and `page-check.yml` green on `dc4971b`.
- **Delivery:** Pages build for `dc4971b` reads `built`. Live GET of the index: HTTP 200, 129 `<tr id=` rows (was 123), 0 "date unknown", byte-equal to the committed `index.html` (LF-normalised). `c/89d.html` through `c/95a.html` each HTTP 200; `c/10b.html` reads "value changed 2026-11-29" on both rows. The seven withdrawn notes are gone live (`class="oai"` count 0 on each; control: `c/7a.html` at `5b4a12f` had 1). Issue #55 closed by hand at 19:40:33Z with a comment naming the resolving commits.
- **Encounter:** blind. GitHub Pages has no analytics, so nothing sees a visitor open a changed page (`A-59`).
- **Outcome:** open.
- **Manager additions:** `A-78` (the OpenAI math map) carries today's result and states that the six new constants are unscreened; its 2026-11-30 read keeps its date. `A-108` (the change feed) carries the restated 2026-12-02 test as its `onTrigger`: at least one feed-linked `/commit/` path other than `7d9b5b1`, a zero read as unreadable for `c/` pages, and the own-views hypothesis to settle before any hit is called outside.

<!-- findings:begin -->
- The P1 packet's "57 files CHANGED" was a miscount; the tool's output has 56 (corrected above, and in `7c79e75`'s body).
- C-2's statement, old and new, said 0.380926 "was not a valid upper bound". It is one (smaller bounds are listed); the defect was attributing to Haugland a bound his construction does not establish. Corrected in `7c79e75`.
- `git log -S` misses three of 258 pins for a cause not established; `scripts/lookup.mjs` now falls back to an escaped regex only when the fixed-string search is empty.
<!-- findings:end -->

## Recommendation

- [A, today's outcome] Resolve upstream's 2026-11-29 burst once it settles: the nine moved rows and C-2 read against their sources, the six new constants on the page.
- [B, recorded for tomorrow] G-4's 2026-11-30 read takes #348 as the first observed case where `closeWhen`'s wording and the goal's intent disagree.

## On hold pending data

- none.

## State Appendix

As of 2026-11-29 P1 (MT), from live commands:

- HEAD `5b4a12f` = `origin/main` (`git rev-parse HEAD origin/main`; working tree clean at session start).
- `check-ci-status.mjs --workflow reverify.yml`: RED, exit 3, "1 completed run(s) for HEAD did not succeed" (the scheduled drift run, above).
- `check-ci-status.mjs --workflow page-check.yml`: GREEN, exit 0, "1 completed non-scheduled success(es) for HEAD, 0 failures, 0 pending".
- Deployed-sha drift: this lane has no Render service; GitHub Pages only, so nothing of ours is swept.
- `check-due-gates-dispositioned.mjs --snapshot`: 0 rows due on or before 2026-11-29, PASS. positive control: the same run's population line read "0 DUE row(s) in continuity\items.json (of 140 ledger rows …)", so the ledger was read and is not empty.
- `check-cycle-rotation.mjs --lane bounds-ledger`: "no product-love cycle picks this lane today", exit 0.
- `answered-cards.mjs --project bounds-ledger`: no cards for this lane.
- Harness: running 2.1.332 · fleet UNIFORM · installed 2.1.332 (SAME).
- Codex: GREEN (the kickoff's machine probe, 2026-11-29T17:26:58Z).
- Listener: SSE alive (hello 2026-11-29T17:16:49Z), loop armed by tool call.
- Recs yesterday (`docs/daily/2026-11-28-prelaunch.md`): A executed (`6ec44f1`, the feed linked from the front page); B executed (`6ec44f1`, `page-check.yml` runs `render-constant-pages --check`).

### Close

ACTION: COMPLETED · item `A-2` (the drift log), issue #55 · P3 `314f97ad`. The acceptance in force was the P1 packet's, approved by the manager with two additions; the manager's P3 review read it COMPLETED with no defects. At the resolved sha `6c948db` (an upstream sha) `reverify.mjs --check` printed "No drift. 130 files match upstream" and `check-claims.mjs` "272 claim(s): 270 hold, 0 broken/unreachable, 2 unverified (manual)"; both render checks passed after the second render with 0 "date unknown"; the live index is byte-equal to the commit with 129 rows; `reverify.yml` and `page-check.yml` green on `dc4971b4`; #55 closed by hand naming the commits. <!-- pragma: allowlist sha -->

- **State since the P3 post:** none of the shipped state moved. HEAD and `origin/main` were `dc4971b` (`git rev-list --count origin/main..HEAD` printed 0 after the push) until this close's commit.
- **Ledger delta** (`continuity-edit.mjs`, each exit 0): `A-2` (the drift log) gains `note15`, this cycle's resolution and the one read it still owes, the next SCHEDULED run (cron 09:17 UTC on 2026-11-30), since today's green runs were push-triggered and the last cron run is still the 09:19Z failure. `G-4` (the Tier-0 goal) gains `note8`, the #348 finding for its 2026-11-30 read: it meets `closeWhen` as worded and not the goal's intent, so the goal stays open and the reader proposes whether to tighten the wording. `A-78` (the OpenAI math map) carries today's map read and states the six new constants are unscreened; its 2026-11-30 read keeps its date and owes that screen or a re-date with its reason. `A-108` (the change feed) carries the restated 2026-12-02 test as `onTrigger`, with the own-views hypothesis named there to settle before any hit is called outside.
- **Hygiene draft:** 0 lines, 0 accepted · 0 amended · 0 rejected (inputs none). READ-MUTATED: "none — 0 reads guarded". Its two checks: `check-wait-justification` "RESULT: PASS — 3 of 140 row(s) carry `waitJustification`; 0 warn / 0 info (exit 0)"; `check-engineering-zero --project bounds-ledger` "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable".
- **Due-gate verify** (`check-due-gates-dispositioned.mjs`, no flag): "verdict: CLEAR — every gate due at Phase 0 was dispositioned", snapshot "CURRENT (taken 2026-11-29)".
- **Pending reads:** the scheduled `reverify.yml` run on 2026-11-30 (09:17 UTC cron); `G-4` and `A-78` on 2026-11-30; `A-108`'s outcome read, its Codex read of `063afbc..0fe74d5`, and `A-116` (the feed title and the `c/` watch line) on 2026-12-02; and the rest of the dates the primer's banner lists.
- **Findings classification** (one sentence of judgment, never a counter): today's window holds no record-facing catch of ours, since the drift alarm fired on upstream updates whose nine broken rows checked out against their sources (the alarm working), the one corrected defect in a watched row was found and fixed upstream by someone else (#348), the 3e note's ratio that no cited source prints is recorded as unresolved rather than as a defect, and every finding we made was about our own text or tooling (a miscount, C-2's overclaim, the pickaxe miss), which makes 4 consecutive instrument-facing days; of the nine broken generated pins, six moved a number (10b:U, 10b:L, 15a:L, 16a:L, 82a:L, 84a:L) and three were byte-only (28a:U, 3e:L, 84b:U), and the 54 other changed pins were not read; the standing prediction (the next record-facing catch will be a citation-quality defect in a mirrored upstream entry, found by a human reading the cited source in the depth audit, `A-47`, not by any alarm) is neither met nor falsified today.
- **Receipt:** P3's line stands unchanged (exposure still blind, `A-59`; outcome still open).
</content>
</invoke>
