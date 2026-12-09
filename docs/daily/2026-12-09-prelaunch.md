---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-09
lifecycle_stage: launched
last_deploy: "fb2966e (as of 2026-12-09 P1; page-check.yml GREEN and reverify.yml RED at fb2966e, the red being the drift alarm, issue #74; no Render service)"
on_hold_items: 2
top_action_today: the 26 constant pages whose bounds upstream changed on 3-9 December show the new values with the right dates, and the two new constants (99a, 100a) get pages
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-09

## BLUF

Upstream's maintainer merged a large batch overnight: 26 constant pages need new values and two new constants (99a, 100a) need pages. Every changed value was checked against its source and the update is built, but it is not public yet: the machine stayed too busy to finish the last render, so it goes out next session.

## What changed

### P3 result

- Source verification (issue #74), by the lead's own reads; no helper could start (the processor queue read 26 to 95 against the cap of 12 through the morning). Record: `tmp/drift-verify-2026-12-09.md` (local). 35 changed table rows: 35 SUPPORTED, 0 NOT SUPPORTED, each with its source's HTTP 200 as the control and the row's own value found in it. The three pins CI reported BROKEN (`pin:1a:L`, `pin:22a:U`, `pin:71a:L`): each SUPPORTED; in all three the number did not move and upstream removed the candidate asterisk after an outside check, read in the upstream thread the row cites. New pages: 99a's 7/20, 0.3616… and 0.37193 and 100a's 0.554087 read in their sources; 100a's lower bound 1/2 (a 1973 paper) UNRESOLVED. Hashes not recomputed.
- Resnap through heavy-run (orchestrator's answer to consult `6eb2e7ae`): admitted after 1177 s held, all six steps exit 0, held 2m30s. Committed `5b1ac7b` (local, NOT pushed): 139 files @ `5e298c1` (an upstream sha), 138 constants, generated pins 272 → 276 (28 changed, 4 added, 0 removed), open pull requests 5. <!-- pragma: allowlist sha -->
- Second render pair and the `verify:steps` legs: one runner, through heavy-run. Stopped twice without starting (the queue stayed over 12 for 1187 s, then 1083 s). Carried to P5.
- Hygiene helper: dispatched once the queue read 9.3; draft `tmp/hygiene-draft-bounds-ledger-2026-12-09.md`, 15 lines; engineering zero 0 findings; no expired wait; READ-MUTATED none.

<!-- findings:begin -->
- `A-122` (the PostHog parity read) cannot be answered by its stored read: `tmp/a120/readback-real.mjs` looks back 1 day and the events were sent 2026-12-07T01:44Z. The hygiene draft leaves it for P5 to re-date or hold.
- Upstream's 99a page lists 0.37193 [HT2025] as its last upper row, which is weaker than the 81/224 ≈ 0.36161 above it; our generated pin asserts listing position, not the record, so `pin:99a:U` is that weaker row by design.
<!-- findings:end -->

### P1 selection packet

- **Outcome:** a reader about to cite one of 26 constants (1a, 1b, 9a, 10c, 18a, 22a, 31b, 33a, 34a, 38a, 39a, 41b, 42a, 47a, 55a, 57a, 59a, 71a, 72a, 80a, 82a, 86a, 89d, 93a, 94a, 98a) sees the bound upstream listed on 3-9 December, with a "changed" date, instead of the value from 8 December. Two constants upstream added (99a, Levine's hat game for two players; 100a, the density of planar sets avoiding a unit equilateral triangle) get pages for the first time. In the reader's words (`docs/evangelism-bar.md`): "I cited a bound and a referee told me it had been improved. I had no way to know." Item: the drift cycle for issue #74 (the steward cadence).
- **Evidence:**
  - OBSERVED · `node scripts/reverify.mjs --check` (exit 1, `tmp/reverify-check-2026-12-09.txt`, local; snapshot `924b677` → live `5e298c1`, both upstream shas; neither is a commit of this repo) · 27 `CHANGED` lines (upstream's README and 26 constant files) and 2 `ADDED` (99a, 100a). <!-- pragma: allowlist sha -->
  - OBSERVED · compare API (`gh api repos/teorth/optimizationproblems/compare/924b677…main`), read at P1 · 95 commits ahead (`total_commits` 95, an uncapped count), oldest committer date 2026-12-03T10:13:39Z (a branch commit merged later), newest 2026-12-09T08:53:26Z. Most of the merges are one maintainer pass, 02:08Z to 02:21Z on 9 December. Upstream pushed nothing in the six hours after 08:53Z, so the burst rule allows resolving once, at `5e298c1`. <!-- pragma: allowlist sha -->
  - OBSERVED · CI run 48270432727 (`reverify.yml`, scheduled, at `fb2966e`) · the drift and claims steps failed; the claims step printed 3 BROKEN generated pins: `pin:1a:L`, `pin:22a:U`, `pin:71a:L`. Issue #74 was opened by that run at 09:25:44Z.
  - OBSERVED · `node C:/dev/skylark/skylark-site/scripts/check-ci-status.mjs --workflow reverify.yml` (exit 3, RED at `fb2966e`, the drift alarm); `--workflow page-check.yml` exit 0, GREEN.
  - OBSERVED · `npm run reports` (exit 0, `tmp/reports-2026-12-09.txt`, local) · 0 outside arrivals of 62 raw issues; parts reconcile (62 ours + 0 + 0). This is the bar's metric; it stays at 0.
  - positive control: that same run fetched 62 issues and classified every one, so its 0 comes from a probe that sees issues.
  - MISSING · the source verification for this cycle. Read-only helpers will read each added or changed row's cited source, the method used on 12-08; held at P1 because the processor queue read 27, 29 and 34 against the cap of 12.
  - HYPOTHESIS · that readers use a page's "changed" date when deciding whether to cite. No reader is measured (the page carries no analytics; card 9a0b579e keeps it that way).
  - MISSING · page readership: nothing measures it.
- **Permission:** the drift cycle is the steward cadence (CLAUDE.md, "drift cycle if red") and needs no card. It is public on push, so the commit bodies get a claims pass before the push. No row is parked; no card is open on it.
- **Next action:** deliver built value (the refreshed mirror). In order: (1) source verification by read-only helpers, one per group of constants, each verdict with a positive control; (2) `npm run resnap`, commit, then the second `render-site.mjs` and `render-constant-pages.mjs` after that commit; (3) `node scripts/check-audit-lines.mjs` (a resnap that adds a row above an audited one moves that entry), then each `verify:steps` leg after `check:drift` on its own; (4) `A-121` part 2 if time remains (due 12-13). Close #74 by hand with a comment naming the resolving sha.

  ```
  npm run resnap
  ```

- **Acceptance:** every changed or added row's cited source read with a verdict, and none NOT SUPPORTED left unexplained; `reverify --check` exits 0 at the new snapshot; each `verify:steps` leg exits 0 after the second render (each run on its own); `c/99a.html` and `c/100a.html` exist live; the 26 changed pages carry their new pinned values after the Pages build.
- **Delivery and encounter checks:** after the push, the builds API shows a row for the push tip, `npm run served` (`W-13`, the served-bytes check) reads the published files, and the changed pages are fetched live and grepped for their new values. Encounter: no page analytics exist, so it stays unmeasured. The event that would show it is an outside issue filed through a row's report link, readable at N = 1 through `npm run reports`.
- **USER-FACING: yes.** Paths: `ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `ledger/open-pull-requests.json`, `README.md` (state block and catch table), `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`, and `continuity/depth-audit.json` if an audited entry moves.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice: 12 — `A-110`, `A-112`, `A-113`, `A-114`, `A-115`, `A-122`, `A-70`, `A-91`, `G-5`, `W-19`, `W-20`, `W-8`. From the morning snapshot `tmp/due-gates-snapshot.json` ("14 gate(s) due on/before 2026-12-09"); the other two, `A-59` (read above) and `W-13` (the delivery check), bear on the choice.
  - (b) owed child rows: none — read the orchestrator ledger index (kickoff: 0 of 865 owner-stamped rows name this lane).
  - (c) state reads marked CROSSED: 1 — stale-actionable (7d), 4 of 37 considered (the kickoff read carries the count, not the ids). HEAD CI for `reverify.yml` is RED (live read above); the red is the drift alarm, resolved by the drift cycle.

### Section 0

- Primer: `docs/cold-starts/2026-12-08.md` (written yesterday; today's absent, as expected). Banner followed; it agrees with the kickoff.
- Listener: SSE alive (hello 2026-12-09T14:40:41Z), idle wake armed by tool call, waker ranks 1-3 running.
- Codex: GREEN (the kickoff's machine-level probe, 2026-12-09T15:03:04Z).
- CI: `reverify.yml` RED at `fb2966e` (drift alarm, issue #74); `page-check.yml` GREEN. Deployed-sha drift: not applicable; this is a Pages lane with no Render service, so the fleet read sweeps nothing for it (neither a stop nor a pass).
- Harness: running 2.1.340 · fleet UNIFORM (28 of 29 panes read) · installed 2.1.340 (SAME).
- Cycle rotation: no product-love cycle picks this lane today (exit 0).
- Yesterday's recommendations: (1) P3 resnap, `A-47` sentence, Codex round and claims pass: executed (`ccfa99d`, `7224426`, `783ce49`, `299aec9`). (2) Revenue, no step: carried; answered below.
- Recurring finding from 12-08, bearing on today: "a sentence stating more than its record supports". Every sentence in this packet names the command or file it comes from.
- `W-7` — the instrument read against its own claim: the drift issue the alarm files is meant to name what drifted. Today's title is cut at "constan" and its body is cut at GitHub's issue limit, so issue #74 names neither the file count (29) nor the broken pins in a form a reader sees first; the run log has both. On a small drift it names everything. Instrument-facing; not changed today.

## Inputs (controllable)

- The drift cycle, above.

## Outputs (lagging)

- Outside arrivals (`A-59`, G-4's indicator): 0 of 62 raw issues today. Positive control: 62 issues read and all 62 classified.

## Recommendation

- P3, in order: source verification, resnap and the second render pair, the audit-line check, each leg on its own, then a claims pass on the commit bodies before the push.
- Revenue: no step this session. Nothing here charges anyone, and the reader count a pricing step would need does not exist: `A-59`'s read today is 0 outside arrivals, and it counts GitHub issues, not page readers.

## On hold pending data

- `A-59` — outside arrivals, readable at N = 1.
- `A-122` — the PostHog parity read, due today, listed as a hygiene input.

## State Appendix

- Written at P1; the close rewrites this section from live commands.
- At P1: HEAD `fb2966e`, `git status` clean apart from untracked `tmp/`; issue #74 open.
- At P5 (10:29 MT): `origin/main` is `fb2966e`; the drift commit is local and unpushed (`git -C C:/dev/skylark/bounds-ledger log --oneline origin/main..HEAD`); issue #74 open; newest `reverify.yml` run 48270432727 at `fb2966e`, failure (the drift alarm). Nothing public changed today.

### Close

- ACTION: DEFERRED — the processor-queue cap stopped the second render and the verify legs twice, so the drift commit was not pushed · trigger next session or the next heavy-run admission · item issue #74 · P3 0658e3c6.
- Since the P3 post: 100a's lower bound 1/2 is SUPPORTED through Czifra et al. (arXiv 2611.23097, §6), which quotes the opening example of the 1973 paper [EGMRSS1973] and states m_Δ(ℝ²) ≥ 1/2; the 1973 scan itself was not read. So the value goes live as written, with no "not yet verified" hold.
- The drift commit was re-parented above the close commit so the close could be pushed alone; its P3 sha `5b1ac7b` is kept on branch `drift-74-hold`. <!-- pragma: allowlist sha -->
- Dated carry for the two P1 review conditions, next session or the next heavy-run admission, in this order: second render pair; the `verify:steps` legs each on its own; Codex read-only claims pass on the drift commit's body; push; "reverify.yml green in CI on the pushed commit"; "#74 closed by hand naming the sha"; builds API row; live fetch of `c/99a.html`, `c/100a.html` and two changed pages.
- Hygiene draft: 15 lines, 2 accepted · 13 amended · 0 rejected. Amended: every drafted `--extend` became `--set` on each clock the row carries (A-113's `expiresOn` included); A-113 and A-115 (UNDECIDED) re-dated to 12-16 and 12-23 with reasons; W-19 re-dated without the readCommand re-point (owed). Accepted: the two stale-actionable lines answered by the same writes (W-20, A-114). READ-MUTATED: none. Wait-justification: "RESULT: PASS — 3 of 147 row(s) carry `waitJustification`; 0 warn / 0 info". Engineering zero: "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable".
- Ledger delta: re-dated A-110, A-112, A-113, A-114, A-70, A-91, G-5, W-19, W-8, A-122, A-59 to 2026-12-16; A-115 and W-20 to 2026-12-23; W-13 to 2026-12-10; each with a dated note. A-122 was not read: its stored read is a template, and the script it names looks back 1 day.
- Due gates: `check-due-gates-dispositioned.mjs` "verdict: CLEAR — every gate due at Phase 0 was dispositioned", snapshot CURRENT (taken 2026-12-09).
- Receipt: P3's line stands (USER-VISIBLE: none).
- Pending reads: `A-119` and `A-47` 2026-12-10; `W-13` 2026-12-10 (after the push); `A-121` 2026-12-13; `A-78` 2026-12-14; `A-122`, `A-59` and the other re-dated rows 2026-12-16; `A-115`, `W-20` 2026-12-23.
- Dependabot open alerts, `gh api repos/u00dxk2/bounds-ledger/dependabot/alerts?state=open --jq length`: 0. No Sentry project is registered for this lane.

### Close (round 2, clock read 13:52 MT)

- ACTION: COMPLETED · item issue #74 · P3 bus msgId c93e1823 (the catch-up post, superseding 7d91747e). #74's drift is live at `1f508d1` (resnap `5cb7184`, follow-up `1e7178b`), closed by hand naming `5cb7184`. An off-rail build David asked for went out in the same push: `constants.json` and `llms.txt` for AI agents (`cfad8ee`, `16225a2`, `0ab8f9d`, `1f508d1`).
- Since round 1's close: the drift commit's message was corrected after a Codex claims pass (FIX FIRST on the method paragraph and the 100a sentence), so its sha changed from `5b1ac7b` to `5cb7184`; `drift-74-hold` is deleted. <!-- pragma: allowlist sha --> The second render turned three legs red, each a drift leftover: four A-47 audit rows MOVED, a render-constant-pages selftest control reading one of them, and the README counts. All three were fixed in `1e7178b`.
- Evidence at the push tip `1f508d1`: npm test and all 13 `check:*` legs exited 0 before the push, each run on its own; `gh run list --commit 1f508d1…` showed reverify, page-check and pages-build-deployment as success; the builds API read `built`; live fetches returned 200 for `constants.json` (138 entries, mirror `5e298c1`, an upstream sha), `llms.txt` and the `c/` pages for 99a, 100a, 1a and 22a. <!-- pragma: allowlist sha -->
- Reviews: six Codex runs dispatched, five returned (r2 hit the account's usage limit); every returned round said FIX FIRST and every finding was dispositioned before any change. Full list in bus msgId c93e1823.
- David's two rulings this session are on the bus, verbatim, at 74612b3e and fa9ad728. This repo paraphrases his words rather than quoting them (public-tree rule, `check-quoted-replies.mjs`), which is why the primer cites the bus ids instead of quoting.
- Hygiene draft: round 1 applied it (all 15 lines; see the Close above); round 2 repeats none of it. Due gates: `check-due-gates-dispositioned.mjs` "verdict: CLEAR — every gate due at Phase 0 was dispositioned", snapshot CURRENT (taken 2026-12-09).
- Ledger delta: minted `A-124`, one read-only Codex round on the guard fixes in `0ab8f9d..1f508d1`, which went public with no cross-family reader after round 3. Due 2026-12-10.
- Receipt: USER-VISIBLE — `constants.json`, `llms.txt`, the 99a and 100a pages and the 26 constant pages #74 changed are public.
- Pending reads: `A-124`, `W-13`, `A-119` and `A-47` 2026-12-10; `A-121` 2026-12-13; `A-78` 2026-12-14; the rest 2026-12-16 or later.
- Dependabot open alerts (same command, re-read at 13:52 MT): 0.
