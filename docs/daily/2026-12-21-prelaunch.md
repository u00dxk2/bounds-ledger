---
north_star_metric: a second outside project cites this ledger, seen when it happens (G-6; read with its readCommand, a GitHub code search for the site's address outside our repositories)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-21
lifecycle_stage: launched
last_deploy: "cd5f7aa (as of 2026-12-21 P1; HEAD e5b95f58 = origin/main; three scheduled reverify runs at HEAD are RED = drift issues #93, #94 and #95; no Render service)"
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

Our pages are three days behind the source they copy, so today brings them up to date before anything else.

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
