---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-11-28
lifecycle_stage: launched
last_deploy: "1660050 (as of 2026-11-28 P1; reverify.yml and page-check.yml GREEN at HEAD; GitHub Pages; no Render service)"
on_hold_items: 0
top_action_today: put the all-constants change feed on the front page, where visitors arrive, so the watch a researcher can subscribe to is findable without first opening a constant page (A-108's delivery leg)
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-11-28

## BLUF

The front page now shows visitors the feed that tells them when any constant's row changes. Until today they could only find it after opening a constant's own page.

## What changed

### P1 selection packet

- **Outcome:** a visitor who lands on the front page can see and subscribe to the one feed covering every constant on the main list (`changes.xml`), and a feed reader pointed at the front page finds it on its own. Item: `A-108` (the per-constant change feed), its delivery leg: the feed shipped live in `0fe74d5` on 2026-11-27 but the page most visitors arrive on does not mention it.
- **The user problem, in the user's words** (`docs/evangelism-bar.md`): "I cited a bound and a referee told me it had been improved. I had no way to know."
- **Evidence:**
  - OBSERVED · live GET of `https://u00dxk2.github.io/bounds-ledger/` · the published entry page · read 2026-11-28 P1 · HTTP 200, 613,508 bytes, 123 `<tr id=` rows (positive control: the right page), 0 occurrences of `.xml` and 0 of "feed". The committed `index.html` reads the same (Grep: 123 `<tr id=`, 0 `.xml`). Limit: this says what the page offers, not who visits it.
  - OBSERVED · live GET of `changes.xml` · read 2026-11-28 P1 · HTTP 200, 109 `<entry>` elements. The feed exists and is served; only constant pages link it (`c/5a.html` lines 13 and 55).
  - OBSERVED · `gh api repos/u00dxk2/bounds-ledger/traffic/popular/paths` · repository traffic, trailing 14 days · read 2026-11-28 P1 · three paths: a reconciliation doc (6 views, 6 unique), `blob/main/c/46a.html` (1), and commit `7d9b5b1` (1), which yesterday's grep found is not among the commit links in `changes.xml`. Limit: blind to Pages visits and to feed fetches.
  - OBSERVED · `npm run reports` (G-4's primary indicator, run today through `A-103`'s row) · "raw issues fetched: 42 … OUTSIDE ARRIVALS: 0 … parts reconcile: 42 + 0 + 0 = 42".
  - HYPOTHESIS · a visitor who arrives at the front page and never opens a constant page cannot find the watch, so the 2026-12-02 outcome read on `A-108` would measure a feed most arrivals never saw. Nothing reads where visitors land on Pages; that part is MISSING.
  - MISSING · any count of Pages arrivals by entry page (no analytics, `A-59`).
  - MISSING · any record that leaving the feed off the front page was a decision. Grep for `changes.xml` across `docs/`, `AGENTS.md` and `continuity/` finds the feed's build and its outcome read, and no ruling on the index.
- **Permission:** `A-108` is `monitoring`, owner bounds-ledger, not parked, no open card on it (answered-cards read: 0 lane cards, 1 portfolio-wide rider `312499ee` on machine memory, which does not touch this). Improving a delivered surface is under default authority. Pushing publishes (Pages), so the outward gate applies: a cross-family claims pass on every new sentence before push (AGENTS.md, Hard invariants; portable rule 6). No new claim is planned: the visible line reuses the reviewed wording of the constant pages' all-constants link.
- **Next action (deliver built value):**
  1. In `scripts/render-site.mjs`, add to the index head `<link rel="alternate" type="application/atom+xml">` for `changes.xml`, titled with the exported `ALL_FEED_TITLE` (`render-constant-pages.mjs` already exports it, and `render-site.mjs` already imports from that file).
  2. Add one visible link on the index to the same feed, in the reviewed words the constant pages use ("One feed for all the constants on this site's main list"). It must leave the A-67 first-screen order (`pageOrder` in the selftest) and the `p.fresh` sentence that the selftest pins verbatim untouched, so it goes outside that block. P3 picks the spot and reads it at 390x664.
  3. A selftest assertion that the index links `changes.xml` in both places, red-armed: remove the link from the template, the selftest fails naming it; restore, it passes.
  4. Secondary, inside the substrate budget, the manager's resnap-order defect: the instrument exists and was red-armed at the 11-27 close (a stale `c/5a.xml` gave exit 1 from `render-constant-pages --check`), but only a local `npm run check` runs it. Add that `--check` as a step in `.github/workflows/page-check.yml`, which already checks out at fetch depth 0 and makes no network requests. Red-arm it through a pull-request run carrying one stale feed, then the fixed branch.

  First command (prep: the selftest the new assertion goes into):

  ```
  node C:/dev/skylark/bounds-ledger/scripts/render-site.mjs --selftest
  ```

- **Acceptance condition:** the live front page carries exactly one `<link rel="alternate" type="application/atom+xml">` whose `href` is `https://u00dxk2.github.io/bounds-ledger/changes.xml`, and one visible link to it; the index's first-screen order is the selftest's `pageOrder`, unchanged; the new selftest assertion was shown red then green; `render-site --check` passes after the commit; the Pages build row for the tip reads `built`; and a 390x664 Playwright read shows the search box and the answer line where `A-104` recorded them. Secondary: `page-check.yml` red on a branch with one stale feed, green on the fixed branch.
- **Delivery and encounter checks:** after push, the builds API row for the tip, a live GET of the index counting the two links, and the Playwright read. Encounter: `A-108`'s outcome read on 2026-12-02, a `/commit/` path that `changes.xml` links appearing in popular-paths; readable at N = 1, and zero by that date is said plainly.
- **USER-FACING: yes.** Paths: `scripts/render-site.mjs`, `index.html`, `.github/workflows/page-check.yml` (internal), `continuity/items.json`, this report.
- **Revenue:** the step toward a paid watch this session is making its free form findable where visitors arrive. Yesterday's answer (a stranger would pay for a watch on the constants a journal, referee or group cites) stands. Without this change, the 2026-12-02 read could only report on visitors who had already opened a constant page. No paid surface exists and none is built this session.
- **A prior-day finding that bears on this:** "editing a file while a background check reads it" (11-27 retro, still on discipline) recurred two days running. P3 runs a Codex claims pass and a PR run, so the tree stays frozen while each runs, and the hygiene helper's `--run` stamps wait until no gate is running.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice, 2 of 2 due (`dated gates due today`): `A-103` (the README's visitor check) and `A-104` (the phone answer line under the search box). Both read today through `npm run reports`, exit 0, "OUTSIDE ARRIVALS: 0" of 42; both closeWhens close as built with the outcome unread if nothing arrives by 2026-12-14. For the helper to draft: the next weekly date for each.
  - (b) owed child rows: none, read "rows owed to you in skylark-site's ledger" (0 of 855).
  - (c) state reads the kickoff marked with a threshold, with count and denominator: dated gates 2 of 2 due (listed in (a)); board cards 1 (portfolio-wide `312499ee`, 0 new for this lane); prior-day retro 9 still-on-discipline of 11 tagged findings, 1 carried (to `W-17` (the weekly newer-papers run) on 2026-12-04); key numbers: no `docs/key-metrics.json` exists (the hub reads "no list yet"); `missingLinkedCommits` NOTHING SWEPT, 0 of 0.

