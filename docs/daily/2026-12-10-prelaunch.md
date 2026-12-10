---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-10
lifecycle_stage: launched
last_deploy: "578864f (as of 2026-12-10 P1; HEAD = origin/main; page-check.yml GREEN and reverify.yml RED at 578864f, the red being the drift alarm, issue #76; no Render service)"
on_hold_items: 2
top_action_today: a new constant page (101a) and new or re-annotated records on nine constant pages (1a, 1b, 1d, 3a, 23c, 42a, 53a, 99a, 100a), from upstream's merges of 10 December
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-10

## BLUF

Upstream's overnight changes are live: a new page for constant 101a and updated rows on nine others, each checked against its source first. The agent-index guard redesign moves to next session.

## What changed

### P3 result

- Drift cycle for issue #76, delivered. Resnap through the shared heavy gate (all seven steps exit 0; `tmp/drift-1210/resnap-out.txt`, local): mirror 140 files at `25a0cfb` (an upstream sha), 278 generated pins (276 before; 9 changed, 2 added, 0 removed), 139 constants. <!-- pragma: allowlist sha --> Committed `1550039`, then the second render trio, the README catch row (31 drifts, 139 constants) and the `A-47-0068` re-point (3a, line 30 → 31) in `b93d4e8`. Pushed; `origin/main` = `b93d4e8`.
- Each leg run on its own after the second render (`tmp/drift-1210/legs.txt`, local): `npm test` and every `check:*` leg in `verify:steps` exit 0, except `check:state` and `check:lines`, which exited 1 before the README row and the re-point, and exit 0 after both (`tmp/drift-1210/rerender.txt`).
- Codex claims passes, read-only, gpt-6.2-sol at effort high, banner workdir MATCH both times. Round 1 (on the drift commit body and the catch row): FIX FIRST, wording only; five sentences narrowed to the reviewer's own words, and the commit was re-messaged to `1550039` before pushing (it had been `d9e3b02`). Round 2: FIX FIRST on one real defect (below), which was fixed by rendering again, plus one more narrowing in the catch row.
- Delivery: Pages build `b93d4e8` "built"; CI `reverify.yml` and `page-check.yml` both succeeded on `b93d4e8` (`check-ci-status.mjs --sha`, exit 0 each); `npm run served` exit 0, "63 checked — 63 served, 0 in flight, 0 stale, 0 unreachable". Live fetches (`tmp/drift-1210/live-check.txt`, local): `c/101a.html` and the nine changed pages HTTP 200, each new or edited row present with upstream's asterisk beside its value; live `constants.json` lists 139 constants at mirror `25a0cfb` (the manager's open count, measured).
- Issues #76 and #75 closed by hand with comments naming `1550039` and `5cb7184`; 0 open issues after.
- `A-124` — the agent-index guard rebuild — re-dated to 2026-12-11 under the orchestrator's allowance; the accepted design is written into the row's trigger.
- `A-125` — one independent replay for upstream's constants list — minted on David's yes (board card fd3c239e, 08:55 MT); step 1 done by a read-only helper: 23a's order-2396 Hadamard matrix picked (an exact check that every pair of rows agrees in half its entries). Its facts are not yet verified by the lead.
- Hygiene helper: draft `tmp/hygiene-draft-bounds-ledger-2026-12-10.md` (local); six due rows drafted; engineering zero PASS; no expired wait.

<!-- findings:begin -->
- The drift commit was re-messaged (`d9e3b02` → `1550039`) AFTER the second render had run, and six new feed entries had already embedded the old sha in their ids and links; it would have published links to a commit that was never pushed. Codex round 2 caught it; the three renders were run again after the amend, and a search of every file outside `tmp/` finds `d9e3b02` 0 times (positive control: `1550039` found 37 times in 8 files). Instrument-facing.
- The P1 packet above calls the new rows "asterisked records". Upstream's asterisk means only that the available verification is minimal (its README, line 13); several of these rows are also not the best bound on their page. The commit body and the README row say it that way; the packet's wording is left as written at P1.
<!-- findings:end -->

### P1 selection packet

