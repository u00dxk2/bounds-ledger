---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-04
lifecycle_stage: launched
last_deploy: "c538433 (as of 2026-12-04 P1; reverify.yml GREEN at c538433 by check-ci-status; GitHub Pages; no Render service)"
on_hold_items: 0
top_action_today: a reader whose search finds nothing is offered a report titled with what they searched, not a claim that the constant is untracked
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-04

## BLUF

The overnight check found our copy of the source still matching it. Today's pick: when a reader's search finds nothing, the page offers to file a report already titled "Constant not tracked", which a failed search cannot show; the plan is to title it with what they searched and keep counting those reports.

## What changed

### P1 selection packet

- **Outcome:** a reader whose search on the index finds nothing, or finds only near matches, is offered a pre-filled report whose title states what they searched and claims nothing about what the ledger covers. Item: `A-109` (the empty-search and near-match report titles).
- **The user problem, in the user's words** (`docs/evangelism-bar.md`, coverage named as the single biggest threat): "I got this constant from a page that says it was last edited in January. I don't know if that means it's current." The reader who reaches the empty state is exactly the one coverage failed, or the one who typed the number in a form the search does not read. Today the page answers them with a title that asserts "Constant not tracked: <what they typed>", which is false whenever the miss was a spelling, a notation or a value form.
- **Evidence:**
  - OBSERVED · source, read today: `scripts/render-site.mjs:1382-1385` `askHref()` builds the title `'Constant not tracked: '+raw` for BOTH ask links (`#emptyask`, `#nearask`); the built `index.html:1710` carries the same string. `docs/SCREENS.md:28` lists the draft as HOLD on `A-109`.
  - OBSERVED · the coupling that makes a one-line retitle unsafe: `scripts/report-rate.mjs:61` classifies an arrival as `empty-state` by the title prefix `/^Constant not tracked:/`, and `npm run reports` is `G-4`'s primary indicator. A retitle alone would drop new arrivals into `outsideOther` while the parts still reconcile, so nothing would show the loss (the same shape the `Survey:` marker fixed on 2026-09-17, `report-rate.mjs:52-56`).
  - OBSERVED · `npm run reports`, 2026-12-04 P1: 48 raw issues, 48 ours, 0 outside, "OUTSIDE ARRIVALS: 0", "parts reconcile: 48 + 0 + 0 = 48". So no issue filed through either link exists yet, and the classifier must still accept the old prefix only for drafts opened from a cached page.
  - OBSERVED · the finding's origin: the design-pass Codex claims passes (2026-11-17, `docs/design-pass-2026-11-17/copy.md:47`, `selection.md:100`) refuted the title; it was carried as `A-109` since.
  - MISSING · any count of readers who reached the empty state. The page has no analytics by design (`A-59`); the defect is shown by the artifact, not by a visitor.
- **Permission:** `A-109` is this lane's own open row, no card or ruling on it (`answered-cards.mjs --project bounds-ledger`: 0 lane cards, 2 portfolio riders, none new, neither about this lane). The title is public copy on the public page, so AGENTS.md's outward gate requires a claims pass and an adversarial review before push: one read-only Codex round on the diff. No upstream contact.
- **Next action:** improve. (1) Retitle both links to a title that states the search, wording reviewed as public copy (candidate: `Searched for: <term>`). (2) `arrivalKind()` classifies by the body's first line `I searched the ledger for: ` (which survives a retitle) AND by both title prefixes, old and new, with a fixture for each. (3) Red arm through the wiring: retitle the link with the classifier unchanged and show the arrival count fall; then the fix, and it is gone. Assertions ordered meaning first, equality pin last. (4) `G-4`'s text and `docs/SCREENS.md:28` name the new title. (5) `render-site.mjs` (about 18 minutes here), `npm run check`, Codex round, push, second render check after commit. First command, the baseline:

```bash
node C:/dev/skylark/bounds-ledger/scripts/report-rate.mjs --selftest
```

