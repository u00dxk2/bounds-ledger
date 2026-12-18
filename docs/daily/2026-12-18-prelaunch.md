---
north_star_metric: a second outside project cites this ledger, and we can see it when it happens (G-6; indicators = npm run reports, arrivals through the per-row links, and a hand-run GitHub code search for the site's address)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-18
lifecycle_stage: launched
last_deploy: "6d852c6 (as of 2026-12-18 P1; HEAD = origin/main; the push runs of reverify.yml and page-check.yml at 3716c10/6d852c6 GREEN; the scheduled reverify run 50265027010 at 6d852c6 RED = drift issue #91; no Render service)"
on_hold_items: 1
top_action_today: run the six-case usefulness test (A-132) and score it against a line written before any agent runs; resolve drift issue #91 once, at a fixed upstream commit
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-18

## BLUF

Today tests whether a short note on what a source supports makes a fresh agent cite a number more correctly, before we build anything that publishes such notes.

Upstream changed 38 files overnight; the pages catch up once, at one fixed commit.

## What changed

### Section 0

- Primer: `docs/cold-starts/2026-12-17.md` (written yesterday; no 2026-12-18 file). Its first job, `A-132` (the six-case usefulness test), was set after the close by David's choice; the kickoff's lead 1 still names `A-129` (counting readers) first. The primer is the later record, so `A-132` goes first and `A-129` follows on its own date (2026-12-19).
- Listener: SSE alive (hello 2026-12-18T15:39:02Z, replay 0) and the idle wake armed by tool call.
- Codex: GREEN per the kickoff's `[codex-probe: …]` line (15:42:05Z); no Codex run until the queue says YOUR TURN.
- CI, `check-ci-status.mjs --workflow reverify.yml` at `6d852c6`: "RED — 1 completed run(s) for HEAD did not succeed". That run is the scheduled drift job (50265027010), which filed issue #91; the push runs at the same commit were green. The red is the alarm working, not a broken build.
- Deployed-sha drift: `check-deployed-sha-drift --service bounds-ledger` matched no Render service (47 read). This is a Pages lane, so the read swept nothing: neither a stop nor a pass.
- Harness: running 2.1.352 · fleet UNIFORM · installed 2.1.352 (SAME).
- Upstream shas: `git cat-file -t 965c866` exits 128 ("Not a valid object name"). Positive control: `git cat-file -t 6d852c6` prints "commit", so the same lookup works for a local commit.
- North star: the binding constraint is product-love, read here as an outside project citing this ledger where we can see it (G-6), not acquisition; today's user-visible ship is the drift resolution, and its reach is unmeasured (no request log, `A-129`).
- Yesterday's recommendations: (A) resnap at `965c866` (an upstream sha; it does not exist in this repo), executed (`2800039`, `8641537`); (B) the G-4 card, executed and answered (dd612c28); (B) `A-103`/`A-104` closed as built, executed; (B) `A-125` replay recorded, executed, the re-pick carrying to 2026-12-19; (B) `A-131` (per-row "what was checked" fields), carrying to 2026-12-20, after `A-132`. <!-- pragma: allowlist sha -->
- Verify receipt at `6d852c6`: exit 1; `npm test` PASS (45), then `check:drift` red, and every later leg recorded as SKIPPED, not run (the drift-day rule in AGENTS.md). Those legs are run one by one before any push today.

## Inputs (controllable)

- The six evidence notes and the question set for `A-132`, written from sources already read.
- One drift cycle at a frozen upstream commit.

## Outputs (lagging)

- `npm run reports`, 2026-12-18: "parts reconcile: 78 + 0 + 0 = 78", outside arrivals 0. The bar's metric (`docs/evangelism-bar.md`) stays NOT MEASURABLE; this is its only indicator, and it cannot see a citation outside this repository.

## Recommendation

- [A] `A-132` first, as the primer says; the deciding line goes into the row before any agent runs.
- [A, user-visible] Resolve `#91` once at upstream `49382f8` (an upstream sha; it does not exist in this repo), or at the tip when the build starts if it has moved, and close the issue by hand naming the resolving sha. <!-- pragma: allowlist sha -->
- [B] The journey-walk pass is due (41 days, cadence 30); run it through a helper after the two above, or name the date it moves to.
- Revenue: no paid step this session. What a stranger might pay for is being told when a number they cite moves; `A-132` tests whether the per-source check is the part that makes the answer worth having.

## On hold pending data

- `A-129` — counting readers and agents: on 2026-12-19, after `A-132`, starting with the outside-mention search.

## State Appendix

### P1 selection packet

- **Outcome and item:** a recorded answer to whether short source-check notes make a fresh agent's citation answers more correct than upstream's table alone (`A-132` — the six-case usefulness test).
- **User problem, in the user's words** (`docs/evangelism-bar.md`, the citing reader): "I got this constant from a page ... I don't know if that means it's current." The agent version, from the 2026-12-15 outside citation: an agent cited `c/38a.html` for a value it could not check itself.
- **Evidence:**
  - OBSERVED — one outside project's agent cited `c/38a.html` (1337isnot1337/solved-conjectures, committed 2026-12-15); found by a GitHub code search. Limits: indexed public code only; one case.
  - OBSERVED — the Astra 6.3 adoption consult (skylark-site branch `consult/bounds-ledger-adoption-2026-12-17`, `answer-astra.md`, `read.md`) advised this test before building per-row check fields (`A-131`). Limits: one outside model's judgment, not a user.
  - HYPOTHESIS — agents are the primary audience (David, 2026-12-12, paraphrased) and they gain from a note naming what a source supports. `A-132` is the test of it.
  - MISSING — any count of agents fetching `constants.json` or `llms.txt` (`A-129`).
- **Permission:** contacts nobody and publishes nothing (the row says so); internal work under the paced rail. Helpers are within the per-session limit. No card is open on it.
- **Next action (obtain a real-user read, by proxy: fresh agent sessions, not users):**

  ```
  node C:/dev/skylark/skylark-site/scripts/show-item.mjs A-132 --items-path C:/dev/skylark/bounds-ledger/continuity/items.json
  ```

  Then: write the six notes and the questions in `tmp/a132/`; write the deciding line into the row with `continuity-edit.mjs` before any helper runs; twelve fresh helper sessions (same model and instructions), six without the note and six with it; I score each answer against the sources.
- **Acceptance:** twelve answers scored and the result recorded in `A-132` against the line written first. The notes count as useful if at least 2 more of the 6 answers are materially correct with the note than without, and no answer becomes overconfident because of one. Either result decides `A-131`'s shape or sends it back for reconsideration.
- **Delivery and encounter:** none for `A-132`; nothing publishes. For the drift ship: the Pages builds row for the push tip, `npm run served`, and live fetches of `c/1b.html`, `c/89d.html` and one disclosure-only page; encounter through `npm run reports` or a new outside file in the code search, each readable at N = 1.
- **USER-FACING:** `A-132`: no (`tmp/a132/`, `continuity/items.json`). The drift cycle beside it: yes (`ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `ledger/open-pull-requests.json`, `README.md`, `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`, `sitemap.xml`, `constants.json`).
- **Drift, as read at P1** (`reverify --check` inside verify, 15:51:39Z): snapshot `965c866`, live `49382f8` (both upstream shas); 38 files changed (README and 37 constants); 24 added lines are one AI-assistance disclosure paragraph per submitted result; at least `1b` and `89d` change values. Every changed value row is read against its source before the snapshot, or named in the commit as not read. <!-- pragma: allowlist sha -->
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice, 8: A-102 (UNREACHABLE entry page text), A-126 (explain upstream's asterisk), A-127 (no reader-meets-page instrument), A-59 (encounter blind on pages), A-89 (decimal-vs-exact census shapes), A-93 (Anthropic formal-math map), A-98 (scripts acting on import), W-19 (second Search Console read).
  - (b) owed child rows in the orchestrator's ledger: none — read "rows owed to you", 0 of 867.
  - (c) state reads CROSSED, 1: HEAD CI RED, 1 of 2 completed runs at `6d852c6` (the scheduled drift job, issue #91).
- **Prior-day finding that recurred:** finding (1), "upstream moved more than the lead said", recurred overnight: 38 files since yesterday's resolution.
- **Standing rules (P1):** the share rule: a share carries an unspoiled question or one useful piece, and the friend needs no account; a constant page already is one. The first-minute rule: the index answers in its first screen with no typing and no sign-up, and today's ship changes neither.

### P3 result

- Manager review of P1 (bus 3d2659f8): APPROVE, with blind scoring of the twelve answers.
- `A-132` — the six-case usefulness test: deciding line in the row before any run (`e73a134`, committed 09:12:58 MT). Twelve fresh helper sessions (Opus), scored blind against `tmp/a132/questions.md`. Materially correct: 5 of 6 without the note, 6 of 6 with it. The difference is +1 against a line of +2, so the line is NOT met; no answer was made overconfident. The one gain was 46a (the 1991 paper could not be opened; the note named the IHES preprint). On 38a and 20c the helpers without the note opened the cited bundles and found the facts unaided. One status section (88a, with the note) was scored after unblinding because the blinding script redacted it; it cannot change the result. A first read, not a verdict: one run per arm, one model, the lead wrote the notes and scored. `A-132` closed; the result added to `A-131` (per-row check fields), whose shape is reconsidered before it is built.
- Journey walk, the 30-day pass (helper; `docs/journey-walk-2026-12-18.md`): the agent path, 3 of 5. Top finding: the rendered pages carried no direct link to `llms.txt` or `constants.json`. Fixed in `b733b12`: one footer line on the index and every constant page. Round 0 (6 facts, none false), Codex round 1 AMEND with 3 findings, all confirmed and addressed in the same commit.
- Hygiene helper: draft at `tmp/hygiene-draft-bounds-ledger-2026-12-18.md` (9 lines). Findings posted at once: `A-92`'s wait expired; the read output of W-19 (the Search Console watch) quoted board-card replies verbatim and was moved out of the tree, never staged.
- Drift `#91`: resolved once at upstream `cbeeeac` (an upstream sha; it does not exist in this repo), its latest commit when the mirror was taken (`bc98210`; second render `8d7525e`; twelve audit rows re-pointed `414ca57`; README counts `cd5f7aa`). 71 files changed upstream, `102d` added; 70 pins moved to a newly last-listed row and 2 were added; every former pinned row is still in its table. All 72 rows' displayed bounds were compared with cited material: 35 by three reading helpers, 37 by searching the text of one contributor's zip archives, extracted without running anything. `4c`'s new last upper row is weaker than the rows above it, so it is not a record. No proof or verifier was run.
- Codex round 2 (claims on the drift message and the footer commit) exited STOP PATCHING: two round-1 classes recurred. Shape changed to CLAIMS LESS (`tmp/codex/shape-grant-r2.md`): per-row verdict wording and every "only route" sentence dropped; no third patch round.
- Delivered: local verify at `cd5f7aa` exit 0 on every leg; draft pull request #92 ran reverify and page-check green before the push; pushed `6d852c6..cd5f7aa`; CI on main green (5 runs); Pages built `cd5f7aa` at 19:09:30Z; live reads of `c/1b.html`, `c/89d.html`, `c/102d.html`, `c/4c.html`, the index and `constants.json` show the new rows and the footer line; `#91` closed by hand with a comment naming the commits.

### Close

ACTION: COMPLETED · item A-132 · P3 57a09a97. The acceptance in force (the P1 packet as approved in bus 3d2659f8) is met: twelve answers scored blind and recorded on `A-132` against the line written first. Drift `#91` and the footer links are live (see P3 result).

Changed since the P3 post: nothing in the product. The manager's review (bus 2809f9dc) asked to record the blinding limit; from the transcript, the answer helpers replied only "written", so no answer reached the lead labelled before blinding, but the lead scored the blinded copies within about a minute against the lead's own notes and prior reading, without re-opening each source. That limit is on `A-132` beside the redaction leaks.

Ledger delta, through `continuity-edit.mjs` (hygiene draft: 9 lines — 7 accepted · 2 amended · 0 rejected):
- Closed: A-102 (sixth weekly zero, outcome UNREAD per its onTrigger), A-126 (amended: 149 of 149 constant pages carry the line after today's render), W-19 (the 11-25 read already met its closeWhen; its read output was kept out of the repository).
- Re-dated to 2026-12-25 with reads: A-127 and A-59 (npm run reports, 0 outside arrivals of 78), A-89 (census refused again on 22c), A-98 (16 modules still not inert).
- Held: A-93 to 2027-01-15 (amended from a re-date: triage-due-rows marked it REPEAT, three identical reads).
- Wait re-justified: A-92 to 2026-12-21.
- A-129: readCommand set to the outside-mention search; stays 2026-12-19. A-2: today's cycle logged. A-132: the blinding limit added.
- Checks: check-due-gates-dispositioned "snapshot: tmp\due-gates-snapshot.json — CURRENT (taken 2026-12-18)" and "verdict: CLEAR — every gate due at Phase 0 was dispositioned."; check-wait-justification "RESULT: PASS — 3 of 157 row(s) carry `waitJustification`; 0 warn / 0 info"; check-engineering-zero (from the helper) "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable"; READ-MUTATED: none.

Findings, record-facing or instrument-facing: today's are instrument-facing (the depth audit's stored lines and two README counts went stale on a resnap; a blinding script redacted too much). The counted catches are numeric: 70 pins moved to a newly last-listed row and none broke. The standing prediction's shape did not recur today, and neither falsifier occurred.

Pending reads: A-129, A-125, A-130, G-5, A-47 2026-12-19; A-2, A-121, A-131, W-17 (the weekly newer-papers search) 2026-12-20; A-92's wait 2026-12-21; A-127, A-59, A-89, A-98 2026-12-25; A-93 held to 2027-01-15.

Instruction lines that cost time (searched: today's run against CLAUDE.md, AGENTS.md and the P1, P3 and P5 prompts):
1. AGENTS.md's resnap list (`npm run resnap`, seven steps) does not include `check-audit-lines` or the README's hand-written counts, and both turned verify red after the drift commit. About 15 minutes (estimated). Fixed today: one clause in AGENTS.md's resnap entry naming both.
2. The verify gate refuses on an untracked file; today's report was created untracked at P1 and refused the first post-drift verify. About 3 minutes (estimated). Fix, at my end: commit the report when it is first written.
