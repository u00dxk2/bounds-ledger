---
north_star_metric: a second outside project cites this ledger, seen when it happens (G-6; read with its readCommand, a GitHub code search for the site's address outside our repositories)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-21
lifecycle_stage: launched
last_deploy: "4c5ba3b6 (as of 2026-12-21 P5; reverify, page-check and the Pages build all succeeded at 4c5ba3b6; no Render service)"
on_hold_items: 1
top_action_today: bring every constant page and constants.json up to date with upstream, once, at a fixed upstream commit (A-2)
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-21

## BLUF

Every page is now up to date with the source it copies, including the page an outside project cites.

Seven of the 109 changed bounds could not be checked against the work they cite, and one does not match it.

## What changed

### Section 0

- Primer: `docs/cold-starts/2026-12-18.md`. It names `A-129` (measure readers) as the first job. Its first step, the outside-mention search, was run at P1. Drift goes ahead of the rest because the red run at HEAD is a hard stop.
- Listener: SSE alive (hello 2026-12-21T20:25:53Z, replay 0) and the idle wake armed by tool call.
- Codex: GREEN per the kickoff's `[codex-probe: …]` line (20:27:43Z). No Codex run until the queue says YOUR TURN.
- CI, `check-ci-status.mjs --workflow reverify.yml` at `e5b95f58`: "RED — 3 completed run(s) for HEAD did not succeed". In the newest (50769133926), the only failed steps are the drift check and the claims check. It is the alarm working, not a broken build.
- Deployed-sha drift: NOTHING SWEPT, because this is a Pages lane with no Render service (`docs/daily-config.md`, as of 2026-09-06; not re-run today).
- Harness: fleet SKEW (30 panes on 2.1.354, 1 on 2.1.353) · installed 2.1.354. This pane's own build was not singled out.
- North star: the binding constraint is product-love, read here as an outside project citing this ledger (`G-6`), not acquisition.
- Verify receipt at `e5b95f58`: exit 1; `npm test` passed, `check:drift` failed, and the later legs were not run. The claims check was run by itself: "312 claim(s): 298 hold, 12 broken/unreachable, 2 unverified (manual)". All 12 are BROKEN generated pins. Every leg is owed before the push.
- Upstream sha: `git cat-file -t 6bea031e` exits 128 ("Not a valid object name"), so it is not a commit here. Positive control: `git cat-file -t e5b95f58` prints "commit", so the same lookup works for a local commit. <!-- pragma: allowlist sha -->
- Recommendations of 2026-12-18: `A-132` first, executed that day; drift `#91`, executed that day; the journey walk, executed that day.

## Inputs (controllable)

- One drift cycle at a frozen upstream commit.
- The options note for counting readers (`A-129`).

## Outputs (lagging)

- `npm run reports`, 2026-12-21: "parts reconcile: 81 + 0 + 0 = 81", outside arrivals 0. It cannot see a citation outside this repository.
- Outside-mention search, 2026-12-21: one page of 100 results was read: 99 in this repository, 1 in the known citing project. PARTIAL, so it does not show that there is no second citation.
- `npm run traffic`, 2026-12-21: 22 unique viewers of the GitHub repository in the latest 14-day window. Our own visits are not deducted, and page readers are not counted.

## Recommendation

- [A, user-visible] Resolve the drift once at upstream `6bea031e` (an upstream sha; it does not exist in this repo) and close issues #93, #94 and #95 by hand, naming the resolving commit. <!-- pragma: allowlist sha -->
- [B] `A-129`: make the outside-mention search leave out our own files, so one page can hold the rest, then write the request-log options.
- Revenue: no paid step this session. What a stranger might pay for is being told when a number they cite moves, and that is worth nothing while our copy is three days old.

## On hold pending data

- `A-131` — the per-row check fields: its shape is reconsidered before it is built. The local branch `hold/lean-audits-2026-12-13` waits on it.

## State Appendix

### P1 selection packet

- **Outcome and item:** every constant page and `constants.json` match upstream at one named commit, and each moved bound has been compared with its source or is named as not read (`A-2` — the drift-resolution log).
- **User problem** (our own illustration, from `docs/evangelism-bar.md`; no real reader said it): "I cited a bound and a referee told me it had been improved. I had no way to know."
- **Evidence:**
  - OBSERVED — the published copy is stale. `reverify --check`, 2026-12-21T20:58:19Z: 91 files differ (README, 88 changed constants, and the new `102e` and `107a`). Our copy was taken 2026-12-18T18:16:33Z. Limits: this counts files, not changed bounds.
  - OBSERVED — upstream is 444 commits ahead of our copy (GitHub compare). Its merge titles on 2026-12-21 include new bounds for 1a, 1b, 1c, 49a and 90a. Limits: titles are upstream's claims and have not been checked.
  - OBSERVED — 12 of 312 claims are BROKEN, all of them generated pins whose row text is gone upstream. Limits: a pin whose row is still in the table but is no longer last still reads as holding, so 12 undercounts the moved pins.
  - OBSERVED — one outside project cites a constant page (`c/38a.html`, committed 2026-12-15), and upstream changed that file too.
  - MISSING — any count of people or agents reading the pages or fetching `constants.json` (`A-129`).
- **People reached:** unknown. One known outside citation, 0 outside reports, and no request log.
- **Permission:** standing steward work under the paced rail. It contacts nobody. The public text gets a cross-family review before the push. No card is open on it.
- **Next action (deliver built value):**

  ```
  node scripts/reverify.mjs --check
  ```

  Then: list every changed bound row between the two upstream commits; compare each with the material it cites; snapshot; regenerate the pins and pages; re-point the moved audit rows; update the README counts; render again after the commit.
- **Acceptance:** at the pushed commit every verify leg exits 0, or the only red is an upstream push made after the frozen commit; the commit message gives counts and names what was not read; issues #93, #94 and #95 are closed by hand.
- **Delivery and encounter:** the Pages build row for the push tip, `npm run served`, and live reads of `c/1b.html`, `c/38a.html`, `c/102e.html`, `c/107a.html` and `constants.json`. Encounter: an outside report or a new outside file in the code search, each readable at N = 1.
- **USER-FACING: yes** — `ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `ledger/open-pull-requests.json`, `continuity/depth-audit.json`, `README.md`, `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`, `sitemap.xml`, `constants.json`, `llms.txt`.
- **Risk named now:** upstream landed 444 commits in about three days, so it may move again before the push. Resolve once at the frozen commit, record the burst, and leave later movement to the scheduled run.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice: 28, labelled in `tmp/hygiene-inputs-bounds-ledger-2026-12-21.md`.
  - (b) owed child rows in the orchestrator's ledger: none — read "rows owed to you", 0 of 867.
  - (c) state reads CROSSED, 1: stale-actionable (7d), 5 of 38 considered.
- **Prior-day retro findings:** none on record for 2026-12-20.

### P3 result

- Manager review of P1: APPROVE. The contract it set: pages match upstream at the manifest's commit, and each changed pinned row is compared with its source or named not read.
- Drift `#93`, `#94` and `#95`: resolved once at upstream `6bea031` (an upstream sha; it does not exist in this repo), still its latest commit at the push. Commits `f97e08af` (mirror and pins) and `c3d57778` (pages). 88 constant files changed and 2 added (`102e`, `107a`); 105 pins changed and 4 added. Of those 109 rows, 101 agree with material they cite, 1 does not (`22b` upper lists 6.992002; the bundle it cites states 6.9828) and 7 were not read, each named in the commit. `38a` lower, on the page an outside project cites, moved to 2.6333185* and matches its source. No proof or verifier was run. <!-- pragma: allowlist sha -->
- `W-3` — the watch on erdosproblems.com/36: the page was edited on 2026-12-21 and no longer shows 0.380876. Claims C-7 and C-9 and the lane brief were out of date and are corrected in `468a4adb`, with a finding. Why the page was edited is not known, so no credit is taken.
- `A-129` — the reader-counting options note is written (`docs/decisions/2026-12-21-a129-reader-counting-options.md`). Pick: a regular search for outside mentions now, and our own web address with request totals if David agrees to move the site.
- Outside mentions: two searches found seven projects, six of them new to us. One lists the ledger as a tool, one links to mirrored files at two of our commits, three reached it while checking for earlier results, and one looked and set it aside. An earlier post today said two projects, from one search string.
- Review: round 0 checked 52 statements (40 hold, 4 refuted, 8 not checkable here). One Codex round on `e5b95f58..468a4adb` returned nine wording findings, no two of one class: seven narrowed in `469ea1d8`, one already corrected, and one accepted in part (a local path removed; the run details in this report stay, as in earlier reports).
- Delivered: all 67 check steps passed on `469ea1d8`; pushed; the reverify, page-check and Pages runs passed; 238 of 238 changed public files matched the commit when fetched live; the three issues closed by hand.
- W-7 — one instrument read against its own claim: the outside-mention search saved on `A-129` and `G-6` (a second outside project cites this ledger). It claims to show new mentions, but it read one page of 100 results and 99 were our own files, so it could hardly have shown one. It also searched only the site's address, which missed five projects that name the repository. Both commands are replaced at the close.
- Hygiene helper: draft at `tmp/hygiene-draft-bounds-ledger-2026-12-21.md`, 30 lines; it left two rows unread. Both commands have passed since: `W-4` (every new detector shows both its answers), whose self-test is in the 54 run on `469ea1d8`, and `W-13` (someone must run the served-pages check), 152 of 152 pages served after the push.

### Close

ACTION: COMPLETED · item A-2 (the drift-resolution log; issues #93, #94 and #95) · P3 msgId 48df7b33. The acceptance in force (the P1 packet as approved) is met: every verify leg passed on `469ea1d8`, the commit message names what was not read, and the three issues are closed by hand.

**`W-3` — the watch on the erdosproblems.com/36 correction: page changed, cause unknown, count unchanged.** It stays open to 2027-01-20 for a maintainer reply only. Its rule used to count a moved last-edited date as an acknowledgement; that rule is removed from the row and from `docs/lane-brief.md`. Ending the watch without a reply is David's call.

Changed since the P3 post: nothing in the product. The manager's four corrections are done: the brief's counting rule, the same rule on `W-3`, C-9's description in `docs/repo-layout.md`, and the diagnosis below. The two prompt audits David asked for were already posted (bus 207b6f10); nothing from them was applied. The brief's two corrected sentences had no cross-family review; they only withdraw a claim, as the manager's review asked.

**`A-45` — whether every number we ever pinned can still be found on the index: 888 of 889.** The miss is 32.7429345, the upper bound of `22c` first pinned on 2026-12-06. Diagnosed 2026-12-21: the index's search text skips any pinned row that does not start with a pipe, and `22c`'s two rows do not. Run over 56 versions of `ledger/claims.json`, `22c` keeps no past values and the control, `1b` upper, keeps 13; no other constant has ever been pinned in that shape. The fix is owed by 2026-12-28.

**`A-122` — do PostHog's job events match our own records: closed, they do.** Since 2026-12-07T01:44Z our side shows nine sends and PostHog holds eight events. The one difference is a same-day repeat with unchanged values, which carries the same id by design. Views and clones on all three traffic events equal the 14-day sums in the snapshot committed after the same run.

Ledger delta, through `continuity-edit.mjs` (hygiene draft: 30 lines — 14 accepted · 16 amended · 0 rejected):
- Closed: A-122.
- Re-dated, each with a read or a named owed read: A-81 and W-17 (the weekly newer-papers search) to 2026-12-23; A-2, A-45, A-47, A-118, A-130, W-4 (every new detector shows both its answers) and W-13 (someone must run the served-pages check) to 2026-12-28; A-119 and A-129 to 2026-12-29; A-112 to 2026-12-30; W-11 (search our own record before calling a claim decision-ready) to 2026-12-31; A-77 to 2027-01-04; A-92, with its wait renewed, to 2027-01-15; W-3 to 2027-01-20.
- Held once instead of re-dated, because the work is not started and another read cannot move it: A-125 to 2026-12-29; A-128 to 2026-12-30; A-131 to 2026-12-31; G-5 and A-78 to 2027-01-04; A-121 and W-8 (does an amended outward text go back to David before it sends) to 2027-01-05; A-70 and A-117 to 2027-01-06; A-91, A-110 and A-114 to 2027-01-15. A-93's earlier hold stands.
- New read commands where the old one could not answer its row: A-114, A-117, A-121, A-130, A-131, W-3, and the outside-mention search, now split between A-129 (the site's address: 2 files in 2 projects) and G-6 (the repository's name: 12 files in 6 projects). Both print counts only, because the output is committed here.
- READ-MUTATED: five reads (A-78, A-110, A-70, A-77, W-3) ran while this lane was rendering and committing; every path named is one the drift commits wrote.
- Checks: check-due-gates-dispositioned "snapshot: tmp\due-gates-snapshot.json — CURRENT (taken 2026-12-21)" and "verdict: CLEAR — every gate due at Phase 0 was dispositioned."; check-wait-justification "RESULT: PASS — 3 of 157 row(s) carry `waitJustification`; 0 warn / 0 info (exit 0)"; check-engineering-zero "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable"; continuity-check "status: WARN", its two warnings being A-81 and A-98, both already known.

Waiting for David, neither carded, with the reason:
- `A-129` — counting readers: moving the site to its own address. The question lacks three facts: whether the old addresses forward, whether the free plan splits totals by path and client, and the price of a domain. Read by 2026-12-29, then one card with the figures.
- `G-6` — a second outside project cites this ledger: whether the project that links to our mirrored `4c` file meets its first half. The second half, a search that runs without anyone remembering it, is unmet either way, so his answer would change nothing today. Re-look 2026-12-29.

Findings, record-facing or instrument-facing: mostly instrument-facing (the outside search, the 22c search gap, the counting rule on W-3), with one record-facing: `22b` upper lists 6.992002 and cites a bundle that states 6.9828. The counted catches are numeric: of 105 changed pins, 104 changed the bound and 1 changed only other text. The run of consecutive instrument-facing days is therefore 0. The standing prediction is not settled by `22b`: a person reading the cited source found it, as predicted, but in the drift comparison and not the depth audit. The row's own text describes a separate computation that gives 6.992002, so this reads as a citation that does not carry its number, not yet as a wrong number. `A-2` owes the re-read by 2026-12-28.

Pending reads: A-81, W-17, A-115 and W-20 (the open-pull-requests fetch refuses at 200) 2026-12-23; G-6 2026-12-24; A-59, A-89, A-98, A-127 2026-12-25; the seven 2026-12-28 rows above. The encounter stays blind on `A-127` (nothing can show a reader meeting a changed page), next read 2026-12-25.

Instruction lines that cost time (searched: today's run against CLAUDE.md, AGENTS.md and the P1, P3 and P5 prompts; minutes estimated):
1. `AGENTS.md:53` tells the closer to run a recursive grep that this machine's guard refuses. About 2 minutes. Fix proposed in the audit, not applied, because the audit was read-only.
2. The `A-122` row stored a command with a placeholder in it, so its read was refused on three dates. About 5 minutes to write a real one. Fixed by closing the row.
3. `W-3`'s own rule would have raised a public count on an unexplained page edit. About 5 minutes. Fixed on the row and in the brief.