### P3 outcome

- **Shipped:** `6ec44f1` on `main`, the tip of `c73af97`, `38d8f76`, `910e1ed`, `e81c2e4`, `e4be568`, `0b2452b`, `069f300` and `6ec44f1`, pushed from `1660050` (`git rev-list --count origin/main..HEAD` printed 0). The front page carries an Atom alternate link to `changes.xml` in its head and one visible line after the count: "Watch the whole list in one Atom feed, or follow one constant from its own page. Each feed's description says what produces an entry; no entry quotes a bound cell." `page-check.yml` now also compares the `c/` pages and feeds on push and dispatch.
- **Delivery:** Pages build `6ec44f1` read `built` (created 2026-11-28T20:29:07Z, updated 20:29:36Z, `gh api repos/u00dxk2/bounds-ledger/pages/builds`). Live GET of the index: HTTP 200, 123 `<tr id=` rows, 1 Atom alternate link, 1 feed line, 0 `<!--`, byte-equal to the committed `index.html` (before, at P1: 0 `.xml`, 0 "feed"). Playwright at 390x664 after typing "sofa": search box at 227px, answer line 367 to 546px (both above the 664px fold and before the new line in the page), feed line at 737px (63px tall), first matching card `c-41a` at 811px; at 1440x900, the line sits at 395px, above the table at 447px. CI on `6ec44f13`: `reverify.yml` and `page-check.yml` both GREEN (`check-ci-status.mjs`), and the push run of `page-check.yml` printed "248 generated file(s), all regular" and "RESULT: PASS — 123 constant page(s), 123 feed(s) and changes.xml match committed state".
- **The new CI step, both answers through the real path:** dispatched on a throwaway branch (`92f9147`) with one entry removed from `c/5a.xml`, the step failed with "RESULT: FAIL — 0 missing, 0 orphaned, 1 stale constant page(s) or feed(s)" while every step before it passed; on the pushed head it passed as quoted above. The branch and its worktree were deleted after the run.
- **Encounter:** blind. Pages serves no analytics and a feed reader's fetch never reaches repository traffic (`A-59`, the row recording the public pages' blind encounter).
- **Outcome:** open. `A-108` (the change feed) is read on 2026-12-02: a `/commit/` path that `changes.xml` links, in popular-paths.
- **On a phone the line sits below the fold** (737px against a 664px viewport) and adds 63px above the first matching card. It is outside the pinned first-screen block on purpose; on desktop it is on the first screen.