- **Outcome:** a reader about to cite one of nine constants sees what upstream recorded on 10 December, with a "changed" date: new asterisked records on 1a (lower 1.38), 3a (upper 1.312228…), 23c (upper 2), 42a (lower 0.502), 53a (upper 56/17) and 99a (upper 17/48), and a recorded outside replay on 100a, 1b and 1d. One constant upstream added (101a, the cutoff for the Erdős–Gyárfás balanced-coloring conjecture, upper 2^143) gets a page for the first time. In the reader's words (`docs/evangelism-bar.md`): "I cited a bound and a referee told me it had been improved. I had no way to know." Item: the drift cycle for issue #76 (the steward cadence).
- **Evidence:**
  - OBSERVED · `node scripts/reverify.mjs --check` (exit 1, `tmp/reverify-check-2026-12-10.txt`, local; snapshot `5e298c1` → live `25a0cfb`, both upstream shas; neither is a commit of this repo) · 10 `CHANGED` lines (upstream's README and 9 constant files) and 1 `ADDED` (101a). <!-- pragma: allowlist sha -->
  - OBSERVED · upstream commit list (`gh api repos/teorth/optimizationproblems/commits?per_page=15`, read at P1) · the burst ran 08:42Z to 09:05:36Z on 10 December; the last commit, `25a0cfb`, is a queue note, and nothing followed it in the six hours before the read. The burst rule allows resolving once, at `25a0cfb`. <!-- pragma: allowlist sha -->
  - OBSERVED · CI run 48514143317 (`reverify.yml`, scheduled, at `578864f`) · the drift and claims steps failed and every self-test passed; issue #76 was opened by that run at 09:25:05Z. A local `node scripts/check-claims.mjs` (exit 1, `tmp/check-claims-2026-12-10.txt`) prints 4 BROKEN generated pins: `pin:100a:U`, `pin:1b:U`, `pin:1d:U`, `pin:23c:U`.
  - OBSERVED · source verification, done at P1 by the lead's own reads (record `tmp/drift-verify-2026-12-10.md`, local) · 10 added table rows: 10 SUPPORTED, 0 NOT SUPPORTED. Six by an automatic search for the row's value in its pinned source; three by hand where the token was weak (23c's 3 and 2, 99a's 17/48); one by hand where the automatic search missed (53a's 56/17, in the source README's theorem table). The four replay notes (100a, 1b, 1d, 42a): each SUPPORTED by the replay's own log or comment, which prints the integer and position the row quotes. In 100a, 1b and 1d the pinned value did not move; the pin broke on the appended replay sentence (editorial drift). 101a: each upper bound matches the hypothesis of its cited Lean theorem (`255*2^136 ≤ r`, `15*2^140 ≤ r`, `2^143 ≤ r`); the lower bound 3 holds by definition. Each source answered HTTP 200; hashes not recomputed.
  - OBSERVED · `npm run reports` (exit 0, `tmp/reports-2026-12-10.txt`, local) · 0 outside arrivals of 64 raw issues; parts reconcile (64 ours + 0 + 0). This is G-4's indicator; it stays at 0.
  - positive control: that same run fetched 64 issues and classified every one, so its 0 comes from a probe that sees issues.
  - HYPOTHESIS · that readers use a page's "changed" date when deciding whether to cite. No reader is measured (the page carries no analytics; the bar says the metric is NOT MEASURABLE, `docs/evangelism-bar.md:120`).
  - MISSING · page readership: nothing measures it.
- **Permission:** the drift cycle is the steward cadence (CLAUDE.md, "drift cycle if red") and needs no card. It is public on push, so the commit body gets a claims pass before the push (David's ruling of 12-09, bus fa9ad728: push only after the Codex review and its fixes). No row is parked; no card is open on it.
- **Next action:** deliver built value (the refreshed mirror). In order, after the P3 review: (1) `npm run resnap`, commit, then the second `render-site.mjs`, `render-constant-pages.mjs` and `render-agent-index.mjs` after that commit; (2) `node scripts/check-audit-lines.mjs`, then each `verify:steps` leg after `check:drift` on its own; (3) a read-only Codex claims pass on the commit body; (4) push, then close #76 and the stale #75 by hand, each naming its resolving sha (#75 is the 12-09 drift, resolved by `5cb7184` and green from `1f508d1` on).

  ```
  npm run resnap
  ```

- **Acceptance:** `reverify --check` exits 0 at the new snapshot; each `verify:steps` leg exits 0 after the second render (each run on its own); `c/101a.html` exists live; the nine changed pages carry their new pinned values after the Pages build; `constants.json` lists 139 constants.
- **Delivery and encounter checks:** after the push, the builds API shows a row for the push tip, W-13 (the served-bytes check, `npm run served`) reads the published files, and the changed pages are fetched live and searched for their new values. Encounter: no page analytics exist, so it stays unmeasured. The event that would show it is an outside issue filed through a row's report link, readable at N = 1 through `npm run reports`.
- **USER-FACING: yes.** Paths: `ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `ledger/open-pull-requests.json`, `README.md` (state block and catch table), `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`, `constants.json`, `llms.txt`, `sitemap.xml`, and `continuity/depth-audit.json` if an audited entry moves.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice: 6 — `A-118`, `A-119`, `A-45`, `A-47`, `A-77`, and W-4 (the self-test count in CI, whose last read TIMED OUT at the 300000 ms cap). From the morning snapshot `tmp/due-gates-snapshot.json` ("8 gate(s) due on/before 2026-12-10"); the other two bear on the day: `A-124` (read below) and W-13 (the served-bytes check; read below, and the delivery check). `A-118` has never been run.
  - (b) owed child rows: none — read the orchestrator ledger index (kickoff: 0 of 865 owner-stamped rows name this lane).
  - (c) state reads marked CROSSED: 3 — dated gates due today, 8 of 8 (above); board cards carrying David's word, 1 (a6a035a0, skylark-site's SendGrid card, which names no item of this lane); HEAD CI for `reverify.yml` RED (the drift alarm, resolved by the drift cycle).

### A-124 — the Codex round on the agent index's guard fixes

- Round 4, read-only, gpt-6.2-sol at effort high, through `tmp/codex-review-launch.mjs`: banner workdir MATCH, Codex exit 0. Prompt, diff and verdict under `tmp/agent-index/review/r4/` (local). Verdict: FIX FIRST.
- (1) Dangling output symlink refusal: DOES NOT HOLD [REPRODUCED]. Dangling links, live links and directories are refused; an `lstat` error other than "missing" (simulated EACCES) still reaches the write, and a link swapped in after the guard redirects it.
- (2) Real-path containment: DOES NOT HOLD [REPRODUCED]. The comparison folds case, so on a case-sensitive filesystem a link to `../BOUNDS-LEDGER/c` passes as inside the tree.
- (3) Diagnostics that never coerce a rejected value: HOLDS [REPRODUCED].
- Disposition: this is the third round to find a defect in the same guard class (output and link containment), so by `A-124`'s own trigger and portable rule 2 it is not patched a third time. Proposed shape, for the orchestrator: claim less. Write each output to a temporary file in the same folder and rename it over the target, so a link at the target is replaced rather than followed, and refuse on any `lstat` error except "missing"; and drop the real-path check, so that `--check` reads only paths listed as regular tracked files (`git ls-files -s`, mode 100644). Not built until that is agreed.

### Section 0

- Primer: `docs/cold-starts/2026-12-09.md` (written yesterday; today's absent, as expected). Banner followed; it agrees with the kickoff.
- Listener: SSE alive (hello 2026-12-10T14:59:34Z), idle wake armed by tool call, waker ranks 1-3 running.
- Codex: GREEN (the kickoff's machine-level probe, 2026-12-10T15:10:28Z; round 4 ran on it).
- CI: `check-ci-status.mjs --workflow reverify.yml` exit 3, RED at `578864f` (drift alarm, issue #76); `--workflow page-check.yml` exit 0, GREEN. Deployed-sha drift: `check-deployed-sha-drift.mjs --service bounds-ledger` exit 1, "no Render service matches" (45 services read); this is a Pages lane, so the read sweeps nothing for it (neither a stop nor a pass).
- Harness: running 2.1.341 · fleet UNIFORM (29 of 30 panes read) · installed 2.1.341 (SAME).
- Cycle rotation: no product-love cycle picks this lane today (exit 0).
- Yesterday's recommendations: (1) P3 order (verification, resnap, second render pair, legs, claims pass, push): executed (`5cb7184`, `1e7178b`, pushed at `1f508d1`). (2) Revenue, no step: carried; answered below.
- Recurring finding from 12-09, bearing on today: "a sentence stating more than its record supports". Every sentence in this packet names the command or file it comes from. The 12-09 Q12 carry (owner: the fix session, 2026-12-10) was not chased at P1.
- `W-7` — the instrument read against its own claim: `check-claims.mjs` labels a pin BROKEN, and AGENTS.md glosses BROKEN as "the pinned string is gone (a record moved)". Today three of its four BROKEN pins (100a, 1b, 1d) are rows whose value did not move; upstream appended a replay sentence to the row. The instrument is right to fire, because the pin promises the row's bytes; the gloss "a record moved" claims more than the instrument measures. Instrument-facing; not changed today.
- Grok candidate (cross-lane check): none minted. The candidate ("an independent replay for upstream's constants list") is already being done by an outside party: today's drift records W. Wei's replays on 100a, 1b, 1d and 42a. Its plan needs David's card, and this session's time goes to the drift cycle and `A-124`.

## Inputs (controllable)

- The drift cycle, above; `A-124`'s round 4, above.

## Outputs (lagging)

- Outside arrivals (`A-59`, G-4's indicator): 0 of 64 raw issues today. Positive control: 64 issues read and all 64 classified.
- W-13 (the served-bytes check): `npm run served` exit 0, "76 checked — 76 served, 0 in flight, 0 stale, 0 unreachable" (`tmp/p1-1210-served.txt`, local).

## Recommendation

- P3, in order: resnap and the second render trio, the audit-line check, each leg on its own, then a claims pass on the commit body before the push; close #76 and #75 by hand.
- `A-124`: agree the shape change above before any code moves.
- Revenue: no step this session. Nothing here charges anyone, and the reader count a pricing step would need does not exist: today's arrivals read is 0, and it counts GitHub issues, not page readers.

## On hold pending data

- `A-59` — outside arrivals, readable at N = 1.
- `A-124` — the guard shape change, pending the orchestrator's answer.

## State Appendix

- Written at P1; the close rewrites this section from live commands.
- At P1: HEAD `578864f` = `origin/main` (`git rev-parse HEAD origin/main`); `git status --short` printed nothing (`tmp/` is ignored); issues #75 and #76 open.
### Close

- ACTION: COMPLETED · item A-2 (the drift-resolution log, issue #76) · P3 b9229b5d. The acceptance condition was met: `reverify --check` exits 0 at the new snapshot; every leg exited 0 after the second render; `c/101a.html` is live; the nine changed pages carry their new rows; live `constants.json` lists 139.
- Since the P3 post: the manager's review (bus msgId 23fa8a18) found that no page explains upstream's asterisk. Measured: `c/101a.html` has 0 matches for asterisk, unverified or "minimal verification", and neither `scripts/render-site.mjs` nor `scripts/render-constant-pages.mjs` contains the word. Minted `A-126` (the asterisk line), due 2026-12-11, with upstream's own definition rather than the review's suggested "not yet independently checked", because upstream keeps the mark on some rows after an outside replay.
- Ledger delta: hygiene draft 7 lines: 1 accepted (the `A-118` readCommand re-point), 6 amended (each drafted `--extend` re-date was run as `--set` on both expectedSignalBy and nextCheckDate, to 2026-12-17: `A-118`, `A-119`, `A-45`, `A-47`, `A-77`, and W-4 (the CI self-test count)), 0 rejected. `W-13` (the served-bytes check) stamped through `--run` (exit 0) and re-dated to 2026-12-17. `A-124` (the agent-index guard rebuild) re-dated to 2026-12-11 with its design in onTrigger and round 4 recorded. `A-125` (one independent replay for upstream's list) minted, due 2026-12-14, step 1 recorded. `A-126` minted. `continuity/depth-audit.json`: `A-47-0068` re-pointed (in `b93d4e8`).
- Hygiene draft checks, quoted: check-wait-justification "RESULT: PASS — 3 of 148 row(s) carry `waitJustification`; 0 warn / 0 info (exit 0)"; check-engineering-zero "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable (exit 0)". READ-MUTATED: all on W-4's window, every path the concurrent resnap's (README, index, claims.json, open-pull-requests.json, the mirror README, manifest and ten constant files); confirmed by `reverify --check` exit 0 at `25a0cfb` after the resnap.
- Due gates: `check-due-gates-dispositioned.mjs` "RESULT: PASS (exit 0)", "snapshot CURRENT: taken today (2026-12-10); this verdict certifies today's Phase-0 due set of 8 row(s)".
- Pending reads: `A-124` and `A-126` on 2026-12-11; `A-125` on 2026-12-14; the six hygiene rows and `W-13` on 2026-12-17.
- Receipt: P3's line stands (bus msgId b9229b5d).
