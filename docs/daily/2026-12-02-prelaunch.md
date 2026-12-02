---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-02
lifecycle_stage: launched
last_deploy: "4e01375 (as of 2026-12-02 P5; Pages build 4e01375 built; reverify.yml and page-check.yml GREEN at 4e01375; GitHub Pages; no Render service)"
on_hold_items: 0
top_action_today: make the watch sentence on every constant page and the all-constants feed title say only what a feed entry really carries, after fixing the feed-date guard Codex flagged
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-02

## BLUF

The overnight check passed, so the public page still matches its source. Every constant page's "Watch this constant" line and every feed title now say only what a feed entry really tells a reader, and a small date bug in the feed code is fixed. Both are live, and the automatic checks passed on them.

## What changed

### P1 selection packet

- **Outcome:** every constant page's "Watch this constant" line, and the all-constants feed's title, claim only what an entry carries: that this ledger recorded a change to a pinned row's bound cell, on the date of this ledger's commit. Item: `A-116` (the claims pass on the feed title and the watch line), done after `A-108`'s owed feed-date fix (the per-constant change feed, Codex finding 3 to 5 of 2026-12-01).
- **The user problem, in the user's words** (`docs/evangelism-bar.md`): "I cited a bound and a referee told me it had been improved. I had no way to know." The feed is the way to know. Its watch line today says an entry gives the change's date "on what date" without saying whose date it is: it is this ledger's commit date, not the day the bound moved upstream or in print. A reader who trusts that date could misdate an improvement in their own citation.
- **Evidence:**
  - OBSERVED · `check-ci-status.mjs --workflow reverify.yml`, 2026-12-02 P1 · "GREEN — 1 completed non-scheduled success(es) for HEAD" at `47e88a7`, exit 0.
  - OBSERVED · `gh run list -R u00dxk2/bounds-ledger --workflow reverify.yml --event schedule --limit 1` · run 46851143232, created 2026-12-02T09:27:17Z, headSha `47e88a7`, conclusion success. It is newer than `0b60302`, so it is the first scheduled read of the 2026-12-01 resolution (the 24th drift cycle), and it held. To be noted on `A-2` (the drift log) with the close's ledger writes.
  - OBSERVED · `gh api repos/u00dxk2/bounds-ledger/traffic/popular/paths`, 2026-12-02 P1 · 5 paths: blob `docs/reconciliations/2026-07-22-minimum-overlap.md` (6 views, 6 uniques), the repo overview, blob `ledger/teorth-optimizationproblems/constants/39a.md`, `/commit/7d9b5b1…` and `/issues/33` (1 view, 1 unique each). PROBE-H (`/commit/3fce375…`, viewed headless at 2026-12-02T01:00:10Z) is ABSENT: headless views from this machine not seen, about 14.5 hours after the view; the lag is unmeasured, so this is weak evidence. Positive control: the same response listed 5 paths, one of them a `/commit/` path (`7d9b5b1`), so the read was the right list and commit pages do appear in it. `7d9b5b1` is the commit already ruled not a feed link on 2026-11-27. Feed-linked `/commit/` paths: 0. Limit: this API sees repository paths only, not Pages; a zero is "unreadable for c/ pages and feeds", never "nobody came".
  - OBSERVED · `npm run reports`, 2026-12-02 P1 · 48 raw issues, 48 ours, 0 outside, 0 outside arrivals; parts reconcile.
  - OBSERVED · source read, `scripts/render-constant-pages.mjs` at `47e88a7`: `watchLine()` (:1331) says "An entry says which side changed and on what date"; `ALL_FEED_TITLE` (:1326) says "changes to their pinned bound rows"; `FEED_SUBTITLE` (:1328) is the reviewed sentence that already names "the date of this ledger's commit". `feedXml()` (:1273) validates the zero-entry fallback date at :1279 even when the feed has entries, and is called at :2966, outside the `try` at :2964.
  - MISSING · any count of feed fetches or c/ page visits (GitHub Pages has no analytics, `A-59`).
- **Permission:** `A-108` (monitoring) and `A-116` (open) are this lane's rows, both dated today, no card or ruling on either. `answered-cards.mjs`: 0 lane cards, 4 portfolio riders, none new and none about the feed. The change is to this lane's own published pages: AGENTS.md's outward gate requires an adversarial review on anything a stranger can read, so the reworded line gets a cross-family claims pass before push. No upstream contact.
- **Next action:** improve. First the feed-date fix (validate the fallback date only for a feed with no entry, validate every side date, move feed composition inside the `try`, message "nothing was written"), red-armed against the current code. Then `A-116`: replace the watch line's own date and side wording, and narrow `ALL_FEED_TITLE`, by pointing at the feed's reviewed subtitle as the index line did on 2026-11-28; re-render every c/ page and feed; red-arm a wording guard through the real render; one read-only Codex round covering the fix and a claims pass on the new sentences; `npm run check`; push; second render if needed. First command:
  ```
  node C:/dev/skylark/bounds-ledger/scripts/render-constant-pages.mjs --check
  ```
