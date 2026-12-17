---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-17
lifecycle_stage: launched
last_deploy: "8641537 (as of 2026-12-17 P5; HEAD = origin/main; reverify.yml and page-check.yml GREEN at 8641537; Pages build for 8641537 built 23:09:52Z; no Render service)"
on_hold_items: 2
top_action_today: bring the constant pages and constants.json up to upstream's 17 December tables, once, at a fixed commit
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-17

## BLUF

The pages now show the table they copy as it stood on 17 December, including the page an outside agent cited, which was four days behind this morning.

65 of the 118 changed rows were not checked against their sources, and the commit and the README say so.

## What changed

### Section 0

- Listener: SSE alive (pid 42452, session start 16:10:58Z), wake armed by tool call, waker ranks 1 to 3 armed.
- CI at HEAD `68d92f4`: `reverify.yml` RED. All five failed runs are the drift alarm (one push run on 13 December, four scheduled runs since). `page-check.yml` GREEN (`check-ci-status.mjs`, exit 0). Deployed-sha drift: NOTHING SWEPT, this lane has no Render service (GitHub Pages only).
- The local gate was not run: the lead allows no heavy job yet.
- Codex: GREEN (the kickoff's machine-level probe, 16:10Z). No Codex call in this stage.
- Harness: panes on 2.1.351 · fleet UNIFORM (30 of 30 panes read) · installed 2.1.352 (AHEAD).
- Recommendations from 2026-12-13: the #83 resnap and `W-17` (the weekly newer-papers search) both executed that day; the two Lean readings were held by the review's fallback; `A-121` was re-dated to 2026-12-20.
- Product-love rotation: `check-cycle-rotation.mjs --lane bounds-ledger` prints "no product-love cycle picks this lane today" (exit 0).
- Answered cards: 0 for this lane; the two riders are portfolio-wide.

### Drift for issues #84 to #89

`reverify --check` (local, exit 1, 19:54:43Z) compared our snapshot `e43a740` with live `965c866` (both upstream shas; both are absent from this repo). Upstream is 599 commits ahead, and has committed on every day since our snapshot. <!-- pragma: allowlist sha -->

A read-only count over the downloaded tree at that commit, using this repo's own table rules:

- 84 constant files changed and 8 were added (`36b`, `102a`, `102b`, `102c`, `103a`, `104a`, `105a`, `106a`); none was removed. Upstream's README changed too.
- 324 bound rows are new or reworded, and 45 of our rows are gone or reworded.
- Of our 280 generated pins, 178 are unchanged, 66 move to a newer last-listed row, and 36 have had their own row edited or removed. The 8 new constants add 16 pins.
- No file was refused by the shape or table rules, so the resnap should not stop on one.

`check-claims` (exit 1): "294 claim(s): 256 hold, 36 broken/unreachable, 2 unverified (manual)". The 36 match the count above, reached by a different route.

Upstream also moved its "Recent progress" list out of its README into a new file, `progress.md`, on 14 December. Our mirror covers the README and the constant files, so that list leaves the mirror with this resnap. No script here reads it (searched `scripts/` for "Recent progress" and "progress.md": 0 hits). Positive control: the same search tool over the same folder finds `README.md` in `reverify.mjs`.

### The first outside citation we have found

A GitHub code search for the site's address returns one file outside the owner's repositories: `results/square-lattice-saw/SOURCES.md` in `1337isnot1337/solved-conjectures`, committed 2026-12-15T03:55:13Z. Its opening line says a Codex worker wrote it. It links our [38a page](https://u00dxk2.github.io/bounds-ledger/c/38a.html) among the sources that give numerical inequalities for the constant. No record here shows any contact with that repository. Positive control: the same search also returned this repo's own files.

That page is now out of date. Our 38a lower row reads `2.62937*`; upstream has added six rows since, the last one `2.63330775*`.

### `A-125`, the 23a replay: the pick is gone

Upstream commit `60679e802` (an upstream sha; it does not exist in this repo), 2026-12-15T21:50:22Z, records an independent replay of both matrices behind the 23a row. Our pick of 10 December is therefore spent, and the row's rule is to choose another. <!-- pragma: allowlist sha -->

W-7 — read `npm run reports` against its own claim. Its output calls itself "the thing itself" for the goal about outside parties. It printed 0 outside arrivals of 77 issues today, while an outside party had cited a page two days earlier. The count is right about issues on this repository and cannot see a citation anywhere else; the code search found it.

## Inputs (controllable)

- Reads only in this stage. No helper, no Codex run, no build.

## Outputs (lagging)

- Outside arrivals (`G-4`'s indicator): 0 of 77 issues (`npm run reports`, 77 + 0 + 0 = 77).
- Outside citations found by GitHub code search: 1. The search covers public code GitHub has indexed, and nothing else.
- Google Search Console, 2026-11-04 to the latest day available: 382 impressions, 2 clicks, all on the index page; no constant page has appeared yet.
- Repository views, trailing 14 days: 21 unique viewers (`npm run traffic`; the owner's own views are not deducted).
- Findings, record-facing or instrument-facing: so far today's one finding is instrument-facing (the reports counter cannot see a citation). The drift's pin moves are read after the snapshot.

## Recommendation

- [A — user-visible] Resnap once at `965c866` (an upstream sha; it does not exist in this repo), or at the tip when the build starts if it has moved, and close #84 to #89 by hand. <!-- pragma: allowlist sha -->
- [B] `G-4`: put the 38a citation to David as a card, asking whether it meets the goal.
- [B] `A-103` and `A-104`: close as built, as both rows say to when nobody has arrived by 14 December.
- [B] `A-125`: record the upstream replay, then pick again from the refreshed tables, not from the old list.
- [B] `A-131`, the per-row "what was checked" label: next session. It needs a design and its own review, and today's source checks are the records it would publish.
- Revenue: no paid step this session. What a stranger might pay for is being told when a number they cite moves. The citation is the first sign of who that could be: teams running agents on open problems.

## On hold pending data

- `A-129` — counting readers and agents: nothing can see a visit to the site or a fetch of `constants.json`.
- The outside consult on adoption that David asked for today: the packet is built and waits for the answer.

## State Appendix

### P1 selection packet

- **Outcome and item:** the constant pages, the index and `constants.json` show upstream's tables as of one fixed 17 December commit (`A-2` — the standing drift log).
- **User problem, in the user's words** (`docs/evangelism-bar.md`, the citing reader): "I got this constant from a page ... I don't know if that means it's current."
- **Evidence:**
  - OBSERVED — `reverify --check`, local, 2026-12-17: 84 constant files changed, 8 added; live tip `965c866` (an upstream sha). <!-- pragma: allowlist sha -->
  - OBSERVED — `check-claims`, local: 256 of 294 hold, 36 broken, 2 unverified (manual).
  - OBSERVED — GitHub code search: one outside file cites `c/38a.html`, and that page's lower row is six rows behind. Limits: indexed public code only; how its author found the page is not stated.
  - HYPOTHESIS — agents doing a prior-art search are the readers most likely to arrive. One case supports it.
  - MISSING — any count of readers who reached a stale page (`A-129`).
- **Permission:** the drift cycle is steward cadence (AGENTS.md); no card, no park. Every public text gets one adversarial review before the push.
- **How much fits today:** the whole resnap, with a narrower source check than on 13 December. Read against their sources: the 36 rows whose own text changed, the 16 rows on new constants, and 38a's new lower row, 53 in all. The other 65 moved rows ship as upstream lists them, and the commit says they were not read. This is the practice of `4210b26` and `97944af`.
- **Next action (deliver built value), after the review and when a heavy job is allowed:**

  ```
  npm run resnap
  ```

- **Acceptance:** after the push, `c/38a.html` shows `2.63330775*` or upstream's later row, `c/102a.html` exists, and `constants.json` names the new upstream commit, all read live; the commit names which rows were read and which were not; `page-check.yml` is green on the tip; #84 to #89 are closed by hand, each naming the resolving sha. Upstream is merging daily, so `reverify.yml` may go red again soon after; that is the alarm working.
- **Delivery and encounter:** delivery by the Pages builds row for the push tip, `npm run served`, and live fetches of three changed pages. Encounter: no instrument on the site; a report through a row's link (`npm run reports`) or a new outside file in the code search, each readable at N = 1.
- **USER-FACING: yes** — `ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `ledger/open-pull-requests.json`, `continuity/depth-audit.json`, `README.md`, `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`, `sitemap.xml`, `constants.json`.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice, 25: A-78 (OpenAI release map), A-117 (one gate for history readers), A-129 (count readers), W-11 (search our own record first), A-110 (design pass), A-112 (22 pins to read), A-113 (values in page snippets), A-114 (bounds-region grammar), A-122 (analytics parity), A-130 (route to the upstream community), A-59 (no way to see a reader), A-70 (phone touch targets), A-91 (67a withdrawn preprint), G-5 (the AI-results goal), W-19 (Search Console), W-8 (amended artifacts and approval), A-118 (a misleading heading), A-119 (secret-safe output), A-45 (old values still findable), A-47 (the depth audit), A-77 (filed upstream reports), A-92 (results that rest on ETH, paused), W-13 (pages served), W-3 (the Erdős page), W-4 (self-tests). The morning snapshot held 30; the other five are dispositioned in the Recommendation above.
  - (b) owed child rows in the orchestrator's ledger: none — read "rows owed to you", 0 of 867.
  - (c) state reads CROSSED, 1: stale-actionable, 11 of 44.

### P3 result

- Manager review of P1 (bus bc38f120): APPROVE, with: the unchecked rows named where a reader sees them, any row where upstream went backwards or was withdrawn named, and the upstream commit frozen.
- `2800039`: the mirror at upstream `965c866` (an upstream sha; it does not exist in this repo), committed to its 17:02:30Z state, which was still upstream's tip at every read before the push. `8641537`: the second render and the README row. Generated pins 280 to 296: 178 unchanged, 102 changed (89 to a different last row, 13 the same row with edited text), 16 new. <!-- pragma: allowlist sha -->
- Rows checked: 53 of 118 selected; for 49 the source states the value (two only to three decimals), 2 need no source, `22b` upper unresolved (no data linked for its measurement), `106a` lower cites a 1964 paper not read. 65 not checked. No proof, certificate or verifier was run here.
- Withdrawn or backwards, read over all 92 changed or added files: none withdrawn; on `13a` upstream now marks the former 0.2463... row as not applying to this constant; on `22b` the new last row is a one-knot measurement, not the limiting bound. `35a`'s 1.271 became 1.272, a rounding.
- Codex claims round on `e8c5c8a` (gpt-6.2-sol, read-only, effort high, banner workdir matched; about 7 minutes): AMEND, 6 findings, all CONFIRMED, all fixed in the amended message (`2800039`) and the README row; no finding class repeated. A run I started at 13:56 MT out of turn was stopped within a minute, unread, and declared (bus 19b4bf1c).
- Delivered: draft pull request #90 ran reverify.yml and page-check.yml green at `8641537`; the same commit was pushed to main; CI on main green (5 runs); Pages build built 23:09:52Z; live fetches of c/38a.html (2.63330775), c/102a.html, c/13a.html, constants.json and index.html show the new rows and no trace of the previous snapshot's upstream sha. Issues #84 to #89 closed with a comment naming both commits; #84 had closed itself on the push, through the words "Resolves #84" in #90's description, so its comment says so.
- Load: one heavy-gate ticket (render and checks, 7 min, peak 345 MB), submitted under the orchestrator's queue rule.

### Close

ACTION: COMPLETED · item A-2 (issues #84 to #89) · P3 c138830b. The acceptance in force (the P1 packet as approved in bus bc38f120) is met: 38a shows upstream's current lower row, c/102a.html exists, constants.json names the new upstream commit, page-check.yml is green on the tip, and #84 to #89 are closed.

Changed since the P3 post: nothing in the product. The manager filed the G-4 card for David (card dd612c28).

Ledger delta, through continuity-edit.mjs (hygiene draft: ABSENT — no helper ran today, by the kickoff's and the P1 review's instruction; dispositions by hand):
- Closed: A-103 and A-104 as built (npm run reports: 77 + 0 + 0 = 77, outside arrivals 0); A-113 retired by its own onTrigger (Search Console, 2026-11-04 onward: 382 impressions, all on the index, none on a c/ page).
- Re-dated with a note: A-129 to 2026-12-18 (first next session; the weekly code search added to its design), A-125 to 2026-12-19 (pick again; 23a replayed upstream on 2026-12-15), A-131 to 2026-12-20, G-4 to 2026-12-24 (card dd612c28).
- Re-dated in one batch, no read behind it: A-59 (no way to see a reader) and W-19 (the Search Console watch) to 2026-12-18; A-130 (route to the upstream community), G-5 (the AI-results goal) and A-47 (the depth audit) to 2026-12-19; to 2026-12-21: A-78 (OpenAI release map), A-117 (one gate for history readers), W-11 (search our own record first), A-110 (design pass), A-112 (22 pins to read), A-114 (bounds-region grammar), A-122 (analytics parity), A-70 (phone touch targets), A-91 (67a withdrawn preprint), W-8 (amended artifacts and approval), A-118 (a misleading heading), A-119 (secret-safe output), A-45 (old values still findable), A-77 (filed upstream reports), A-92 (results that rest on ETH), W-13 (pages served), W-3 (the Erdős page watch) and W-4 (self-tests).
- A-2 note: 22b upper UNRESOLVED and 106a lower UNREAD, both re-read by 2026-12-20.
- Checks: "check-wait-justification: RESULT: PASS — 3 of 155 row(s) carry waitJustification; 0 warn / 0 info (exit 0)"; "check-engineering-zero --project bounds-ledger: RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable"; check-due-gates-dispositioned: "snapshot: tmp\due-gates-snapshot.json — CURRENT (taken 2026-12-17)" and "verdict: CLEAR — every gate due at Phase 0 was dispositioned."; continuity-check "status: WARN" (unlinked drift commits, linked in prose by design; A-81 and A-98 never closeable; neither new).

Findings, record-facing or instrument-facing: today's are instrument-facing (npm run reports cannot see a citation outside this repository; my P1 count missed that 13a's stronger row was withdrawn as inapplicable, which the review caught). The counted catch is numeric: 89 pins moved to a newly last-listed row. The standing prediction's shape did not recur today, and neither falsifier occurred.

Pending reads: A-59, A-129, W-19 (the Search Console watch) 2026-12-18; A-47, A-125, A-130, G-5 2026-12-19; A-2, A-121, A-131, W-17 (the weekly newer-papers search) 2026-12-20; the 23 batch rows 2026-12-21; G-4 2026-12-24 or David's answer.

Instruction lines that cost time (searched: today's run against CLAUDE.md, AGENTS.md, the P1, P3 and P5 prompts):
1. The P1 review's "Codex: one place" read to me as a go-ahead; the kickoff's "wait for my message" was the governing line. About 2 minutes lost, plus a stop and a declaration (estimated). Fix, at my end: a Codex start needs a message containing YOUR TURN.
2. AGENTS.md says to close a drift issue by hand and never with a Closes trailer, and does not say that a pull request description's "Resolves #N" closes it the same way. About 3 minutes (estimated). Fix: one clause in AGENTS.md beside the trailer rule.