### P3 findings

<!-- findings:begin -->
- **The manager's hypothesis, measured.** "Confirm every index row is in the feed's scope": it is. 123 index rows, 123 per-constant feeds, 0 rows without a feed and 0 feeds without a row; the 109 entries in `changes.xml` cover 64 constants, and every entry's id is an index row (a PowerShell count over the committed `index.html`, `c/*.xml` and `changes.xml`). The 109 counts changes, not constants. So the scope words hold. The suggested wording "Get told when a bound you cite changes" was not used: an entry records a change in this ledger's pinned copy of a row, as its extractor reads it, not a bound moving.
- **Round 0, run after the first draft rather than before it.** The sentence was first written by narrowing the reviewed "Watch this constant" line, not from a helper's list; round 0 then ran as a check (18 lines). It agreed with the scope and trigger clauses and flagged "on what date" as vague (the date is this ledger's commit author date).
- **Codex round 1 on `38d8f76`** (gpt-6.2-sol, effort high, read-only, banner workdir `C:\dev\skylark\bounds-ledger`; 111,864 tokens used; prompt `tmp/bounds-ledger-a108-index-codex-r1.md`): CLASS VERDICT: YES. Part 1, four clauses REFUTED-AS-WRITTEN and narrowed: the link text (a search hides rows, the link still covers all), "consecutive versions" (the walk is first-parent), "on what date" (the recording commit's author date), and the head title borrowed from the feed ("changes to their pinned bound rows" also covers a citation edit, which makes no entry). Part 2, three findings, all STATIC, all CONFIRMED: the new workflow step would follow a symlinked feed (mode check added); on a pull request, checkout's synthetic merge commit would make a pin-moving PR's correct feeds read stale (the step now runs on push and dispatch only); and a template edit wrapping either link in an HTML comment would pass the fragment checks (the index now carries no comment, a stated rule). Each new guard red-armed. Its note that the first commit message overstated what the selftest proves is carried into the fix commit's last paragraph.
- **Codex rounds 2 to 6** (each gpt-6.2-sol, effort high, read-only, banner workdir `C:\dev\skylark\bounds-ledger`; prompts `tmp/bounds-ledger-a108-index-codex-r2.md` to `-r6.md`). Round 2 on `910e1ed` (99,932 tokens): YES; the line still claimed more than the feed ("names the constant": it gives the id; the author date; a pin missing from one version yields no entry). The same class twice, so the shape changed: the line now points at each feed's own reviewed subtitle and keeps two template facts (`e81c2e4`); all 123 per-constant feeds and `changes.xml` carry that subtitle (a count over the committed files). Round 3 on `e81c2e4` (52,936 tokens): NO, all four clauses HOLD. The offline suite then failed on doc fact 7 (`scripts/reverify.test.mjs`), which asserted CI never runs `render-constant-pages --check`; `AGENTS.md` and the test were corrected (`e4be568`). Rounds 4 (73,689), 5 (51,363) and 6 (42,566) each refuted a clause in those two `AGENTS.md` sentences stating an order or consequence the workflow cannot guarantee; after round 5 the sentences were cut to what the workflow file shows (`069f300`) and round 6's last clause took the reviewer's own words (`6ec44f1`). Round 4 also found doc fact 7's text slices could be split or edited around; the step is now pinned as one block ending at its line break, red-armed twice (a split step; `--checks`). A heredoc decoy stays outside the test's stated ceiling. Six cross-family rounds in all for one product line and one workflow step.
- **Process slips today, recorded when they happened.** (1) Twice I edited files while my own offline-suite run was reading them; both runs were stopped (my own task ids) and re-run with the tree untouched; the `npm test` process still running afterwards belonged to another pane, traced through its parent `claude.exe`, and was left alone. This is the prior-day finding "editing a file while a background check reads it" recurring a third day. (2) Round 4 was launched before its prompt was read back. (3) A first red-arm of doc fact 7 was void: its baseline failed too, on an anchor string the workflow does not contain; fixed with a positive control before the run that is quoted. (4) A `gh run list --commit` with a short sha returned nothing; re-run with the full 40-character sha.
- **Pre-existing, not changed today (instrument-facing):** the feed's own title, used in `changes.xml` and on the 123 constant pages, carries the clause Codex refuted for the head link, and each constant page's watch line says "on what date" without naming whose date. Both predate today; fixing them re-renders every `c/` page and needs its own claims pass. For the close.
<!-- findings:end -->

## Recommendation

- [A, today's outcome] `A-108`'s delivery leg: the all-constants feed on the front page, in reviewed words.
- [B, inside the substrate budget] `render-constant-pages --check` as a `page-check.yml` step, red-armed by a pull-request run.

## On hold pending data

- none.

## State Appendix

As of 2026-11-28 P1 (MT), from live commands:

- HEAD `1660050` (`git rev-parse HEAD`; working tree clean at session start).
- `check-ci-status.mjs --workflow reverify.yml`: GREEN, exit 0, "1 completed non-scheduled success(es) for HEAD, 0 failures, 0 pending".
- `check-ci-status.mjs --workflow page-check.yml`: GREEN, exit 0, same wording.
- Overnight scheduled `reverify.yml` run 46129894924 on `16600509`, log read (not the badge): "No drift. 124 files match upstream 83e93c3" (an upstream sha; it does not exist in this repo), "260 claim(s): 258 hold, 0 broken/unreachable, 2 unverified (manual)", Ramsey table "IN SYNC — revision #18". pragma: allowlist sha
- Deployed-sha drift: this lane has no Render service; GitHub Pages only, so nothing of ours is swept.
- `check-due-gates-dispositioned.mjs --snapshot`: "2 gate(s) due on/before 2026-11-28": `A-103`, `A-104`. `--run-due`: 1 command run (`npm run reports`, exit 0), stamped on `A-103` and through it on `A-59`, `A-102`, `A-104` and `A-110`, which share the byte-identical readCommand.
- `check-cycle-rotation.mjs --lane bounds-ledger`: "no product-love cycle due", exit 0.
- `answered-cards.mjs --project bounds-ledger`: 0 lane cards, 1 portfolio-wide rider, 0 new.
- Harness: running 2.1.332 · fleet UNIFORM · installed 2.1.332 (SAME).
- Codex: GREEN (the kickoff's machine probe, 2026-11-28T17:27:51Z).
- Listener: SSE alive (hello 2026-11-28T17:18:43Z), loop armed by tool call.
- Recs yesterday (`docs/daily/2026-11-27-prelaunch.md`): A executed (`0fe74d5`, the feed live); B executed (`8999351`, the newer-papers run through 2026-11-27, store written).

### Close

ACTION: COMPLETED · item `A-108` (the per-constant change feed), its delivery leg · P3 `8746d480`. The acceptance in force was the P1 packet's, approved unchanged by the manager: one Atom alternate link and one visible link on the live index, the first-screen order unchanged, Pages build `built`, and a 390x664 read. All met (P3 outcome above); the manager's P3 review read it COMPLETED.

- **State since the P3 post:** none of the shipped state moved. HEAD and `origin/main` are `6ec44f1` (`git rev-list --count origin/main..HEAD` printed 0 after the push); CI `reverify.yml` and `page-check.yml` GREEN on `6ec44f13`.
- **Ledger delta** (`continuity-edit.mjs`, each exit 0): `A-103` (the README's visitor check) and `A-104` (the phone answer line) re-dated on BOTH clocks, `nextCheckDate` and `expectedSignalBy`, to 2026-12-05, with `lastEvaluated` 2026-11-28 and a note quoting the read. That AMENDS the hygiene draft's `--extend`, which would also have minted and appended (my memory note of 2026-11-10: the earlier clock governs). `A-108` (the change feed) keeps `monitoring` with a note for today's ship and its eight commits in `linkedCommits`. Minted `A-116` (the feed title and the `c/` watch line claims pass), dated 2026-12-02, the one record the manager's P3 review asked for. The morning `--run-due` stamps on `A-59`, `A-102`, `A-103`, `A-104` and `A-110` (and their `continuity/read-outputs/` sidecars) land in the same commit.
- **Hygiene draft:** 2 lines, 0 accepted · 2 amended · 0 rejected. READ-MUTATED: "none". Its two checks: `check-wait-justification` "RESULT: PASS — 3 of 139 row(s) carry `waitJustification`; 0 warn / 0 info (exit 0)"; `check-engineering-zero --project bounds-ledger` "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable (exit 0)".
- **Due-gate verify** (`check-due-gates-dispositioned.mjs`, no flag): "verdict: CLEAR — every gate due at Phase 0 was dispositioned", snapshot "CURRENT (taken 2026-11-28)".
- **Pending reads:** `A-108`'s outcome read and the Codex read of `063afbc..0fe74d5` on 2026-12-02; `A-116` (the feed title and watch line) the same day; `A-103` and `A-104` on 2026-12-05; and the dates the primer's banner lists.
- **Findings classification** (one sentence of judgment, never a counter): today's window holds no record-facing finding, since no drift fired and every finding was about our own page, workflow, docs or process, which makes 3 consecutive instrument-facing days (11-26 counted 1; 11-27's report carried no classification sentence, and its findings block is review findings on our own feed code, so it counts as the second); no catch was counted, numeric or byte-only; and the standing prediction (the next record-facing catch will be a citation-quality defect in a mirrored upstream entry, found by a human reading the cited source in the depth audit, `A-47`, not by any alarm) is neither met nor falsified today.
- **Receipt:** P3's line stands unchanged (exposure still blind, outcome still open).
