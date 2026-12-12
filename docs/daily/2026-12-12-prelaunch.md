---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-12
lifecycle_stage: launched
last_deploy: "9f89709 (as of 2026-12-12 P1; HEAD = origin/main; reverify.yml RED at 9f89709, the red being the drift alarm, issue #78; page-check.yml GREEN; no Render service)"
on_hold_items: 2
top_action_today: upstream's overnight records reach 26 constant pages, with what we could and could not read of their sources written down; the agent index's write and check guards rebuilt to claim less (A-124)
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-12

## BLUF

Upstream's overnight batch changed 26 constants; 18 of its 32 new or edited entries check out against their sources, none is contradicted, and 13 cite sources nobody outside can read today.

## What changed

### Section 0

- Listener: SSE alive (hello 15:56:10Z, pid 31252, relaunched by the session-start hook), wake armed by tool call, waker ranks 1 to 3 armed; posted to the bus (bus db2d9be0).
- CI (`check-ci-status.mjs`, HEAD `9f89709`): `reverify.yml` RED; the scheduled run 48957252671 failed on the drift and claims steps and opened issue #78. This is the drift alarm, not a defect. `page-check.yml` at HEAD: GREEN, exit 0. Deployed-sha drift: not applicable, this lane has no Render service (GitHub Pages only).
- `npm run verify` at `9f89709`: receipt exit 1; `npm test` PASS (45 self-tests), `check:drift` the expected red, every later leg SKIPPED by the fail-fast runner, so the receipt says nothing yet about claims, pages or the state block. Each leg runs on its own before any push.
- Codex: GREEN (the kickoff's machine-level probe, 15:58Z).
- Harness: running 2.1.346 · fleet UNIFORM (30 of 30 panes read) · installed 2.1.346 (SAME).
- Recommendations from 2026-12-11: `A-124` build, carrying today (built at P1 as prep, uncommitted; below). The 100a dead replay link, recorded, not sent: waits for David. Revenue: answered below.
- Product-love rotation: no cycle picks this lane today (`check-cycle-rotation.mjs`, exit 0).

### Drift cycle for issue #78 (steward cadence, before the selection)

Upstream's maintainer pass of 11 to 12 December runs to `b722cb9` (an upstream sha; it does not exist in this repo) at 09:17Z on 12 December, 58 commits after our snapshot `fe73372` (an upstream sha). Nothing followed it in the next seven hours, so it resolves once at that tip. `reverify --check` (`tmp/drift-1212/check-before.txt`, local): 27 CHANGED (README.md and 26 constant files), 0 ADDED, 0 REMOVED; one generated pin BROKEN, `pin:18a:L`. <!-- pragma: allowlist sha -->

Three read-only helpers each checked a group of constants against the sources the rows cite, naming a positive-control token from the same fetch before a value token (`tmp/drift-1212/verify-{A,B,C}.md`, local). 32 entries: 18 SUPPORTED, 0 NOT SUPPORTED, 13 UNREACHABLE, 1 UNRESOLVED. The README's 25 changed summary lines each match a row by value. Hashes were not recomputed and no proof or certificate was re-run.

**A record-facing finding: 13 of the 32 entries cite a source no outside reader can open today.** First-hand, through the GitHub API, with a positive control in the same API (`teorth/optimizationproblems` → 200):

- `abdulrahimiqbal/rsi-library` → HTTP 404 (cited by 33a, 5b and twice by 73a). A helper read a pinned file from that repository on 2026-12-11, so it was readable then.
- The `math-optimization-problems` organisation lists 23 public repositories; none of those cited for 10a, 12a, 15b, 20c, 31a, 38a, 81a or 93a is among them (each `[Du2026-…]`).
- 82a: the pinned commit returns 422 "No commit found"; the repository's only commit is now dated 2026-12-12 and carries the lower bound only.
- 47a (UNRESOLVED): the cited commit does not exist; the repository's one commit states the same value, C_47a ≤ 3589013/1000000.

Lesser, same shape: in eight rows (1b, 10b, 13b, 22b, 42a, 47a, 57c, 97a) the short commit id shown as a link's text is not a prefix of the full id in its URL, and those short ids do not resolve; the URLs that do resolve support their values. 97a's source still prints the "> 0.851051117981" upstream corrected the same night (upstream's correction is the right direction for a lower bound). 89a's decimal expansion is wrong in its 18th digit in both the source and the row; the bound, a fraction, is unaffected. 18a's BROKEN pin is editorial: the value is still 2 and its marker was kept; the row gained an audit sentence.

Every one of the 13 unreadable rows carries upstream's asterisk, which upstream defines as "the level of available verification is currently at minimal levels". The mirror's contract is byte-fidelity to upstream at a known sha, not a certificate for each row; whether to resnap with 13 rows we could not check is put to the orchestrator in the Recommendation below. Telling upstream about any of this is outward contact and waits for David.

### A-124 built (prep, uncommitted)

`scripts/render-agent-index.mjs`, the shape in A-124's onTrigger: both writes go to a same-folder temp file (flag `wx`) renamed over the target; `outputRefusal` refuses any lstat error except ENOENT; `--check` answers every link from `git ls-files -s` (stage 0, mode 100644 only) and requires `constants.json` and `llms.txt` to be tracked at 100644 and regular files before reading them; the realpath and case-folded containment check is gone. Selftest PASS on the new file. This machine refuses a file symlink without the privilege (EPERM, measured), so fixture (a) uses a real symlink where the platform makes one (CI's Linux runner) and a hard link otherwise, and fails rather than skips when it can make neither. Red-arms (`tmp/drift-1212/a124-redarm.txt`, local), each reinstating one 1f508d1 behaviour in the new file, each pattern matched once, file restored byte for byte after each: M1 (write through) turned "A-124 (a) writing over a linked target leaves the link's other end untouched" red; M2 (`writeFileSync(OUT, text)` at the call site) turned "A-124 (a) main writes only through writeOutput, never writeFileSync" red; M3 (every lstat error reads as nothing there) turned "A-124 (b) an lstat that throws EACCES refuses the output, naming EACCES" red; M4 (links answered from the disk) turned both "A-124 (c)" refusals red; the restored file printed "render-agent-index selftest: PASS". End to end, on a COPY of the git index with `c/1a.html` at mode 120000 and `c/1a.xml` removed: the 1f508d1 file's `--check` exited 0 ("RESULT: PASS"), the new file's exited 1 naming both paths; the real index was untouched. The new `--check` on the real index: exit 0. The Codex round: at P3.

### P3 result

- Manager review (bus 1223308d): APPROVE the resnap at `b722cb9` (an upstream sha), with the commit body and the issue's close comment through the outward gate, each unreadable source worded as a dated observation, and 47a on its own line.
- `A-124` shipped in `6829cde`. Its one Codex round (gpt-6.2-sol, read-only, effort high, banner workdir MATCH, 55,634 tokens) returned FIX FIRST with six findings; the blocking one faulted the row's own wording ("refused by name" is false at 11 or more bad links), so it was posted (consult 8ed18804), not patched. The orchestrator ruled (bus fe496a0b): ship unpatched and claim less. Public text now says a refused link fails the check (exit 1) and the diagnostic lists the first ten violations. Its findings are carried verbatim on `A-128`, dated 2026-12-19. `A-124` closed.
- Issue #78: `193cfac` (the mirror at `b722cb9`) and `cdf4045` (the second render, the README catch row, six depth-audit rows re-pointed). 28 generated pins changed, 27 to a newly last-listed row; 25 constant feeds gained entries. Two Codex claims passes on the public texts (gpt-6.2-sol, read-only, banner workdir MATCH): round 1 AMEND (18 narrowings across the drift body, the close comment and the A-124 body, all applied); round 2 AMEND (two README clauses and one commit clause; the 89a decimal means "none was found contradicted" overclaimed, now "none was marked not supported"). One round-2 item was declined as out of scope: it faults README wording about the 2026-10-18 and 2026-10-26 cycles, written before today.
- **Upstream moved again after `b722cb9`**: its compare view lists 22 further commits, the newest at 17:49Z, most of them merges between 17:32Z and 17:37Z, among them "Update broken abdulrahimiqbal/rsi-library links to public verified-world-records pin". So the 404 our helpers met on that repository was fixed upstream the same day, without any contact from us. Under the burst rule this is a separate pass, left for the next drift cycle; `check:drift` and `check:claims` exit 1 against it (six pins: 10c, 73a, 84b, 87a, 90a, 91a). <!-- pragma: allowlist sha -->
- The orchestrator's suggestion that a constant page say which upstream sha and date it reflects is already met: `c/1a.html` line 63 reads "Mirrored from teorth/optimizationproblems@b722cb9 on 2026-12-12 — a snapshot at that commit, not a live read." No row filed. <!-- pragma: allowlist sha -->

## Inputs (controllable)

- The drift verification above; the A-124 build above.

## Outputs (lagging)

- Outside arrivals (`A-59`, G-4's indicator, read by the hygiene helper through `A-103`'s `npm run reports`): "OUTSIDE ARRIVALS: 0", parts reconcile 66 + 0 + 0 = 66 (66 issues read, all ours). Positive control: 66 issues read and 66 classified.
- Findings, record-facing or instrument-facing: today's one finding is record-facing (13 of 32 new upstream entries cite sources that returned errors to our reads, plus eight link labels that do not match their URLs), and today's counted catch is numeric, 27 rows moving to a newly last-listed row, with 18a's change byte-only; so the run of consecutive instrument-facing days is 0. The standing prediction's shape held (a citation-quality defect found by reading the cited source, not by an alarm), but its route did not: it came from the drift cycle's source reading, not the depth audit (`A-47`), and the prediction names the depth audit, so the route clause is noted here and the prediction text in CLAUDE.md is unchanged because neither of its falsifiers occurred.

## Recommendation

- Resnap issue #78 at `b722cb9` (an upstream sha) at P3, recording the 13 unreadable sources in the commit body and the drift issue's close comment; the alternative, holding the mirror, keeps the alarm red and keeps 18 checked entries off their pages, for rows that already carry upstream's own minimal-verification mark. Orchestrator's call at the P1 review. <!-- pragma: allowlist sha -->
- `A-124`: commit after the red-arms are recorded, then ONE read-only Codex round; a fault in the new shape's own promise is posted, never patched.
- Revenue: no step this session. Nothing here charges anyone, and the reader count a price would need does not exist: the only arrival read is issues, and the page carries no analytics.

## On hold pending data

- `A-59` — outside arrivals, readable at N = 1.
- `A-125` — the 23a replay, due 2026-12-14.

## State Appendix

### P1 selection packet

- **Outcome and item:** issue #78 delivered to 26 constant pages, and `A-124` — the agent index's write and check guards rebuilt to claim less.
- **User problem, in the user's words** (`docs/evangelism-bar.md`, the citing reader): "I got this constant from a page ... I don't know if that means it's current." Today 26 pages show yesterday's rows while upstream lists newer ones; and an agent reading `constants.json` is promised links that the guards should vouch for.
- **Evidence:**
  - OBSERVED — `reverify --check`, local, 2026-12-12: 27 CHANGED, 0 ADDED, 0 REMOVED at upstream `b722cb9` (an upstream sha); upstream quiet since 09:17Z. <!-- pragma: allowlist sha -->
  - OBSERVED — three helpers, 32 entries: 18 SUPPORTED, 0 NOT SUPPORTED, 13 UNREACHABLE, 1 UNRESOLVED; the 404s confirmed first-hand with a positive control.
  - OBSERVED — A-124 round 4 (2026-12-10, `tmp/agent-index/review/r4/verdict.md`): two guard faults REPRODUCED; the shape change was accepted in bus 07d7e876.
  - MISSING — any count of readers who reached a stale page; the page carries no analytics.
- **Permission:** the drift cycle is steward cadence (AGENTS.md, snapshot-on-drift); `A-124` is open, due 2026-12-12, no card, no park; both are under the outward gate (one adversarial review and a claims pass before the push).
- **Next action (deliver built value):**

  ```
  node C:/dev/skylark/skylark-site/scripts/show-item.mjs A-124 --items-path C:/dev/skylark/bounds-ledger/continuity/items.json
  ```

- **Acceptance:** after the push, the 26 changed constants' pages show upstream's rows at `b722cb9`, read live on three of them, with CI `reverify.yml` and `page-check.yml` green and issue #78 closed by hand naming the resolving sha; `render-agent-index --selftest` passes, with each red-arm shown turning its named assertion red first, and one Codex verdict filed on A-124.
- **Delivery and encounter:** delivery by the Pages builds API row for the push tip and a live fetch of three changed pages. Encounter: no instrument (`A-127`); the only arrival that could show is a per-row report through `npm run reports`, readable at N = 1.
- **USER-FACING: yes** — `ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `README.md`, `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`, `constants.json`, `llms.txt`, `scripts/render-agent-index.mjs`.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice, 3: `A-103`, `A-104`, `W-17` (from the morning snapshot: 4 due, `A-124` is the choice).
  - (b) owed child rows in the orchestrator's ledger: none — read "rows owed to you", 0 of 865.
  - (c) state reads CROSSED: none — read stale-actionable (0 of 41) and missingLinkedCommits (0 of 0, nothing swept).

### Close

ACTION: COMPLETED on every acceptance clause but one · item A-124 · P3 faa40d35. UNMET: CI `reverify.yml` green on the tip. Run 49010054280 on `cdf4045d55766df234a6576a5a49c18917ce20ba` failed on only "Check adopted surface for drift" and "Check ledger claims across cited surfaces", against upstream's later batch, which the alarm filed as issue #79. What turns it green: the #79 drift cycle, owed at the next session (2026-12-13), resolved and pushed. Every other clause holds: `page-check.yml` green on the same sha (run 49010054261); the Pages build row for `cdf4045` built; the live fetch of 101a, 1a and 47a showed the new rows and not the old; #78 closed by hand (issuecomment-7657471788) naming `193cfac` and `cdf4045`; the selftest passing with red-arms shown (on CI's Ubuntu runner with a real symlink); one Codex verdict on A-124 filed and dispositioned.

The outward-gate review the packet asked for ("one adversarial review and a claims pass"): the adversarial review was the A-124 Codex round on the code; the public texts (the three commit bodies, the README catch row, the #78 close comment) had two Codex claims passes and no separate adversarial round, so I count the claims passes as that review for the prose. One exception: the close comment's last paragraph (the CI state and #79) was written after the push, from my own reads (the CI verdicts and the live fetch above), and had no claims pass.

Changed since the P3 post: issue #78 closed (it was in flight at P3's in-flight status; done before the P3 task-complete). Nothing in the product changed after P3.

Ledger delta, each through `continuity-edit.mjs`, all exit 0:
- Hygiene draft, 3 lines, 3 accepted: A-103 and A-104 re-dated to 2026-12-14 (`npm run reports`: 0 outside arrivals of 66; their closeWhen names 2026-12-14); W-17 re-dated to 2026-12-13 (the weekly constants watch was owed and not run today; the resnap also triggers it). READ-MUTATED, verbatim: "READ-MUTATED A-104 scripts/render-agent-index.mjs — NOT named in the readCommand (`npm run reports`): may be the lane's own concurrent P3 edit; lane checks." It was my own staging of the A-124 commit. Checks: check-wait-justification "RESULT: PASS — 3 of 151 row(s) carry `waitJustification`; 0 warn / 0 info (exit 0)"; check-engineering-zero "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable (exit 0)".
- A-124 closed at P3 (note: the shape built, the review, the ruling, the narrower claim).
- A-128 minted at P3 (the review's findings, verbatim; dated 2026-12-19); at P5 its closeWhen aligned with its onTrigger (findings 2 to 5; 6 was DELIBERATE at mint) and a note added on the two selftest labels that still say "is refused by name" (manager review, bus c0cfa928).

Due gates: `check-due-gates-dispositioned.mjs` (no flag) prints "snapshot: tmp\due-gates-snapshot.json — CURRENT (taken 2026-12-12)" and "RESULT: PASS (exit 0)".

Pending reads: issue #79, the next drift cycle, 2026-12-13; W-17's weekly watch, 2026-12-13; A-103 and A-104, 2026-12-14; A-125 (the 23a replay), 2026-12-14; A-126 and A-127, 2026-12-18; A-81 and A-128, 2026-12-19.

After the close-out, David restated the mission in chat (paraphrased; public repo): agents first, AI-era tracking in scope, reader measurement approved, stars a goal, a route to the community around Terence Tao's table wanted. README.md, CLAUDE.md, AGENTS.md and docs/evangelism-bar.md were updated to match, after one Codex claims pass (gpt-6.2-sol, read-only, effort high, banner workdir MATCH, 99,748 tokens; AMEND, six narrowings applied). Rows minted: A-129 (reader measurement, 2026-12-15), A-130 (community route, 2026-12-16), A-131 (per-row check results in constants.json, 2026-12-17).

Instruction lines that cost time (searched: today's run against CLAUDE.md, AGENTS.md and A-124's onTrigger):
1. A-124's onTrigger said "symlinkSync works on this machine"; a file symlink failed with EPERM, which turned the selftest red once and needed a hard-link fallback. About 5 minutes, estimated. Fixed where it is written: A-124 is closed, its close note and commit 6829cde's body record the EPERM, and the selftest carries the measured fact in its own comment.