- **Acceptance condition:** a live GET of `https://u00dxk2.github.io/bounds-ledger/` carries the new title in `askHref()` and no `Constant not tracked: '+raw`; `report-rate.mjs --selftest` passes with fixtures for the new title, the old title and a retitled draft carrying only the body line; the red arm is recorded in the commit body; `npm run reports` still reconciles.
- **Delivery and encounter checks:** delivery is the Pages build row for the push tip (`gh api repos/u00dxk2/bounds-ledger/pages/builds`) plus the live GET above, read the same session. Encounter: not readable at this traffic. The event that would show it is an outside issue whose body opens `I searched the ledger for:`, counted by `npm run reports` as `empty-state`, readable at N=1.
- **USER-FACING: yes.** Paths: `scripts/render-site.mjs` (the ask links), `index.html` (the built page), `scripts/report-rate.mjs` (the classifier `G-4` reads), `continuity/items.json` (`G-4`, `A-109`), `docs/SCREENS.md`.
- **HYGIENE INPUTS:**
  - (a) Due rows not bearing on the choice, from the kickoff's `dated gates due today` (5 due, none selected), 5: `A-89` (READ at P1, below), `A-93`, `A-98`, `A-102` (READ at P1: `npm run reports` exit 0, "OUTSIDE ARRIVALS: 0", 48 + 0 + 0 = 48), `W-17` (the weekly arXiv watch run is owed today; last store write `checkedThrough 2026-11-27`).
  - (b) Owed child rows in skylark-site's ledger: none, read `show-item.mjs --index` via the kickoff (0 of 865 name this lane).
  - (c) State reads printing a threshold: `dated gates due today` 5 of 142 swept; `missingLinkedCommits` NOTHING SWEPT, 0 of 0 (not a clean read); `key numbers` no list yet (`docs/key-metrics.json` absent); `board cards` 2, both skylark-site riders (a PostHog key, the ElevenLabs downgrade), neither this lane's.

### A-89's census, read at P1 (the decimal-vs-exact check)

`node C:/dev/skylark/bounds-ledger/scripts/decimal-vs-exact.mjs`, 2026-12-04 P1, exit 1: "148 found, 148 decided — 145 agree, 3 cut, 0 unknown", "RESULT: CUT — 3 member(s)". The same three as 12-02: `16a.md:47`, `42a.md:34`, `68a.md:69`. Output saved to `tmp/a89-census-2026-12-04.txt`.

By the row's onTrigger the three verdicts stay UNKNOWN, because shapes 2 and 5 and `ledger/source-exact-values.json` are still unprobed. Reading the three rows by hand today points to a cause outside the six shapes listed in `A-89`'s note. In each, the longer decimal in the Comments cell is a DIFFERENT quantity from the row's bound:
- `16a.md:47` prints `2.15622552815421`; the comment's `2.1562255281542061…` is Julsgaard's certificate value, quoted for comparison, while the row's own bound in the same cell is `L ≥ 2.1562255281542128…`.
- `42a.md:34` prints `0.501`, and the comment says "Exact $501/1000$"; its `0.5001` is the weaker hand proof ("Rational comparisons on one box give the hand proof at $0.5001$").
- `68a.md:69` prints `0.447` with `c=447/1000`; its `0.44685` is Pinho's earlier signed-contact step, cited as a predecessor.

HYPOTHESIS, not checked by a second reader: none of the three is a printed bound above its own exact value. If that holds, the census's RESULT line, which calls each "a question for upstream", is wrong three times, and this is a seventh input shape (a comment that quotes another result's decimal). Instrument-facing, not record-facing. Nothing goes upstream. The census is not changed at P1.

### P3: what shipped (`A-109`, the empty-search report titles)

