---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-13
lifecycle_stage: launched
last_deploy: "5897dd1 (as of 2026-12-13 P1; HEAD = origin/main; reverify.yml RED at 5897dd1, the red being the scheduled drift alarm, issue #83; page-check.yml GREEN; no Render service)"
on_hold_items: 2
top_action_today: upstream's 13 December records reach 41 constant pages, with what their sources do and do not support written down; the newer-papers line moves to this week's search
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-13

## BLUF

The site now shows upstream's new bounds for 41 constants, each one stated by the source it cites, and the newer-papers line runs through today.

Two of the new results claim more from their computer proofs than those proofs show; that finding is in the drift commit and the issue's closing comment, not on the pages.

## What changed

### Section 0

- Listener: SSE alive (hello 16:40:13Z, pid 32152, relaunched by the session-start hook), wake armed by tool call, waker ranks 1 to 3 armed; posted to the bus (bus 4a5749c5).
- CI at HEAD `5897dd1`: `reverify.yml` RED. The push run succeeded on 12 December; the scheduled run 49092237136 failed on the drift and claims steps and opened issue #83. This is the drift alarm, not a defect. `page-check.yml`: GREEN (`check-ci-status.mjs`, exit 0). Deployed-sha drift: NOTHING SWEPT, this lane has no Render service (GitHub Pages only).
- `npm run verify` at `5897dd1`: receipt exit 1 (17:07:07Z); `npm test` PASS (45 self-tests), `check:drift` the expected red, every later leg SKIPPED by the fail-fast runner. Each later leg runs on its own before any push.
- Codex: GREEN (the kickoff's machine-level probe, 16:43Z). No Codex call in this stage.
- Harness: running 2.1.346 · fleet UNIFORM (30 of 30 panes read) · installed 2.1.346 (SAME).
- Recommendations from 2026-12-12: the #78 resnap and `A-124` both executed that day; revenue is answered below.
- Product-love rotation: `check-cycle-rotation.mjs --lane bounds-ledger` prints "no product-love cycle picks this lane today" (exit 0). The kickoff's carry says /journey-walk reads overdue here; my read disagrees, and the drift below is the larger product change.
- Answered cards: 0 for this lane; the two riders are portfolio-wide and were surfaced before today.

### Drift for issue #83

`reverify --check` (local, exit 1): "Snapshot: 201e014… · Live: e43a740…" (both upstream shas; neither exists in this repo), 42 CHANGED (README.md and 41 constant files), 0 ADDED, 0 REMOVED, 76 upstream commits. `check-claims` (exit 1): "294 claim(s): 272 hold, 20 broken/unreachable, 2 unverified (manual)". The overnight alarm saw 32 files and 15 pins; upstream merged a second pass after it. Its newest commit is 16:26:59Z and the tip was unchanged at 17:14Z, so under the burst rule this resolves once at that tip. <!-- pragma: allowlist sha -->

Four read-only helpers checked every changed entry against the source it cites, naming a positive-control token from the same fetch before a value token. 153 entries over all 41 constants: 78 SUPPORTED, 3 NOT SUPPORTED, 1 UNREACHABLE, 2 UNRESOLVED, 69 EDITORIAL (recounted by script from the helpers' tables). No certificate was replayed and no Lean file was compiled. Positive control: the same checks returned 78 SUPPORTED, each with the value read in its source. Every number changed in the README's 24 changed summary rows appears in its constant file at that tip.

**Record-facing findings. None is a wrong bound.**

- **30a [Iqb2026t]:** upstream's two new rows say the bounds are "Triple-verified", naming a Lean proof as the third check. I read the cited Lean file: its closing theorem, `constant_30a_double_improvement`, proves only the order of five fractions, and no theorem in the file states a bound on the growth rate. Both rows carry upstream's asterisk.
- **20c [Iqb2026r]:** upstream says Lean proves "∀u ≥ 1, Φ_w(u) ≥ 1 and all headline bounds". I read the cited file: that theorem, `cert_phi_ge_one`, takes the hypothesis `SecantCurvatureHyp`, which upstream's sentence does not mention. The row carries the asterisk.
- **47a:** upstream's "Reading the tables" note still calls 3.590625* the strongest proposed upper bound; the same page's table lists 3.589013*. This is old text the window did not change. Read first-hand.
- **UNREACHABLE, 100a:** the repository commit behind the older 17-point row returns HTTP 404. Upstream's edited row says the artifact is unavailable, and its replacement link resolves.
- **UNRESOLVED:** 20c's side figure 6.1085* is not printed in the bundle files read, though it follows from two figures that are; 37a's claim that its class cannot reach (7,23) rests on a certificate the archive does not hold. Neither is a table bound.
- **Links:** upstream relinked the `[Du2026-*]` entries that returned HTTP 404 to us on 12 December. The helpers found one new link that does not resolve, inside 4a's [WU2026] row; the row's value is supported by another repository. Three Zenodo DOIs (one each on 37a, 5b and 89b) returned HTTP 403 to our scripts while their registry records read 200.

### W-17: this week's newer-papers search

`arxiv-watch --fetch --area constants --from 2026-09-26`: 29 papers, submitted 2026-09-26 to 2026-12-13. Two readers opened the full text of all 29 against the 140-constant list, searching each for the listed problems rather than reading every paper end to end; none is marked incomplete. `--check`: "claims-a-better-bound: 0 · mentions-only: 8 · unrelated: 21", "RESULT: COMPLETE". The script could not rank 273 of the 287 stated bounds, because those sides hold an unverified row. I compared the strongest claim on each of those sides with our rows by hand, and none beats a value we show. Positive control: the same readings yielded 287 stated bounds on listed constants, 14 of them ranked WEAKER than a value we show. The run's output stays local.

W-7 — read `arxiv-watch --check` against its own claim. Its "candidate bound(s): 0" line covers only the 14 stated bounds it could rank; for the other 273 of 287 the zero rests on a person reading them. The script says so in its own output, so it is honest, but a report quoting only the zero would not be.

## Inputs (controllable)

- The source checks and the weekly paper search above. Six helpers, registered in `tmp/drift-1213/helpers-register.md` (local).

## Outputs (lagging)

- Outside arrivals (`A-59`, G-4's indicator): not read at P1. The last read was 0 of 66 on 12 December; the next is due 2026-12-14 (`A-103`).
- Findings, record-facing or instrument-facing: today's findings are record-facing (two proof claims wider than their proofs, one stale sentence), found by reading cited sources rather than by the alarm; whether the pin moves are numeric or byte-only is read after the snapshot.

## Recommendation

- [A — user-visible] Resnap issue #83 at `e43a740` (an upstream sha; it does not exist in this repo), recording the findings above in the commit body and the issue's close comment. Close #80, #81 and #82 at the same time: they report yesterday's batch, which `ce00d4a` resolved. <!-- pragma: allowlist sha -->
- [A — user-visible] Show the two Lean readings on the 20c and 30a pages through the depth-audit store, if its outcome words fit them without a new one. A reader or an agent would otherwise take upstream's "Triple-verified" as it stands.
- [A — user-visible] `W-17` — the weekly newer-papers search: write this week's run into the store (checked through 2026-12-13, 29 papers, all 140 constants) and re-render.
- [B] `A-121`, due today: parts 2 and 3 are not started. Re-date it at the close unless P3 has room after the three lines above.
- Revenue: no paid step this session. What a stranger might pay for is being told when a number they cite moves; the first step is knowing whether anyone reads these pages, which is `A-129`, due 2026-12-15.

## On hold pending data

- `A-59` — outside arrivals, readable at N = 1.
- `A-125` — the 23a replay, due 2026-12-14.

## State Appendix

### P1 selection packet

- **Outcome and item:** issue #83 delivered to 41 constant pages (`A-2` — the standing drift log, due today), with the two over-wide proof claims shown to readers, and `W-17` — the weekly newer-papers search — written to the store.
- **User problem, in the user's words** (`docs/evangelism-bar.md`, the citing reader): "I got this constant from a page ... I don't know if that means it's current." Right now 41 pages show rows upstream has since changed, and an agent reading `constants.json` gets the older values.
- **Evidence:**
  - OBSERVED — `reverify --check`, local, 2026-12-13: 42 CHANGED, 0 ADDED, 0 REMOVED at `e43a740` (an upstream sha); tip unchanged from 16:26:59Z to 17:14Z. <!-- pragma: allowlist sha -->
  - OBSERVED — `check-claims`, local: 272 of 294 hold, 20 BROKEN, 2 unverified (manual).
  - OBSERVED — four helpers, 153 entries: 78 SUPPORTED, 3 NOT SUPPORTED, 1 UNREACHABLE, 2 UNRESOLVED, 69 EDITORIAL; all three NOT SUPPORTED read first-hand by me. Limits: no proof compiled, no certificate replayed.
  - OBSERVED — `arxiv-watch --check`: COMPLETE, 29 papers, 0 candidates; 273 stated bounds compared by hand. Limits: the search covers only papers whose abstract names one of four discovery systems.
  - MISSING — any count of readers who reached a stale page; the pages carry no analytics (`A-129`).
- **Permission:** the drift cycle and the weekly search are steward cadence (AGENTS.md; `W-17`'s onTrigger); no card, no park. Every public text gets one adversarial review and a claims pass before the push. Telling upstream about any finding waits for David.
- **Next action (deliver built value), after the review:**

  ```
  npm run resnap
  ```

- **Acceptance:** after the push, the 41 changed constants' pages show upstream's rows at `e43a740`, read live on three of them, one of which is 20c or 30a with our reading of its Lean claim (or a stated reason the store cannot carry it); the newer-papers line reads through 2026-12-13; CI `reverify.yml` and `page-check.yml` green on the tip; #80 to #83 closed by hand, each naming its resolving sha. <!-- pragma: allowlist sha -->
- **Delivery and encounter:** delivery by the Pages builds row for the push tip, `npm run served`, and the live fetch of three pages. Encounter: no instrument; the only arrival that could show is a per-row report through `npm run reports`, readable at N = 1.
- **USER-FACING: yes** — `ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `ledger/newer-results.json`, `ledger/open-pull-requests.json`, `continuity/depth-audit.json`, `README.md`, `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`, `constants.json`, `llms.txt`.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice, 1: `A-121` (3 due in the morning snapshot; `A-2` and `W-17` are the choice).
  - (b) owed child rows in the orchestrator's ledger: none — read "rows owed to you", 0 of 865.
  - (c) state reads CROSSED: none — read stale-actionable (0 of 44) and missingLinkedCommits (0 of 0, nothing swept).

### P3 result

- Manager review of P1 (bus 6aa8e2f7): APPROVE, with the Lean readings to be recorded only after their claims were pushed, and a narrow agent slice suggested.
- Issue #83 resolved in `cb012d5` (the mirror at upstream's `e43a740`, an upstream sha; it does not exist in this repo) and `6b46178` (second render, README catch row, three depth-audit re-points: A-47-0023 on 10c, A-47-0038 on 13b, A-47-0110 on 3b; and the weekly search store). Generated pins: 280 before and after, 45 changed, 28 to a newly last-listed row and 17 with changed row text. <!-- pragma: allowlist sha -->
- Before the push every check step ran on its own, each exit 0: test, drift ("No drift. 141 files match upstream"), claims ("294 claim(s): 292 hold, 0 broken/unreachable, 2 unverified (manual)"), ds1, state, site, pages, agents, lines, ramsey, deferrals, brief, entry-guard, notation.
- Two Codex claims passes on the five public texts (gpt-6.2-sol, read-only, effort high, banner workdir MATCH both times). Round 1 AMEND: the method sentence, the meaning of SUPPORTED, the lead's own reading, a 47a clause, the 100a status codes, the DOI count and the search wording, all narrowed. Round 2 AMEND, and its 20c finding was the same class as round 1's, so the second clause was cut rather than reworded (portable rule 2). The drift commit's message was amended twice before the second render; no file carries a pre-amend sha (searched `c/`, `index.html`, `constants.json`, `changes.xml`: 0 hits).
- Delivered: CI `reverify.yml` run 49146387929 and `page-check.yml` run 49146387909 green on `6b46178`; both green on `5df763f`. Pages build rows: `6b46178e` built 18:22:26Z, `5df763f3` built 18:24:30Z. Live fetch: `c/6a.html` shows 0.4000110449, `c/101a.html` 25{,}000{,}000, `c/1d.html` "none of those values is stronger", `constants.json` names `e43a740`; none of the four names `201e014`. Issues #80 to #83 closed by hand, each naming its resolving sha.
- W-17 (the weekly newer-papers search): its store was written in `6b46178`: checked through 2026-12-13, 29 papers, `searched` all 140; 1a, 1b, 1d, 3a, 3d and 93a read "none", 3b "not-compared".
- The Lean readings: claims named and pushed first in `5df763f` (`A-47.leanClaims2026_12_13`), both files fetched again at 18:25:07Z, three DEFECTIVE suspicion entries committed locally. Codex round 3 (same model, banner MATCH) confirmed every core fact and rated the index badge MISLEADING beside a bound row. By the P1 review's own fallback they were not published; the commit is kept only on the local branch `hold/lean-audits-2026-12-13`, never pushed. What would release them: a badge and page wording that names which claim in the row was checked, reviewed as its own change; the case is recorded on `A-131`. Nothing goes upstream without David's yes.
- Load: the averaged processor queue read 78 before the reviews (over Skylark's line of 32), so no helper started after it; the helper cap of 8 for today, relayed at 18:09Z, was respected (the only helper after P1 was the hygiene helper at 17:30Z).

### Close

ACTION: COMPLETED · item A-2 (issue #83) and W-17 (the weekly newer-papers search) · P3 e4f919d7. The acceptance in force (the P1 packet, APPROVED in bus 6aa8e2f7) is met but for one clause, which the review's own fallback replaced: the 20c and 30a Lean readings are not on the pages (held, above). The manager review of P3 (bus 97f13000) read the live site and found no defect.

Changed since the P3 post: nothing in the product.

Ledger delta, each through `continuity-edit.mjs`:
- Hygiene draft, 1 line, 0 accepted · 1 amended · 0 rejected: A-121 re-dated to 2026-12-20 (its onTrigger's leading "By 2026-12-13" was reworded first, because `--extend` refused while that date stood there). READ-MUTATED: none. Checks, from the draft: "check-wait-justification: RESULT: PASS — 3 of 155 row(s) carry waitJustification; 0 warn / 0 info (exit 0)"; "check-engineering-zero --project bounds-ledger: RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable (exit 0)".
- A-2 re-dated to 2026-12-20 after `--run A-2`: exit 0, "No drift. 141 files match upstream 484ee07…" (an upstream sha; upstream moved again without touching a mirrored file). <!-- pragma: allowlist sha -->
- W-17 re-dated to 2026-12-20 after `--run W-17`: exit 0, "checkedThrough 2026-12-13 windowFrom 2026-09-26 papersFound 29".
- A-47: `leanClaims2026_12_13` (pushed in `5df763f`) and `leanClaimsOutcome2026_12_13` (why the entries were held).
- A-131: `leanBadgeCase2026_12_13` and `deferral2026_12_13` (the agent slice, deferred to 2026-12-17; trigger: that date, or A-128's shape decision if it comes first).
- A-103: a note that its 2026-12-14 read is also the first that can show a reader of today's delivery; both its clocks already read 2026-12-14.

Due gates: `check-due-gates-dispositioned.mjs` prints "snapshot: tmp\due-gates-snapshot.json — CURRENT (taken 2026-12-13)" and "verdict: CLEAR — every gate due at Phase 0 was dispositioned." `continuity-check` prints "status: WARN": unlinked commits (this lane links drift commits in prose, by design) and two rows declaring themselves never closeable (A-81, A-98), neither new today.

Findings, record-facing or instrument-facing: record-facing (two Lean sentences that claim more than their files prove, and a stale 47a sentence), found by reading the cited sources during the drift cycle, not by the alarm; the counted catch is numeric, 28 rows moving to a newly last-listed row, so the run of consecutive instrument-facing days stays 0. The standing prediction's shape held again (a citation-quality defect found by a human reading the source); its route did not (the drift cycle, not the depth audit), as on 2026-12-12; neither falsifier occurred, so CLAUDE.md is unchanged.

Pending reads: A-103 and A-104 (outside arrivals, `npm run reports`) 2026-12-14; A-125 (the 23a replay) 2026-12-14; A-129 2026-12-15; A-130 2026-12-16; A-131 2026-12-17; A-126 and A-127 2026-12-18; A-81 and A-128 2026-12-19; A-2, A-121 and W-17 2026-12-20.

Instruction lines that cost time (searched: today's run against CLAUDE.md, AGENTS.md, the P1 and P3 prompts and W-17's onTrigger):
1. `docs/arxiv-watch-constants-reader-brief.md:3` says the list has 115 constants; it has 140, and both reader briefs had to override it. About 2 minutes, estimated. Not fixed today; the brief is a tracked doc and the fix is one number, carried to the next W-17 run.
2. `arxiv-watch.mjs --check` wants `verdicts.json` as `{papers: [...]}`, while the reader brief's output section shows a bare array; the merge script was rewritten once. About 3 minutes, estimated. Same carry.