- **Acceptance condition:** `feedXml()` on a row with entries and a malformed side date refuses with a fixed message (red on `47e88a7`, green after); a malformed date inside `main()` ends in a `RESULT: FAIL` line, not an uncaught throw; no "nothing was composed or written" remains in the file; every `c/*.html` watch line and `changes.xml`'s title carry none of the refuted phrases ("on what date", "changes to their pinned bound rows" in the all-constants title); `render-constant-pages --check` and `npm run check` green; `reverify.yml` and `page-check.yml` green on the pushed tip; a Pages build row for it; a live GET of one c/ page and `changes.xml` byte-equal to the commit.
- **Delivery and encounter checks:** delivery, the Pages builds API and live GETs at P3. Encounter: no instrument sees a feed subscriber or a c/ page visit. The event that would show a reader is an outside per-row "looks wrong?" issue (`npm run reports`, readable at N = 1), or a feed-linked `/commit/` path in popular paths, reported as "a view, possibly ours". `A-108`'s second PROBE-H read is owed no earlier than 2026-12-03T01:00:10Z, so it cannot run in this session; it moves to a dated row at the close.
- **Revenue:** what would make a stranger pay is a watch they can trust to be on time and to say exactly what moved. The step this session is the trust half: a watch line that does not overstate its date. The reach half stays unreadable (0 feed-linked paths today, no Pages analytics), and nothing in this session can measure whether anyone subscribes.
- **A prior retro finding that bears on today:** "a sentence stating more than its record supports" is still on discipline. Today's change is exactly such a sentence on 130 published pages, so it gets a claims pass before push, and the new wording points at the reviewed subtitle instead of restating it.
- `USER-FACING: yes`. Paths: `scripts/render-constant-pages.mjs`, `c/*.html`, `c/*.xml`, `changes.xml`, and its self-test assertions inside the same file.
- `HYGIENE INPUTS`:
  - (a) due rows not bearing on the choice (12): `A-109` (the prefilled report-title recogniser), `A-110` (the first-screen design candidate), `A-112` (read the 22 pins moved to a newly last-listed row; its read has never run), `A-45` (stale-value resolvability), `A-59` (encounter is blind on the public pages), `A-70` (phone tap targets on the index), `A-89` (the decimal-vs-exact census's six blind shapes), `A-91` (upstream's 67a preprint citation, held at the outward gate), `G-5` (the goal of being the place to watch these records), `W-13` (calling the served-bytes check), `W-4` (prove every new detector both ways), `W-8` (does a materially amended outward artifact go back for approval before it sends). Read: dated gates due today, `check-due-gates-dispositioned.mjs --snapshot`, PASS, "listed: 14 of 14 due id(s)"; `A-108` and `A-116` are the selection. `G-5`'s last read (2026-11-25) exited 1 ("the committed map is invalid").
  - (b) owed child rows: none. Read: rows owed to you in skylark-site's ledger, 0 of 860.
  - (c) state reads marked CROSSED: dated gates due today, 14 due (every id owed). Read: the kickoff's state block; stale-actionable 0 of 36, not crossed; missingLinkedCommits nothing swept (0 of 0).

### P3 product work (shipped)