- **Commits:** `ef3a1c8` (the retitle, the counter, the wiring test), then `b59311a`, `c4f0616` and `d03f1df`, the fixes from three read-only Codex rounds. Pushed `c538433..d03f1df`.
- **What a reader sees:** a search that finds nothing offers a report titled "Searched for: <term>"; a search answered only by near matches offers "Searched for: <term> (near matches shown)". Before: "Constant not tracked: <term>" on both.
- **Counting:** `scripts/report-rate.mjs` (the counter behind `npm run reports`, `G-4`'s primary indicator) counts the new title, the old one, and a retitled draft by its body's opening. The page's selftest runs both links through that counter.
- **Proof it is live:** Pages build row for `d03f1df` "built", 2026-12-04T18:26:57Z. A fetch of `https://u00dxk2.github.io/bounds-ledger/` at 2026-12-04T18:28:34Z returned HTTP 200 with the new title builder 1 time, the near-match suffix 1 time, the old title builder 0 times (positive control: the new builder string, 1, in the same fetch). CI on `d03f1df`: `reverify.yml` GREEN (`check-ci-status --sha d03f1df… --wait`, 84 s) and `page-check.yml` GREEN. Offline suite: `npm test` exit 0 at `d03f1df` (`tmp/.verify-receipt.json`).
- **A-109's close condition:** (i) both titles state the search, reviewed as public copy over three Codex rounds; (ii) fixtures for the new and the old title, each on its own; (iii) the wiring red arm: `render-site.mjs --selftest` exit 1 with the page retitled and the counter unchanged, exit 0 after; (iv) `G-4`'s note3 names the new title, and the live fetch above covers both links. All four met; the close applies it.

<!-- findings:begin -->
### Findings during P3

- **The manager review's hypothesis held:** anchoring the body rule to the start of the body excludes an issue that quotes the phrase after other text. Red arm: with `/m` added, `report-rate.mjs --selftest` exit 1 on the quoting fixture.
- **Codex round 1** (on `ef3a1c8`, `gpt-6.2-sol`, high; banner workdir this repo): FIX FIRST, six findings. Five fixed in `b59311a`, one rejected (a reader who types the suffix literally files the same title; the body still differs). The one that matters most: the counter reads issue text and author only, so it cannot see which link was used, and an unrelated issue that opens with a prefix counts too. `G-4`'s note now says that instead of "arrives through a link".
- **Codex round 2** (on `b59311a`, high): FIX FIRST, three findings. The draft-address guard was found short a second time (path checked, host not), so it was reshaped into one rule, the href must begin with the repository's own new-issue address, rather than patched again. Also: "first line" was too strong (leading whitespace is allowed), and `b59311a`'s body overstated the fixture gap; only the new-title rule had escaped.
- **Codex round 3** (on `c4f0616`, medium): no destination bypass; three LOW wording overstatements, each narrowed in `d03f1df`. No fourth round: wording only.
- **A live-fetch control of mine was stale:** the classic heading "Is the number you cited still current?" is not on the live page, which uses the handbook layout. Any read that still uses it as its positive control would fail on the right document.
- **The hygiene helper's reads were not run:** its one call to `check-due-gates-dispositioned.mjs --run` for the five due rows was refused by the permission classifier. Its draft is at `tmp/hygiene-draft-bounds-ledger-2026-12-04.md`. The close runs the reads.
- **Findings classification** (one sentence of judgment, never a counter): today's findings are about our own counter and our page's tests, and `A-89`'s three CUT rows read by hand as a seventh blind shape of the census rather than as upstream defects (UNKNOWN until a second reader), so this is the 9th consecutive instrument-facing day, counting 12-03 as the 8th even though its report carries no classification line (its findings were our page's search and the drift alarm firing on problem 44's checked update, which this repo reads as the alarm working); no catch was counted; and the standing prediction (the next record-facing catch will be a citation-quality defect in a mirrored upstream entry, found by a human reading the cited source in the depth audit, `A-47`, not by any alarm) is neither met nor falsified.
<!-- findings:end -->

## State Appendix

- **Section 0.** Primer: `docs/cold-starts/2026-12-03.md`, read whole (no `2026-12-04.md`). Listener: SSE alive (restart marker 2026-12-04T16:10:11Z, hello received, replayed 0), idle wake armed by tool call, waker ladder ranks 1-3 running (rank 1 exited by design on WAKE-SHORTEN to deliver this kickoff and was relaunched). Codex: GREEN per the kickoff's `[codex-probe: GREEN …]` line (2026-12-04T16:12:33Z). CI: `check-ci-status --workflow reverify.yml` GREEN at `c538433`, exit 0. Deployed-sha drift: `check-deployed-sha-drift --service bounds-ledger` printed "no Render service matches", NOTHING SWEPT by class (a GitHub Pages lane), neither a stop nor a pass. Harness: running 2.1.336 · fleet UNIFORM (28 of 28) · installed 2.1.336 (SAME). Recs yesterday: none (`docs/daily/2026-12-03-prelaunch.md` has no `## Recommendation` block; its H2s are BLUF, What changed, State Appendix). Product-love rotation: `check-cycle-rotation.mjs --lane bounds-ledger` exit 0, no cycle picks this lane today.
- **Steward cadence.** Newest scheduled `reverify.yml` run 47305711398, created 2026-12-04T09:21:09Z at `c538433`, success; its log (saved to `tmp/reverify-sched-47305711398.log`) reads "No drift. 131 files match upstream 42eb84d…" (an upstream sha; it does not exist in this repo) and "274 claim(s): 272 hold, 0 broken/unreachable, 2 unverified (manual)". The local `npm run verify` was not run at P1: CI is green at HEAD, and its one known red leg (`check:lines`, `A-47`) is unchanged. <!-- pragma: allowlist sha -->
- **Due-gates snapshot.** `check-due-gates-dispositioned.mjs --snapshot`: "5 gate(s) due on/before 2026-12-04" (`A-102`, `A-89`, `A-93`, `A-98`, `W-17` (the weekly arXiv watch on the constants' newer-papers line)), exit 0.
- **Positive controls.** For the upstream-sha gloss, positive control: `git cat-file -t c538433` prints `commit` in this repo, so the lookup that fails on `42eb84d` is the same lookup that succeeds on a local sha. For "no `2026-12-04.md`" primer, positive control: the Glob of `docs/cold-starts/` returned `2026-12-03.md`.
- **Revenue.** Nothing in this session moves a stranger toward paying. The product is a free public ledger, and no reader of it has been observed (`A-59`). The first step toward revenue would be learning who relies on a row, which needs an encounter read this lane does not have. Today's change makes the one arrival path that exists for an uncovered constant honest and keeps it counted.
- **Prior-day retro finding that bears on the choice:** "a sentence stating more than its record supports" recurred on 12-03; today's ship removes one such sentence from the public page.

### Close

- **ACTION: COMPLETED** · item `A-109` (the empty-search report titles) · P3 `f5773434`. Manager review of P3: COMPLETED, no defects.
- **Changed since the P3 post:** the report commit `9be453d` was pushed; the Pages build for it shows "built" (the manager's read, 18:30:57Z). No code changed.
- **Ledger delta** (`continuity/items.json`, each through `continuity-edit.mjs`): `A-109` CLOSED with the live fetch as its evidence; `A-89` (the decimal-vs-exact census) re-dated to 2026-12-11 with the seventh-shape hypothesis noted; `A-93` (Anthropic's formal-math map) re-dated to 2026-12-11, upstream HEAD moved to 6bb031d (an upstream sha; it does not exist in this repo), the vp-vnp mapping still owed; `A-98` (scripts that act on import) re-dated to 2026-12-11, still 16 known; `A-102` (the UNREACHABLE audit entry's outcome read) re-dated to 2026-12-11; `W-17` (the weekly arXiv watch) re-dated to 2026-12-05, its run owed; `G-4` (the outside-arrival goal) note: baseline 0 outside arrivals of 48 raw, next read 2026-12-11. <!-- pragma: allowlist sha -->
- **Hygiene draft:** 5 lines, 3 accepted (`A-98`, `A-102`, `W-17`), 2 amended (`A-89`, `A-93`: same re-date, a note added), 0 rejected. Reads run at P5 by `check-due-gates-dispositioned.mjs --run <id>`: `A-89` exit 1 ("RESULT: CUT — 3 member(s)"), `A-93` exit 0, `A-98` exit 0 ("39 of 39 checked module(s) ... are inert on import"), `A-102` exit 0 ("OUTSIDE ARRIVALS: 0", 48 + 0 + 0 = 48), `W-17` exit 0 ("checkedThrough 2026-11-27"). READ-MUTATED: the helper ran no read, so none. Wait-justification PASS and engineering-zero PASS (both the helper's reads).
- **Due-gate verification:** `check-due-gates-dispositioned.mjs` "verdict: CLEAR — every gate due at Phase 0 was dispositioned", snapshot CURRENT.
- **Pending reads:** `A-81` (the Ramsey watcher run, owed since 12-01) and `W-17`'s weekly run on 2026-12-05; `A-89`, `A-93`, `A-98`, `A-102` and `G-4`'s reports read on 2026-12-11; `A-2`, `A-45`, `A-47` (including the local `check:lines` red), `A-77`, `A-118` and `W-4` (prove each new detector can fail) on 2026-12-10.
- **Receipt:** the P3 line stands; no bracket changed.

### Session close (11:55 MT)

- **Shipped live:** `ef3a1c8` with fixes `b59311a`, `c4f0616`, `d03f1df`. A reader whose search finds nothing is offered a report titled "Searched for: <term>" (near matches: "... (near matches shown)"), no longer "Constant not tracked: <term>". Proved live by a fetch of the served index at 2026-12-04T18:28:34Z after the Pages build of `d03f1df`.
- **Held:** nothing. **Unpushed:** nothing after the close commit.
- **Codex runs** (read-only, `gpt-6.2-sol`, banner workdir this repo; prompts and verdicts in `tmp/codex-1204/`): round 1 on `ef3a1c8`, high, verdict "FIX FIRST", tokens used 81,171; round 2 on `b59311a`, high, "FIX FIRST", 43,300; round 3 on `c4f0616`, medium, "FIX FIRST" (wording only, no destination bypass), 39,812.
- **Engineering zero:** `check-engineering-zero.mjs --project bounds-ledger` "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable"; `gh api .../dependabot/alerts?state=open --jq length` printed 0.
- **Board:** no card of this lane open or answered today.
- **Permission classifier refusal today:** the hygiene helper's `check-due-gates-dispositioned.mjs --run` for the five due rows ("Destructive or Unwanted Actions"); not retried by the helper; the close ran the same reads, as the P3 review asked ("Run the five due hygiene reads the classifier refused at P3").
