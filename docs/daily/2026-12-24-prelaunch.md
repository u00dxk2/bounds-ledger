---
north_star_metric: a second outside project cites this ledger, seen when it happens (G-6; the value is the count accepted on that row; its readCommand searches GitHub's indexed public code for the repository's name, and the site-address search is A-129's)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-24
lifecycle_stage: launched
last_deploy: "8021faf7 (the drift update, 2026-12-24; page-check passed, reverify red on the claims step only, two claims unread; no Render service)"
on_hold_items: 1
top_action_today: finish the drift update (local commit 21ba9078) through its review and page render, then ask David for his yes on the final commit (A-2)
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-24

## BLUF

The site matches its source again: 21 bounds were refreshed and nine new constants were added, and one GitHub check stays red because an outside website does not answer.

## What changed

### Section 0

- Primer: `docs/cold-starts/2026-12-24.md`. Its first rule is to finish the drift update.
- Listener: SSE alive (hello 2026-12-24T15:35:58Z) and the idle wake armed by tool call.
- Codex: GREEN per the kickoff's `[codex-probe: …]` line (15:23:41Z). The turn was requested at P1; no run starts until the queue says YOUR TURN.
- CI at `ea2378df`: `reverify.yml` run 51604967690 is RED on two steps only, "Check adopted surface for drift" and "Check ledger claims across cited surfaces". Both are the drift this update resolves. It is the alarm working, not a broken build.
- Deployed-sha drift: NOTHING SWEPT, because this is a Pages lane with no Render service (`docs/daily-config.md`, as of 2026-09-06; not re-run today).
- Harness: running 2.1.358 · fleet UNIFORM (30 of 30 panes) · installed 2.1.358 (SAME).
- North star: the binding constraint is product-love, read here as an outside project citing this ledger (`G-6`), not acquisition.
- Recommendations of 2026-12-23: `A-2` (the drift-resolution log), executed that day; `W-17` (newer papers on the constants) and `A-81` (newer papers on Ramsey numbers), executed that day; `G-6` (the outside search running by itself), carried, after the drift update.

## Inputs (controllable)

- One review and one page render of the drift update, then one card to David.
- The two reads due today, `G-6` (a second outside citation) and `A-133` (the prompt audit).

## Outputs (lagging)

- Repository-name search, 2026-12-24: `[12,false,6]`, unchanged since 2026-12-21. It covers GitHub's indexed public code only. Positive control: it returned 12 files.
- Prompt-audit read, 2026-12-24: empty, its first run. It finds commits that name `A-133` and touch one of three instruction files, so it says only that there was none.

## Recommendation

- [A — user-visible] `A-2` (the drift-resolution log): review, render, check, then one card to David naming the final commit. Nothing is pushed before he answers.
- [B] `A-133` (the prompt audit): apply finding 8, one edit in one commit, after the drift update's commits are fixed. No other finding without the orchestrator's word.
- [B] A dated row for the missing terms page, written at the close.
- Revenue: no paid step this session. What a stranger might pay for is being told when a number they cite moves, and that is worth nothing while our own numbers lag the source.

## On hold pending data

- `A-131` — the per-row check fields: its shape is reconsidered before it is built. The local branch `hold/lean-audits-2026-12-13` waits on it.

## State Appendix

### P1 selection packet

Written before the work. The Close section at the end says what happened.

- **Outcome and item:** the public pages, feeds and `constants.json` match upstream at one named commit, with nine new constants added (`A-2` — the drift-resolution log).
- **Smallest harm to stop:** a person or agent about to cite one of 21 bounds gets a value from us that is no longer the last one the source lists. Two examples: 22b upper, where we show 6.992002 and the source lists 6.9688; and 89d lower, where the source's value is more than twice ours.
- **People reached:** UNREAD. There is no request log for the site.
- **Cost to a visitor:** none. No page gains a step or a control.
- **What the existing rule does today:** the daily alarm caught the change and public issue `#98` is open. Nothing on our pages says that the source has moved since, beyond the date of our copy.
- **User problem** (our own illustration, from `docs/evangelism-bar.md`; no real reader said it): "I cited a bound and a referee told me it had been improved. I had no way to know."
- **Evidence:**
  - OBSERVED — the published copy is stale. Comparing `ledger/claims.json` at `ea2378df` and `21ba9078`: 25 pins changed, 18 were added, none was removed. In 4 of the 25 the bound did not move. Limits: a pin is a table's last-listed row, not a record.
  - OBSERVED — upstream has not moved since our snapshot. `git ls-remote` this session gives `25e9ad2a` (an upstream sha; it does not exist in this repo). <!-- pragma: allowlist sha -->
  - OBSERVED — `21ba9078` is local only; the public `main` is still `ea2378df`.
  - SUPPLIED by the last session, not re-run at P1: 60 of 63 offline steps passed on this content, and the other three were the page checks that the render satisfies.
  - MISSING — the review verdict, and any count of people or agents reading the pages (`A-129`, the reader-counting design).
- **Permission:** the review, the render and local commits are standing steward work. The push is David's decision, and his yes for the cleanup does not cover it.
- **Next action (deliver built value),** once the queue says YOUR TURN:

  ```
  node C:/dev/skylark/skylark-site/scripts/codex-review-launch.mjs --workdir C:/dev/skylark/wt-bounds-cleanup-1223 --prompt-file C:/dev/skylark/bounds-ledger/tmp/cleanup-2026-12-23/drift-codex-r1.md --model gpt-6.2-sol --effort high --out C:/dev/skylark/bounds-ledger/tmp/cleanup-2026-12-23/drift-codex-r1-verdict.md --change-kind copy --round 1 --fact-list C:/dev/skylark/bounds-ledger/tmp/cleanup-2026-12-23/drift-sources.md
  ```

- **Acceptance:** every finding is dispositioned against source; the README row and pages are rendered for 160 constants; every check passes on the final commit; one card names that commit. After his yes: CI is green on it, the changed pages are read live, and issue `#98` is closed by hand.
- **Delivery and encounter:** the Pages build row for the push tip, `npm run served`, and live reads of the changed pages, 13a and 6a first. Encounter: an outside report or a new outside file in the code search, each readable at N = 1.
- **USER-FACING: yes** — `ledger/teorth-optimizationproblems/**`, `ledger/claims.json`, `ledger/open-pull-requests.json`, `continuity/depth-audit.json`, `scripts/lib/plain-titles.mjs`, `README.md`, `index.html`, `c/*.html`, `c/*.xml`, `changes.xml`, `sitemap.xml`, `constants.json`, `llms.txt`.
- **Risk named now:** upstream merges daily and may move again before the push. Resolve once at the snapshot commit and leave later movement to the scheduled run.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice, 14: `A-93` (Anthropic formal-math map), `A-125` (independent replay of a row), `A-128` (agent index shape decision), `G-5` (AI-era results tracking goal), `A-121` (shared table-row rule), `A-131` (per-row check fields), `A-110` (first-screen design candidate), `A-114` (strict bounds-row grammar), `A-117` (feed readers through gate), `A-78` (OpenAI math release map), `A-91` (67a citation, held outward), `W-8` (amended text back to David), `A-133` (prompt audit, read today), `G-6` (second outside citation, read today).
  - (b) owed child rows in the orchestrator's ledger: none — read "rows owed to you", 0 of 873.
  - (c) state reads CROSSED: HEAD CI RED, which is the choice above. The kickoff also reads "no list yet" for this lane's `docs/key-metrics.json`.

### Close

ACTION: COMPLETED · item `A-2` (the drift-resolution log) · P3 `30cbb1eb`

**What is live.** `91224404` (the refreshed copy) and `8021faf7` (README and pages), both commits of this repo, pushed after David approved `8021faf7` by name on card `6555ef0b` (paraphrased; this repo is public). The site has 160 constants, nine of them new. 25 existing rows changed, 4 of them with the same bound. One is weaker than before, 96a upper, 0.338396 to 0.33866: the source lists the weaker row last, and our pages show the last row. The push changed 240 files. All 240 match the commit on the live site: 194 compared here, 46 by the orchestrator. The completion post said 194 was all of them, and that was wrong.

**Checks on `8021faf7`.** page-check run 51641178529 passed. reverify run 51641178625 is red on the claims step only. Of 334 claims, 330 hold, 2 are read by hand only, and 2 are UNREAD: `C-13` and `C-14` (the Small Ramsey survey's revision). Their host did not answer GitHub, this machine twice, or the orchestrator. Its drift step passed. The local run read 66 of 67 steps passed, with the same one failing.

**Review.** One Codex round on the first version of the drift commit. Seven findings: one confirmed and fixed (a sentence said a source printed more digits than it does), six were evidence missing from the review folder and held when read. The narrower sentences and the render were not reviewed again, by the orchestrator's ruling of one round.

**Issues.** `#98` and `#99` (the same drift, filed twice) are closed by hand. `#100` (the two unread claims) stays open.

**Ledger changes.** New rows: `A-145` (script split 1, built and not reviewed, 2026-12-26), `A-146` (script split 2, not started, 2026-12-29), `A-147` (no terms page, 2026-12-31), `A-148` (the two unread claims, 2026-12-25). `A-133` (the prompt audit) moved to 2026-12-28 with findings 8 and 14 applied. `G-6` (a second outside citation) moved to 2026-12-29, the one date for it. `A-2` carries this cycle.

**Hygiene draft:** 14 lines, 13 accepted, 1 amended, 0 rejected. The amended one is `A-133`, because finding 8 landed after the draft was written. READ-MUTATED: none, 12 reads guarded. Due gates: "verdict: CLEAR — every gate due at Phase 0 was dispositioned", snapshot CURRENT. Wait-justification: "RESULT: PASS — 3 of 173 row(s) carry `waitJustification`; 0 warn / 0 info (exit 0)".

**Pending reads.** 2026-12-25: the scheduled reverify run of 09:17 UTC, for `A-148`. 2026-12-29: `G-6`.

**Local only, nothing pushed at this close.** The documents commits above `8021faf7`, this one included, wait for an approval of their own. Three of the files they change are instruction files that also need an outside review.

W-7 — one instrument read against its own claim: `npm run served`. It printed "161 checked — 161 served, 0 in flight, 0 stale, 0 unreachable" and named `8021faf7` as its anchor. It can say STALE, and it compares bytes at the reader. Its claim is narrower than it sounds: it reads web pages only, so 79 of the 240 files this push changed, `constants.json` and the feeds among them, were outside it. The completion post warned that GitHub's builds list could mislead this tool. That was wrong; the tool never reads that list.

**Findings, one judgment.** Instrument-facing only, the third such day in a row by the reports. The counted movement was numeric. The README row for `91224404` names the rows whose source was not read, gave no number or gave fewer digits. The alarm fired because the source had moved, which is the alarm working. The standing prediction is untouched.

**Stale-value search** (`A-45`, a floor and not a trend): 1 miss, an older value of 22c. Release: `node scripts/check-resolvability.mjs`.

**Instruction lines that cost time.** `AGENTS.md:11` called GitHub's builds list the only thing to look at after a push. It named the wrong commit, and a wait keyed on it ran 9 minutes (measured) for nothing. Fixed there: read the deployment, then the live bytes.

**Encounter:** blind (`A-59`, nothing can tell whether a real reader met a changed page). The outcome stays open.
