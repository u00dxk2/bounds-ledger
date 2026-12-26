---
north_star_metric: a second outside project cites this ledger, seen when it happens (G-6; the value is the count accepted on that row; its readCommand searches GitHub's indexed public code for the repository's name, and the site-address search is A-129's)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-25
lifecycle_stage: launched
last_deploy: "e8553083 (the 25 December drift update; reverify, page-check and the Pages deployment all passed; no Render service)"
on_hold_items: 1
top_action_today: tell AI agents, in constants.json and llms.txt, what the source's asterisk means (A-136); dropped after its review, nothing published
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-25

## BLUF

The site matches its source and GitHub's checks are green. This session changed none of the generated pages. A sentence explaining the asterisk to AI agents was built, reviewed and dropped. The wording is decided at its next dated look.

## What changed

### Section 0

- Primer: `docs/cold-starts/2026-12-24.md`. It was out of date on arrival. After it was written, another session published `d1178729` and then `e8553083`. This checkout was two commits behind and was fast-forwarded.
- Listener: SSE alive (hello 2026-12-25T16:23:57Z), the idle wake armed by tool call.
- Codex: GREEN per the kickoff's `[codex-probe: …]` line (16:12:37Z). No run starts until the queue says YOUR TURN.
- CI at `e8553083`: GREEN on `reverify.yml` and on `page-check.yml`. The kickoff read UNKNOWN because its read timed out.
- Deployed-sha drift: NOTHING SWEPT, because this is a Pages lane with no Render service (`docs/daily-config.md`, as of 2026-09-06; not re-run today).
- Harness: running 2.1.358 · fleet UNIFORM (19 of 20 panes read, one unreadable) · installed 2.1.358 (SAME).
- North star: the binding constraint is product-love, read here as an outside project citing this ledger (`G-6`), not acquisition.
- Recommendations of 2026-12-24: `A-2` (the drift-resolution log), executed that day; `A-133` (the prompt audit), executed, published in `d1178729`; a row for the missing terms page, executed, it is `A-147`.

### The scheduled check

- The scheduled run 51761921577 (09:19 UTC) was red on two steps, drift and claims, on `d1178729`. The source had moved: 18 mirrored files changed. `7f5b7f1b` and `e8553083` resolve it and are live.
- The two claims `A-148` was opened for, `C-13` and `C-14` (the Small Ramsey survey's revision), read and hold.
- Public issues `#100` and `#101` were closed by hand at 15:05 UTC. No public issue is open.

## Inputs (controllable)

- One sentence in two files, built and dropped. One outside review. No card to David.

## Outputs (lagging)

- Drift check, this session: no drift, 161 files match the source.
- Claims check, this session: 334 claims, 332 hold, 0 broken or unreachable, 2 read by hand only. Those two read the same page, and it is unchanged.
- Repository-name search, 2026-12-25: `[12,false,6]`, unchanged since 2026-12-21. It covers GitHub's indexed public code only. Positive control: it returned 12 files.
- Outside reports: 0. The read saw 87 issues and all 87 are ours.

## Recommendation

- [A — user-visible] `A-150` (one wording for the asterisk), 2026-12-29: decide the wording on the index, the constant pages, `constants.json` and `llms.txt` together. It replaces `A-136` (the same sentence for the two files only), dropped today.
- [B] `A-134` (three page sentences that promise too much) stays on its date, 2026-12-29. It changes every constant page, which is too much for one round today.
- Revenue: no paid step this session. What a stranger might pay for is an alert when a number they cite moves. The first step is knowing that anyone reads the files, and nothing can show that yet (`A-129`, the reader count, 2026-12-29).

## On hold pending data

- `A-131` — the per-row check fields: its shape is reconsidered before it is built. The local branch `hold/lean-audits-2026-12-13` waits on it.

## State Appendix

### P1 selection packet

Written before the work.

- **Outcome and item:** an agent that reads only `constants.json` or `llms.txt` learns what the source's asterisk means (`A-136` — the asterisk is unexplained for agents).
- **Smallest harm to stop:** an agent quotes a starred bound to a person as if it were as well checked as an unstarred one. The source marks such bounds as having minimal verification so far; our files for agents show the star and never explain it.
- **People reached:** UNREAD. There is no request log for the site.
- **Cost to a visitor:** none. One more sentence in a file that agents read.
- **What the existing rule does today:** every constant page and the index quote the source's definition. The two files written for agents do not.
- **User problem** (our own illustration, from `docs/evangelism-bar.md`; no real reader said it): "I cited a bound and a referee told me it had been improved. I had no way to know." Here the gap is how well checked the number is, not how old.
- **Evidence:**
  - OBSERVED — the live `constants.json` and `llms.txt` do not contain the definition; the live page `c/1b.html`, the control, does. Source: this session's fetch of the three files.
  - OBSERVED — 153 of the 320 rows in the live `constants.json`, on 116 of 160 constants, have a star character in the bound cell. Limits: it counts characters, so it is a ceiling. At least one, 64a upper, is part of the mathematics and not the mark.
  - SUPPLIED by the commit message of `7f5b7f1b`, not re-counted: all 15 rows whose numbers moved in that update carry the asterisk, and two of them replaced rows that did not.
  - HYPOTHESIS — an agent reading only these files takes a starred row at face value. No real agent run has been seen doing it.
  - MISSING — any count of agents or people reading the files (`A-129`, the reader count).
- **Permission:** the row is open and not parked. The edit, tests and local commit are standing work. The push is David's decision and needs a card naming one exact commit.
- **Next action (improve):** reuse the pinned definition the pages already use, so a rewording at the source stops the render. First command:

  ```
  node C:/dev/skylark/bounds-ledger/scripts/render-agent-index.mjs --selftest
  ```

- **Two choices to confirm with the review:**
  - The row asks for its change to ship with `A-134`. This splits them, because this one touches two files and that one touches every page.
  - The row also asks for a second half, that a starred row can sit below an unstarred one. I would leave it out. `scripts/lib/star-definition.mjs` records two failed reviews of wording about particular stars, and both files already say the last row is not necessarily the best.
- **Acceptance:** the live `constants.json` and `llms.txt` both carry the definition, read back after the push, and the self-test fails when it is removed from either.
- **Delivery and encounter:** the deployment for the pushed commit, then a live fetch of both files. `npm run served` does not read either file. Encounter: blind (`A-59`, nothing can tell whether a real reader met a changed page).
- **USER-FACING: yes** — `scripts/render-agent-index.mjs`, `constants.json`, `llms.txt`.
- **HYGIENE INPUTS:**
  - (a) due rows not bearing on the choice: 16, listed in `tmp/hygiene-inputs-bounds-ledger-2026-12-25.md`. The snapshot holds 15, because `A-148` (two unread Ramsey claims) was re-dated in the commits pulled after the kickoff. Its close condition is met.
  - (b) owed child rows in the orchestrator's ledger: none — read "rows owed to you".
  - (c) state reads CROSSED: none — read the kickoff's state reads. The kickoff also reads "no list yet" for this lane's `docs/key-metrics.json`.

### Close

ACTION: DEFERRED — the drop condition agreed before the review was met · trigger 2026-12-29 · item `A-136` (the asterisk is unexplained for agents) · P3 `fbe1bc3f`

**What happened.** The sentence was built with its tests and committed locally. One outside review (Codex, gpt-6.2-sol, read-only) called it refuted as written, because the source's README defines the asterisk for its own summary table and our two files describe rows from the separate table on each constant's page. The rule agreed beforehand was to drop it then. The commit is on a local branch only. At the close, public `main` was `e8553083`.

**The reason first recorded was too strong.** The completion post said the sentence sat beside stars it does not define. That is wrong for at least four of the source's constant files, which apply the same mark to their own rows (1d, 42a, 51a and 102a; the lines are quoted in `A-150`). The review prompt did not show the reviewer those lines. The drop stands on the agreed rule, not on proof that the sentence is false.

**What stays open.** An agent that reads only `constants.json` still sees asterisks without the source's general definition, and `llms.txt` does not give it either. `A-150` (one wording for the asterisk) owns that and the sentence already live on the index and the constant pages.

**Ledger changes.**
- Closed: `A-136` as dropped, and `A-148` (two unread Ramsey claims), whose two claims hold and whose public issue is closed.
- New: `A-150`, due 2026-12-29, and `A-151` (confirm these documents are live), due 2026-12-28.
- `G-6` (a second outside project cites the ledger) now carries a date, 2027-03-31, and what happens if it is missed: keep the checks and stop using citations as the project's number.
- **Finding:** `A-98` (sixteen of our scripts act when imported) has been moved six times with none guarded, and none was guarded today. It is held to 2027-01-08, with the first script due by then.

**Hygiene draft:** 4 lines, 2 accepted, 2 amended, 0 rejected. Amended: `A-148`, whose title and note were out of date, and `A-98`, which the draft left undecided. READ-MUTATED: one line, `docs/commands.md`, which was this session's own edit and is undone. Due gates: "verdict: CLEAR — every gate due at Phase 0 was dispositioned", snapshot CURRENT. Wait-justification and engineering-zero, both read by the helper: PASS.

**Pending reads.** The next scheduled `reverify` run. 2026-12-29: `A-150`, `G-6` and `A-129` (the reader count).

**Held at the close.** These documents were kept local for an outside review (`A-151`).

W-7 — one instrument read against its own claim: the guard behind the live asterisk sentence, `checkStarDefinition`. It is there to refuse when the source's definition changes. It refused a README with the definition replaced. It accepted the same README with the old sentence kept in an HTML comment, because it looks for the sentence anywhere in the file. So a pass means the old sentence is still in the file, not that it is still the definition in force. No such edit is known at the source. Recorded on `A-150`.

**Findings, one judgment.** Instrument-facing only, the fourth such day in a row by the reports. The day's counted movement, in `7f5b7f1b`, was numeric by its commit message. The alarm fired because the source had moved, which is the alarm working. The standing prediction is untouched.

**Instruction lines that cost time.** `docs/cold-starts/2026-12-24.md:5` named `8021faf7` as public, and two later publishes had already replaced it. About 5 minutes (estimated) went on working out the real state. The next primer says to read public `main` first. Searched: this session's own work only.

**Encounter:** blind (`A-59`, nothing can tell whether a real reader met a changed page).
