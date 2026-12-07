---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-07
lifecycle_stage: launched
last_deploy: "2ca5a68 (as of 2026-12-07 P1; page-check.yml GREEN and reverify.yml RED at 2ca5a68, the red being the drift alarm; no Render service)"
on_hold_items: 2
top_action_today: the 22c page finds the source each tracked row cites, after the overnight upstream refresh
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-07

## BLUF

The 22c, 19a and 25a pages now point each tracked row to its own source instead of saying they cannot find it.

The change landed on top of a refresh that brought in 31 changed upstream files.

## What changed

### P3 result

- Drift cycle (issue #72, closed by hand): `3cd51c8` moves the mirror to upstream's `82efea5` (an upstream sha; it does not exist in this repo), `57c8f18` is the second render. 31 mirrored files changed (upstream's README and 30 constant files), no constant was added, and 35 generated pins changed their expected text (a diff of `ledger/claims.json`, 2ca5a68 against 3cd51c8). Six read-only helpers read the cited source of each added or changed bound row first; none of the bound values disagreed with its source (`tmp/drift-verify-2026-12-07.md`, local). <!-- pragma: allowlist sha -->
- `A-123` (re-point the moved source-line entries), closed: `b882463` re-points 17 entries. `check-audit-lines` went from 81 at their line, 17 moved, 11 changed to 98, 0, 11 (exit 0). The 11 changed entries go to `A-47`.
- `A-121` part 1 (the reference matcher), done: `cfca170`. "Could not match" across `c/*.html` went from 7 lines on 5 pages to 2 (21a, 89c, whose entries sit under `## Contribution notes`). Red-armed by two mutations, each exit 1 on its named assertion.
- Corrective, not progress: `20879ee` re-copies the vendored analytics `scrub.mjs` at 1.1.8 (npm test's analytics-parity leg refused the stale 1.1.4 copy). `ea85e61` and `5df4754` add and correct the README catch-table row (`check:state` refused 27 against 28 cycles).
- Gate: `npm run verify` at `ea85e61`, every leg exit 0. Pushed `2ca5a68..5df4754`. Pages built `5df4754` (builds API, 20:31:07Z). Live read: 22c, 19a and 25a show 0 "could not match"; 21a and 89c show 1 each.
- Codex: round 1 on `cfca170` (code and pages; 1 LOW pre-existing finding carried to `A-47`, 3 DELIBERATE: upstream text mirrored as written), round 2 claims pass on the README row (1 REFUTED, 2 UNVERIFIABLE-HERE, all three corrected in `5df4754`). Dispositions: `tmp/codex-r1-dispositions-2026-12-07.md`, local.

<!-- findings:begin -->
- Correction to the P1 packet and to the `3cd51c8` commit body: upstream's burst did not run "from 06:23Z to 08:58Z". 06:23Z was only the oldest of the twenty upstream commits listed at P1. The compare API counts 83 commits in `82efea5` that the snapshot lacked, the newest at 2026-12-07T08:58:56Z. A count from a capped listing was written as a window. <!-- pragma: allowlist sha -->
- Correction to the P1 packet and to the bodies of `3cd51c8` and `ea85e61`: "29 files" / "28 constant files" is wrong. `reverify --check` printed 31 `CHANGED` lines: upstream's README and 30 constant files. The Codex claims pass caught it.
<!-- findings:end -->

### P1 selection packet

- **Outcome:** a reader of the 22c page (minimum ropelength of a nontrivial knot) sees which entry of upstream's reference list each tracked row cites. Item `A-121` part 1 (the reference-entry matcher). In the reader's words: the page says "[PP2014], which we could not match to exactly one entry in upstream's reference list", and the same for [Schoen2026v9].
- **Evidence:**
  - OBSERVED · `c/22c.html:46-47` at HEAD `2ca5a68`, read 2026-12-07 · both tracked rows print "which we could not match to exactly one entry". This is the live page's text (pushed 12-06).
  - OBSERVED · `node scripts/reverify.mjs --check` (exit 1, `tmp/reverify-check-2026-12-07.txt`; snapshot `5ace500` → live `82efea5`, both upstream shas; neither is a commit of this repo) · 29 files changed (README plus 28 constant files). Upstream's `22c.md` gains a new upper row `[V2026e]` (32.7429351547*), written without a leading pipe, and a new reference entry `* [V2026e] Varlamov, Arseniy. …`, in the same `* [Key]` form the matcher cannot read. After the refresh the 22c upper-bound pin moves to the `[V2026e]` row, so without part 1 the page would print a third "could not match", for the row that just changed. <!-- pragma: allowlist sha -->
  - OBSERVED · upstream commits API (`gh api repos/teorth/optimizationproblems/commits?per_page=20`), read after the drift check · the burst ran from 06:23Z to 08:58Z, and nothing has been pushed in about seven hours since. The burst rule therefore allows resolving once, at `82efea5`. <!-- pragma: allowlist sha -->
  - OBSERVED · `npm run reports -- --send` (exit 0) · 0 outside arrivals of 60 raw issues, parts reconcile (60 ours + 0 + 0). `A-59` (the outside-arrival read) stays at 0.
  - HYPOTHESIS · that readers use the per-row citation to check a row. No reader of the page is measured (the page has no analytics, card 9a0b579e keeps it that way), so this is the bar's reasoning, not an observation.
  - MISSING · page readership: nothing measures it.
- **Permission:** open row, no park, no card. A renderer fix on our own page is ordinary lane work under the outward gate: the commit is public, so it gets the usual read-only Codex round.
- **Next action:** improve. First P3 step, in this order: (1) the drift cycle (the steward cadence; primary-source checks of the new rows are running now as prep), then `npm run resnap` and the second render pair after its commit; (2) `A-123` (re-point the moved source-line entries) against the NEW mirror, because the refresh moves lines again; (3) `A-121` part 1, red-armed.

  ```
  node C:/dev/skylark/bounds-ledger/scripts/extract-pins.mjs --selftest
  ```

- **Acceptance:** on the live 22c page, each tracked row's citation line names its matched entry and none says "could not match" ([PP2014], [Schoen2026v9], and [V2026e] after the refresh); the new selftest goes red when the matcher change is reverted; `render-constant-pages --check` exits 0 after the second render.
- **Delivery and encounter checks:** after the push, the builds API shows a row for the push tip, and the live `c/22c.html` is fetched and grepped for "could not match" (0 hits wanted). Encounter: no page analytics exist, so encounter stays unmeasured. The event that would show it is an outside issue filed against a 22c row, readable at N = 1 through `npm run reports`.
- **USER-FACING: yes.** Paths: `scripts/render-constant-pages.mjs`, a selftest beside it, `c/22c.html` (re-render), and, from the drift cycle, `ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `ledger/manifest*`, `README.md` state block, `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`, `ledger/open-pull-requests.json`; from `A-123`, `continuity/depth-audit.json`.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice: 1 — `A-78` (the OpenAI math-release map, due 12-07; its read is `node scripts/openai-math.mjs`). `A-123` also comes due today but bears on the choice (it runs after the refresh), so it is in the next action, not here.
  - (b) owed child rows: none — read the orchestrator ledger index (kickoff: 0 of 865 owner-stamped rows name this lane).
  - (c) state reads marked CROSSED: none marked CROSSED in the kickoff. One live read disagrees with the kickoff: HEAD CI for `reverify.yml` reads RED live (`check-ci-status --workflow reverify.yml`, exit 3) where the kickoff had UNKNOWN (timeout). The red is the drift alarm (issue #72), resolved by the drift cycle above. `page-check.yml` is GREEN at HEAD.

## Inputs (controllable)

- Section 0: primer `docs/cold-starts/2026-12-06.md` read (banner governs). Listener 🟢 (restart 15:16:29Z, hello received) with the wake armed by tool call. Codex GREEN by the kickoff's probe line (15:26Z). Harness 2.1.337, fleet UNIFORM (27 of 28 panes read), installed SAME. CI: `page-check.yml` GREEN, `reverify.yml` RED (the drift alarm). Deploy drift: NOTHING SWEPT, since this lane publishes on GitHub Pages and has no Render service.
- Recommendations from 2026-12-06: the 22c table-reader change was executed (`d872536`, `6cb7369`); `A-120`, the analytics capture, was executed and closed in analytics session 3; the revenue answer carries (below).
- Standing first-action sends: `npm run upstream -- --send` exit 0, 0 transitions across 3 recorded reports, SUBMITTED. `npm run reports -- --send` exit 0, SUBMITTED. `npm run traffic -- --send` exit 4 on the first run: the snapshot was written but the send did not happen, because the GitHub referrers read hit a TLS handshake timeout (`source-unread`). The one retry exited 0, SUBMITTED `repo_traffic_sampled` uuid `70d81498…`. `node scripts/open-pulls.mjs --fetch` and the render lines are deferred to the refresh, which runs both.
- Analytics: orchestrator message `7f698a51` ("wire PostHog dual-write now") was answered by `3b492710`, the close of analytics session 3. A note for `A-122`: event ids are keyed on the UTC day plus the values (`scripts/lib/analytics-job.mjs:200-209`), so this morning's unchanged `upstream_report_states_read` carries the same uuid as the 01:44Z send (`3bb3ae18…`) and PostHog keeps one. That is a named reason for a SUBMITTED-line count above the PostHog count, not a sender defect.

## Outputs (lagging)

- Outside arrivals: 0 of 60 raw issues, parts reconcile (`npm run reports`). Positive control: the same probe returned 60 issues and classified every one (60 ours + 0 + 0).
- Repo traffic, 14-day window: 8 unique repo viewers, 183 unique cloners (`npm run traffic`; repo views on github.com, not page readers).
- Findings this window: one record-facing candidate set is under check (the overnight upstream rows against their sources); nothing is classified yet.

## Recommendation

- P3, in order: drift cycle and refresh, then `A-123` against the new mirror, then `A-121` part 1 with its red-arm, one Codex round on the public commit.
- Revenue: no step this session. The traffic job event counts GitHub repo viewers (8 in 14 days), not readers of the page, and the page stays tracker-free (card 9a0b579e), so it does not give the reader count the last answer was waiting on (`A-59`).

## On hold pending data

- `A-59` — outside arrivals, readable at N = 1.
- `A-122` — the PostHog parity read, 2026-12-09.

## State Appendix

- Written at P1 and updated at P3; the close rewrites this section from live commands.
- At P3: pushed `2ca5a68..5df4754`; Pages build row for `5df4754` (20:31:07Z).
- Issue #72 `Drift:` (opened 09:25Z by the scheduled run) closed by hand at P3 with a comment naming `3cd51c8`.
- `check-due-gates-dispositioned --snapshot`: "2 gate(s) due on/before 2026-12-07" (`A-123`, `A-78`).
- At the close (13:44 MT, clock read): `git rev-list --count origin/main..HEAD` → 0 before the close commit; `gh issue list -R u00dxk2/bounds-ledger --state open` → none; `grep -c '<tr id=' index.html` → 136.

### Close

ACTION: COMPLETED · item A-121 · P3 7fbbed87 (posted P3 message; the manager review of the P3 work reads COMPLETED against the P1 acceptance, including its added before/after condition).

- Changed since the P3 post: the docs commit `c28f160` pushed; nothing else.
- Hygiene draft: 1 line, 0 accepted · 1 amended · 0 rejected. `A-78` re-dated to 2026-12-14, amended only to add the post-resnap re-run (`openai-math.mjs` exit 0 VALID, same figures; `--selftest` PASS). READ-MUTATED lines: 2 (`README.md`, `ledger/claims.json`), both this lane's own resnap, posted at P3. Wait-justification: "RESULT: PASS — 3 of 147 row(s) carry `waitJustification`; 0 warn / 0 info". Engineering zero: "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable".
- Ledger delta today: `A-123` closed (`b882463`); `A-121` note (part 1 done in `cfca170`); `A-47` note (11 CHANGED entries and the coverage-sentence wording); `A-78` re-dated to 12-14.
- Due-gate verification: "verdict: CLEAR — every gate due at Phase 0 was dispositioned", snapshot CURRENT (taken 2026-12-07).
- Pending reads: `A-122` 2026-12-09, `A-59` 2026-12-09, `A-47` 2026-12-10, `A-121` parts 2-3 2026-12-13, `A-78` 2026-12-14.
- Receipt: the P3 receipt stands unchanged (exposure blind, outcome open).
- UNRESOLVED: the pushed commit body of `3cd51c8` describes three upstream text defects that the P1 packet said would stay local and the P1 review confirmed would. It was written after that review and pushed before the check that caught it. The commit is on the protected `main`; removing the text means rewriting history, which needs the branch ruleset disabled and is David's call. Nobody upstream was contacted.