- **Commits:** `a3993a3` (the feed-date fix, the three title shapes and the first watch-line rewording) and `4e01375` (the watch line narrowed after Codex round 1), pushed together; tip `4e01375`.
- **The fix** (`A-108`, the per-constant change feed, Codex findings 3 to 5 of 2026-12-01): a feed with entries is dated by its newest entry and no longer refuses on page dates it never uses; a zero-entry feed checks every side date, not only the sort's winner; `composeFeeds()` holds the history walk and the feed composition in one `try`, so a feed refusal ends in the RESULT line; the two refusals printed after the pages are composed say "nothing was written".
- **The wording** (`A-116`, the claims pass on feed titles and the watch line, widened by the manager's REDIRECT): every per-constant feed title, the all-constants feed title and each page's head feed-link title say "recorded changes to its/their pinned bound cells" (the index's reviewed wording) instead of the refuted "changes to its/their pinned bound rows". The watch line on all 130 pages reads: "Watch this constant in an Atom feed. The feed's own description says what produces an entry and what an entry does not say; no entry quotes a bound cell, and this page shows the current rows."
- **Red-arm** (the HEAD copy against the new file, one fixture): a feed with entries and bad side dates THREW, now RETURNS one entry dated by it; a zero-entry feed whose bad date lost the sort RETURNED 2026-08-14, now THROWS; the feed step with a bad zero-entry date THREW uncaught, now returns the RESULT line; titles carrying "pinned bound rows" went from 3 of 3 to 0 of 3. The new completeness guard's pattern matches `a3993a3`'s `c/5a.html` (True), with the watch line present as its control.
- **Gates:** selftest PASS on `4e01375`; `npm run check:pages` "RESULT: PASS — 130 constant page(s), 130 feed(s) and changes.xml match committed state (@ 8a8e5dc)" (an upstream sha; it does not exist in this repo); `reverify.yml` and `page-check.yml` success on `4e01375`, push event, created 2026-12-02T18:25:50Z. <!-- pragma: allowlist sha -->
- **Delivery:** Pages build `4e01375` built (`created_at` 2026-12-02T18:22:05Z, `updated_at` 18:22:58Z). Live GETs, line endings normalised, equal to `4e01375`: `c/5a.html` (10420 bytes), `c/5a.xml` (4166), `changes.xml` (273865), `c/94a.html` (11813). The three refuted phrases are in 0 of the 261 `c/` and `changes.xml` files; the new watch line is on 130 of 130 pages.
- **Cross-family review:** Codex (gpt-6.2-sol at xhigh, read-only, banner workdir this repo, checked before reading). Round 1 on `a3993a3`: FIX FIRST. "the changes this ledger records" was REFUTED-AS-WRITTEN (a pin missing from one version that returns with a different cell makes no entry) and the meaning guard's positive control was too weak; both were CONFIRMED and fixed in `4e01375`. Findings B (an empty-string date on a direct call) and C (a direct `composeFeeds()` call with a bad id) are DELIBERATE, direct-caller only. Two PRE-EXISTING reader risks (`c/94a.xml`'s zero-entry `updated` date and the non-table pin fallback) are carried on `A-117`. Round 2 on `4e01375`: SHIP; every watch-line sentence HOLDS (REPRODUCED).
- **Encounter:** blind; GitHub Pages has no analytics (`A-59`, the blind-encounter row).

<!-- findings:begin -->
### Correction to the P1 packet (P3)

The packet's acceptance line said a malformed side date on a feed WITH entries should refuse. That is backwards: Codex finding 3 of 2026-12-01 is that such a feed never uses its side dates, so refusing it was the defect. The fix renders it, dated by its newest entry, and refuses only a zero-entry feed with any malformed side date (finding 4). The manager's REDIRECT also widened `A-116` (the claims pass on the feed titles and the watch line) from the all-constants feed title to every per-constant feed title and every page's head feed-link title.
<!-- findings:end -->

## State Appendix

Read at the close, 2026-12-02 11:50 MT (`Get-Date`), from live commands; this report's own commit lands after it and cannot be named here.

- HEAD and `origin/main`: `4e01375` (`git rev-parse --short=7 HEAD origin/main`, before this close's commit).
- CI at `4e01375`: `reverify.yml` run 46939966336 success and `page-check.yml` run 46939966616 success, both push-triggered, created 2026-12-02T18:25:50Z (`gh run list --workflow page-check.yml --limit 3`; `gh run list --commit 4e01375…`). Release read: `node C:/dev/skylark/bounds-ledger/scripts/sky.mjs check-ci-status.mjs --workflow reverify.yml`.
- Scheduled `reverify.yml`: run 46851143232 at `47e88a7`, success, created 2026-12-02T09:27:17Z, the first scheduled read of the 2026-12-01 resolution.
- Pages: `gh api repos/u00dxk2/bounds-ledger/pages/builds/latest` printed `4e01375`, built.
- `grep -c '<tr id=' index.html`: 130.
- Outside arrivals: `npm run reports` (P1), 48 raw issues, 48 ours, 0 outside; parts reconcile.
- Popular paths (P1): 5 paths, 0 feed-linked `/commit/` paths; PROBE-H absent; positive control `/commit/7d9b5b1` present.
- Codex: the kickoff's machine probe GREEN (2026-12-02T15:41:35Z); two foreground read-only rounds run today.
- Listener: SSE alive (hello 2026-12-02T15:30:04Z), loop armed by tool call.
- Recs yesterday (`docs/daily/2026-12-01-prelaunch.md`, the round-2 order on `A-108`): executed: the outcome read, then the fix with a red arm, a read-only Codex round and the page check before push.

### Close

ACTION: COMPLETED · items `A-116` (feed titles and the watch line, widened by the REDIRECT) and `A-108` (the change feed's owed fix) · P3 `712a9b3f`. The acceptance in force was the manager's REDIRECT: no per-constant feed title, head feed-link title or watch line says "changes to its/their pinned bound rows" or "on what date" (0 of 261 files); a red-armed selftest holds it (PASS); the Codex claims pass covered all three title shapes and the watch line (round 2 SHIP). The manager's P3 review read it COMPLETED with no defects.

- **State since the P3 post:** the CI read the P3 post called held by the GitHub Actions outage has landed. `reverify.yml` and `page-check.yml` both succeeded on `4e01375` (created 2026-12-02T18:25:50Z), so it is no longer pending; `A-108` and `A-116` carry the correction.
- **Ledger delta** (`continuity-edit.mjs`, 31 calls, each exit 0; log `tmp/p5-edits-1202.log`): `A-116` closed as built. `A-108` (the change feed) stays monitoring with nextCheckDate 2026-12-03: today's outcome read, the shipped fix and the one read left (the second PROBE-H read). `A-2` (the drift log) gains the first scheduled read of the 24th resolution. `A-117` (direct-caller feed helpers) gains Codex findings B and C and two pre-existing reader risks. The hygiene re-dates are below.
- **Hygiene draft:** 12 lines, 7 accepted · 5 amended · 0 rejected. Accepted, re-dated to 2026-12-09 on every clock each row carries: `A-109` (the report-title recogniser), `A-110` (the first-screen design candidate), `A-59` (blind encounter), `A-70` (phone tap targets), `A-91` (67a's preprint, held at the outward gate), `W-13` (calling the served-bytes check), `W-8` (an amended artifact going back for approval). Amended: `G-5` (the watch-place goal), read on a quiet tree (exit 0 in 50494 ms, "openai-math selftest: PASS"), then re-dated to 2026-12-09; `W-4` (prove every detector both ways), NOT read (timed out twice at its 300000 ms cap, once on a quiet tree during the GitHub incident), re-dated to 2026-12-03; `A-112` (the 22 moved pins), the reads are still undone and the fold-check over the 11-29 and 12-01 resnaps is now owed with them, re-dated to 2026-12-09; `A-45` (the resolvability floor), "384 of 387 resolvable (99.2%)", below 100% for the first time, UNRESOLVED with its cause not yet read, diagnosis owed next session, re-dated to 2026-12-03 with `readCommandTimeoutMs` 600000; `A-89` (the decimal-vs-exact census), CUT on three new rows from the 11-29 resnap, verdict UNKNOWN until the six-shape check runs, re-dated to 2026-12-04. READ-MUTATED, quoted: "none — 13 reads guarded". Its two checks: `check-wait-justification` "RESULT: PASS — 3 of 141 row(s) carry `waitJustification`; 0 warn / 0 info (exit 0)"; `check-engineering-zero --project bounds-ledger` "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable (exit 0)".
- **Due-gate verify** (`check-due-gates-dispositioned.mjs`, no flag): "snapshot CURRENT: taken today (2026-12-02)", "verdict: CLEAR — every gate due at Phase 0 was dispositioned.", "RESULT: PASS (exit 0)".
- **Pending reads:** `A-108`'s second PROBE-H read, no earlier than 2026-12-03T01:00:10Z, then its close; `A-45`'s diagnosis and `W-4`'s read on 2026-12-03; `A-2`, `A-47`, `A-77`, `A-81` on 2026-12-03; `A-89` on 2026-12-04; `A-109`, `A-110`, `A-112`, `A-59`, `A-70`, `A-91`, `G-5`, `W-13`, `W-8` on 2026-12-09; the outcome read for today's ship (an outside per-row "looks wrong?" issue, `npm run reports`, readable at N = 1) is carried on `A-59` (the blind-encounter row), nextCheckDate 2026-12-09.
- **Findings classification** (one sentence of judgment, never a counter): today's findings (the two Codex rounds on our feed renderer and the resolvability floor's first miss) are about our own machinery, so this is the 7th consecutive instrument-facing day; `A-89`'s census now flags three upstream lower bounds whose printed decimal sits above the exact value in their own comment, which could prove record-facing once judged but is UNKNOWN today; no catch was counted; and the standing prediction (the next record-facing catch will be a citation-quality defect in a mirrored upstream entry, found by a human reading the cited source in the depth audit, `A-47`, not by any alarm) is neither met nor falsified.
- **Receipt:** P3's line stands unchanged (exposure still blind, `A-59`; outcome still open).
