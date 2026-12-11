---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-11
lifecycle_stage: launched
last_deploy: "c3ef53e (as of 2026-12-11 P1; HEAD = origin/main; reverify.yml RED at c3ef53e, the red being the drift alarm, issue #77; page-check.yml GREEN; no Render service)"
on_hold_items: 2
top_action_today: every page that shows upstream's asterisk says what upstream means by it (A-126), and the overnight upstream records reach 23 constant pages
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-11

## BLUF

Every constant page and the index now say what upstream's star means, in upstream's words. Upstream's overnight records were checked against their sources first and are live.

## What changed

### Section 0

- Listener: SSE alive (hello 15:36:20Z), loop armed by tool call, waker ranks 1 to 3 armed; posted to the bus.
- CI (`check-ci-status.mjs --workflow reverify.yml`, HEAD `c3ef53e`): RED, exit 3. The scheduled run 48753729077 failed on the drift and claims legs and opened issue #77. This is the drift alarm, not a defect. `page-check.yml` at HEAD: GREEN, exit 0. Deployed-sha drift: not applicable, this lane has no Render service (GitHub Pages only).
- Harness: running 2.1.345 · fleet UNIFORM (29 of 30 panes read) · installed 2.1.345 (SAME).
- Recommendations from 2026-12-10: the drift cycle, executed (`1550039`, `b93d4e8`; #76 and #75 closed). `A-124` shape, executed by the orchestrator's answer (bus 07d7e876), build carrying today → P3. Revenue, carrying today (below).

### Drift cycle for issue #77 (steward cadence, before the selection)

Upstream's maintainer pass of 10 to 11 December runs from 19:49Z on 10 December to `fe73372` (an upstream sha; it does not exist in this repo) at 09:05Z on 11 December, about 60 commits. Nothing followed it in the next six and a half hours, so it resolves once at that tip. `reverify --check` (`tmp/drift-1211/check-before.txt`, local): 24 CHANGED (README.md and 23 constant files), 0 ADDED, 0 REMOVED. <!-- pragma: allowlist sha -->

Each added or edited table row was checked against a source it cites by three read-only helpers, each naming a positive-control token from the same fetch before a value token (`tmp/drift-1211/verify-{A,B,C}.md`, local). Result as recorded: 42 entries, all SUPPORTED, covering the 34 added or edited table rows (corrected at P3 from the 41 the helpers' footers summed to: helper A listed 22 and its footer said 21; Codex claims pass r1); the README's 18 changed summary lines, 55 bound entries, each match a row by value, two on 3b by upward rounding. Several verdicts rest on part of the source, among them 4c on a model's quotation of the Zenodo record page, 20c on the arXiv abstract's C_P ≤ 25 only, 90a's 13999 on the paper's "< 14000", and 99a's quotation of Section 6 of [Rug2026], which was not read. Hashes were not recomputed and no proof or certificate was re-run.

### P3 result

- Drift cycle for issue #77, delivered. Resnap through the shared heavy gate (seven steps, exit 0): mirror 140 files at `fe73372` (an upstream sha), 278 generated pins (24 changed, 0 added, 0 removed), 139 constants. Committed `e355a02` (body claims-passed by Codex before commit; the method sentence and the 41/42 count corrected), then `3e5306b`: the second render trio, the README catch row (32 drifts; the same sentence's row count, already one short since 2026-12-10, corrected to 31 rows covering 32 cycles) and three depth-audit rows re-pointed (A-47-0025, A-47-0091, A-47-0110). Every check leg run on its own after the renders; all exit 0. Pushed; CI `reverify.yml` and `page-check.yml` green on `3e5306b`; Pages built; live fetch of 101a, 99a, 87a and the index shows the new rows. Issue #77 closed by hand with an account comment. <!-- pragma: allowlist sha -->
- `A-126`, shipped in `7ac1d99`: every one of 139 constant pages and the index carries one line, "Upstream marks bounds 'for which the level of available verification is currently at minimal levels' with an asterisk", linked to upstream's README at the mirrored commit. Three Codex rounds: r1 and r2 found the same two defect classes (per-page star detection: 22c missed, 64a's theta^* taken for the mark; README parsing accepted non-definitions), so the shape changed to claim less (line on every page, clause pinned in code, whole-sentence byte check) instead of patching a third time; r3's narrower sentence was adopted. Nine mutations each turned a selftest red. CI green on `7ac1d99`, Pages built, live fetch of the index, 101a, 22c, 64a and 2a: one line each, clause and link present.
- `A-127` minted: no instrument can see a reader meet a changed page; it is what A-126's exposure reads blind against.

**A record-facing finding.** The 100a [Pin2026] row's replay note links issue comment `7568555079` on upstream PR #653. Re-read first-hand: `gh api repos/teorth/optimizationproblems/issues/comments/7568555079` → HTTP 404, and the pull-request comment endpoint → 404 too; positive control in the same API, comment `7568554756` → 200, author weiwenlan, issue #653, and it carries every figure the note quotes. So the note's numbers are supported and its link is dead. It is a citation-quality defect in a mirrored upstream row, found by reading the cited source, the shape the standing prediction names; the drift alarm only listed the row. The mirror keeps upstream's bytes. Telling upstream would be outward contact: not without David's yes.

## Inputs (controllable)

- The drift cycle, above; the `A-126` line, below.

## Outputs (lagging)

- Outside arrivals (`A-59`, G-4's indicator; read through `A-102`'s gate run): 0 of 65 raw issues; 65 ours, 0 outside. Positive control: 65 issues read and 65 classified.

## Recommendation

- `A-124` (the agent-index guard build) did not run this session: the drift cycle and three review rounds on `A-126` took the session under a processor queue of 53 to 100 against a line of 32. It carries to the next session, re-dated at the close.
- The 100a dead replay link is recorded, not sent: telling upstream is outward contact and waits for David.
- Revenue: no step this session. Nothing here charges anyone, and the reader count a price would need does not exist: the only arrival read is 0 issues, and the page carries no analytics.

## On hold pending data

- `A-59` — outside arrivals, readable at N = 1.
- `A-125` — the 23a replay, due 2026-12-14; it follows `A-126` and `A-124` in the primer's order.

## State Appendix

### P1 selection packet

- **Outcome and item:** `A-126` — explain upstream's asterisk on the index and on every constant page, in upstream's own definition.
- **User problem, in the user's words** (`docs/evangelism-bar.md`, the citing reader): "I got this constant from a page ... I don't know if that means it's current." A reader who sees `1.94573*` beside an unstarred `1.3356` cannot tell what the star says about the number they are about to cite.
- **Evidence:**
  - OBSERVED — the 2026-12-10 manager review: `c/101a.html` shows the asterisk with no gloss · one page · read 2026-12-10 · at P5 the same day, 0 matches for asterisk, unverified or minimal verification on that page.
  - OBSERVED — upstream's README line 13 (mirror at `25a0cfb`, an upstream sha; it does not appear in the overnight diff): "Bounds for which the level of available verification is currently at minimal levels will be marked with an asterisk". <!-- pragma: allowlist sha -->
  - OBSERVED — today's batch adds starred rows on 1a, 1b, 3b, 4c, 18a, 24a, 47a, 49a, 50a, 57a, 84b, 85a, 87a, 90a, 99a, 100a and 101a, and removes the star on three cells (1a 1.38, 90a 13999, 101a 3): the mark moves both ways, so a gloss of "unverified" would claim more than upstream means.
  - MISSING — any count of readers who saw a star and misread it. The page carries no analytics.
- **Permission:** `A-126` is open, due 2026-12-11, no card, no park; a page-copy change under the outward gate (one adversarial review and a claims pass before the push).
- **Next action (improve):**

  ```
  node C:/dev/skylark/skylark-site/scripts/show-item.mjs A-126 --items-path C:/dev/skylark/bounds-ledger/continuity/items.json
  ```

- **Acceptance:** after the push, `index.html` and every `c/<id>.html` page that shows an asterisk carries one line quoting upstream's definition, read back from the live Pages site; a renderer selftest assertion for the line is shown failing on the old renderer first; the line never says "unverified".
- **Delivery and encounter:** delivery read by the Pages builds API row for the push tip and a live fetch of `index.html`, `c/101a.html` and `c/84b.html`. Encounter: no instrument; the only arrival that could show is a per-row report through `npm run reports`, readable at N = 1.
- **USER-FACING: yes** — `scripts/render-site.mjs`, `scripts/render-constant-pages.mjs`, `index.html`, `c/*.html`.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice, 5: `A-102` (read today, 0 arrivals), `A-81`, `A-89`, `A-93`, `A-98`. `A-124` is due and carries into P3 as substrate.
  - (b) owed child rows in the orchestrator's ledger: none — read "rows owed to you", 0 of 865.
  - (c) state reads CROSSED: none — read stale-actionable (0 of 40) and missingLinkedCommits (0 of 0, nothing swept).

### Close

ACTION: COMPLETED · item A-126 · P3 msgId a07bd6ae. The acceptance in force was met: the line is on the index and all 139 constant pages (the review accepted every page over every starred page, since the detector it assumed misread 22c and 64a), it quotes upstream's clause, a selftest assertion went red on targeted mutations, and the live Pages site reads it back (`tmp/drift-1211/live-a126.mjs`, five pages, one line each). The manager review (bus 132b0874) found no defect and confirmed nothing went upstream.

Changed since the P3 post: nothing in the product. The ledger delta, each through `continuity-edit.mjs`, all exit 0:

- Hygiene draft, 5 lines: A-102, A-89 and A-93 ACCEPTED as drafted (re-dated to 2026-12-18); A-81 AMENDED from UNDECIDED (the candidate check was not done today; re-dated to 2026-12-19, the next two-weekly run); A-98 AMENDED (the helper's exit 1 was confounded by the lane's own edit; on the quiet tree `node scripts/check-import-inert.mjs` printed "45 of 45 checked module(s) under scripts/ and scripts/lib/ are inert on import", exit 0; re-dated to 2026-12-18).
- The draft's READ-MUTATED lines (A-93 on `scripts/lib/star-definition.mjs` and `scripts/render-constant-pages.mjs`, A-98 on `scripts/render-constant-pages.mjs`) were the lane's own A-126 edits, made while the helper ran. Its checks: wait-justification PASS (3 of 150 rows carry one), engineering-zero PASS (0 findings for this lane).
- A-124 re-dated to 2026-12-12: not started; the session went to the drift cycle and three review rounds on A-126 under a processor queue of 53 to 100 against the 32 line.
- A-126 set to `monitoring` and dated 2026-12-18 beside A-127: shipped, but its encounter read is blind.
- A-127 minted at P3 (the blind-encounter bug row), open, dated 2026-12-18.

Due gates: `check-due-gates-dispositioned.mjs` (no flag) prints "snapshot: tmp\due-gates-snapshot.json — CURRENT (taken 2026-12-11)" and "RESULT: PASS (exit 0)".

Pending reads: A-124 build, next session; A-125, the 23a replay, 2026-12-14; A-126 and A-127, 2026-12-18; A-102, A-89, A-93 and A-98, 2026-12-18; A-81, 2026-12-19.
