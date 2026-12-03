---
north_star_metric: an outside party acts on a watched record WITHOUT us filing the report (G-4; primary indicator = npm run reports, arrivals through the per-row links)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
product: bounds-ledger
date: 2026-12-03
lifecycle_stage: launched
last_deploy: "78ef90b (as of 2026-12-03 P1; reverify.yml GREEN at 78ef90b by check-ci-status; GitHub Pages; no Render service)"
on_hold_items: 0
top_action_today: a reader who types any value this ledger ever pinned for a constant finds that constant's row, not the empty state
# The four keys below have NO instrument in this lane and are left null rather than filled with a
# zero nobody measured: pre-revenue, no billing, no analytics on the published page, no Sentry project.
mrr_usd: null
n_active_users_28d: null
sentry_open_p1: null
sentry_open_p2: null
---

# bounds-ledger: daily report, 2026-12-03

## BLUF

The overnight check found our copy of the source still matching it. Today's pick: three numbers this ledger once tracked had no exact match on the public page. A reader who typed one in reached its constant only through a near match on its first digits, under a notice that named those digits and warned it might be the wrong constant. The plan is to make every number we ever tracked match its constant's row exactly.

## What changed

### P1 selection packet

- **Outcome:** a reader who types any value this ledger has ever pinned for a constant's bound cell reaches that constant's row on the public page, never the empty state. Item: `A-45` (the stale-value resolvability floor), whose first miss on record is the user failure itself.
- **The user problem, in the user's words** (`docs/evangelism-bar.md`): "I cited a bound and a referee told me it had been improved. I had no way to know." The page's headline move is pasting the number you once cited. Today, for three numbers we once pinned, that paste returns nothing.
- **Evidence:**
  - OBSERVED · `node scripts/check-resolvability.mjs`, run locally 2026-12-03T14:51:57Z, exit 0 · "RESULT: 384 of 387 resolvable (99.2%) — a figure, not a verdict". Misses: `$1.999281$` (pin:84b:U), `$1.502862$` (pin:1a:U), `2.288513` (pin:81a:U). Same three as the 2026-12-02 read, so it is not load or noise. Limit, from its own output: the denominator is OURS (values we pinned), never every stale value in circulation.
  - OBSERVED · cause, read from source and history. `findKey()` (`scripts/render-site.mjs:640`) builds a row's search text from the current upper and lower cells, ONE previous value each (`upperPrev`/`lowerPrev`, from `prevExpect` at :292-293), the mirrored table's first cells, and hand aliases. `git log -S <value> -- ledger/claims.json` puts all three values in `a92e85d` (2026-07-24, the first 216 generated pins), superseded at `ee2c4a0` (1a, 2026-10-18) and `8a4192a` (81a, 2026-08-23). Each is now at least two pins back, so no field `findKey()` reads carries it. The built page agrees: the `c-81a` row's `data-find` carries `2.288490`, `2.28105*` and the table values but not `2.288513`. So this is a gap in what the page carries, not a broken page. Two things exposed it: the 12-01 resnap `63a6aa3` moved 1a and 81a again, and the 12-01 first-parent history walk (`bf2ad0f..1d6d87e`) widened the denominator from 257 to 387. HYPOTHESIS, not yet read: why 84b's value left the haystack. `git log -S 1.999281` lists only `a92e85d`, so the commit that superseded it was not found by the pickaxe; P3 reads it from the walk.
  - OBSERVED · `gh run list -R u00dxk2/bounds-ledger --workflow reverify.yml --event schedule --limit 3` · newest scheduled run 47076216517, created 2026-12-03T09:27:34Z, headSha `78ef90b`, success. Its log (saved to `tmp/reverify-sched-47076216517.log`) reads "No drift. 131 files match upstream 8a8e5dc…" (an upstream sha; it does not exist in this repo) and "274 claim(s): 272 hold, 0 broken". The drift alarm holds overnight. <!-- pragma: allowlist sha -->
  - OBSERVED · `node scripts/sky.mjs check-ci-status.mjs --workflow reverify.yml`, 2026-12-03 P1 · "GREEN — 1 completed non-scheduled success(es) for HEAD" at `78ef90b`, exit 0.
  - OBSERVED · `npm run reports`, 2026-12-03 P1 · 48 raw issues, 48 ours, 0 outside, 0 outside arrivals; parts reconcile (48 + 0 + 0 = 48).
  - MISSING · any count of readers who typed one of the three values. The page has no analytics by design (`A-59`), so the failure is shown by the artifact, never by a visitor.
- **Permission:** `A-45` is this lane's own open row, dated today, with no card or ruling on it (`answered-cards.mjs`: 0 lane cards, 2 portfolio riders, none new, neither about this lane). The change is to this lane's own public page, so AGENTS.md's outward gate requires an adversarial review before push: one read-only Codex round on the diff. No upstream contact.
- **Next action:** improve. Add every value a row's own pins have ever carried (from the committed history of `ledger/claims.json`, which `lookup.mjs` already walks) to that row's search text, next to the one previous value it carries now. Red-arm it through the real render: with the change reverted, `check-resolvability` names the three misses; with it in place, it reads 387 of 387. Then a render-site selftest assertion that a value two pins back is in `data-find`; `render-site.mjs`, then `npm run check`, one Codex round, push. Order of assertions: the property ("an older pinned value reaches its row") before any equality pin. First command, the baseline:

```bash
node C:/dev/skylark/bounds-ledger/scripts/check-resolvability.mjs
```

- **Acceptance condition:** `check-resolvability.mjs` prints "387 of 387" (or N of N on the day's denominator) on the pushed commit, and a live GET of `https://u00dxk2.github.io/bounds-ledger/` shows `1.502862`, `2.288513` and `1.999281` inside their own rows' `data-find`. A disclosed limit stays: the figure becomes more structural (the haystack and the denominator then share one source), which the indicator's own output already states; it is read as a regression floor, not a coverage trend.
- **Delivery and encounter checks:** delivery is the Pages build row for the push tip (`gh api repos/u00dxk2/bounds-ledger/pages/builds`) plus the live GET above, read the same session. Encounter: not readable at this traffic. The event that would show it is an outside issue arriving through a per-row link (`npm run reports`, `G-4`), at N=1.
- **USER-FACING: yes.** Paths: `scripts/render-site.mjs` (the search text), `index.html` (the built page), and possibly `scripts/lookup.mjs` if the history it already walks has to be exposed per pin.
- **HYGIENE INPUTS:**
  - (a) Due rows not bearing on the choice, from the kickoff's `dated gates due today` (8 due; `A-45` is selected and leaves this list), 7: `A-108` (its second PROBE-H read is DONE, below: close as built), `A-2`, `A-47`, `A-77`, `A-81`, `W-3` (the erdosproblems.com/36 acknowledgement watch), `W-4` (prove each new detector can fail; READ at P1: `node scripts/reverify.test.mjs` exit 0 in 181 s, "59 workflow steps, piped steps pipefail-guarded; 51 self-tests present in CI"; the two 300 s timeouts of 12-02 did not recur).
  - (b) Owed child rows in skylark-site's ledger: none, read `show-item.mjs --index` via the kickoff (0 of 865 name this lane).
  - (c) State reads printing a threshold: `dated gates due today` 8 of 141 swept; `stale-actionable (7d)` 1 of 35 (the id is not named in the kickoff body; UNREAD until the helper reads the endpoint); `missingLinkedCommits` NOTHING SWEPT, 0 of 0 (not a clean read); `key numbers` no list yet (`docs/key-metrics.json` absent); `board cards` 1, a skylark-site rider (ElevenLabs downgrade), not this lane's.

### A-108's outcome read (the per-constant change feed)

`gh api repos/u00dxk2/bounds-ledger/traffic/popular/paths`, 2026-12-03 P1, about 37.7 hours after PROBE-H's view at 2026-12-02T01:00:10Z. Seven paths:

- `/commit/3fce3753aabaaa5ac2e6f9e3d797ececb3d2d5bf`: PRESENT, 1 view, 1 unique. This is PROBE-H, the signed-out headless view from this machine, which no feed links.
- `/commit/7d9b5b14d331710cecd4be991b26c702ce78cdc0`: 1 view, 1 unique, already ruled not a feed link on 2026-11-27.
- Blob `docs/reconciliations/2026-07-22-minimum-overlap.md` (6/6), blob `…/constants/84a.md` (2/2), the overview (1/1), blob `…/constants/39a.md` (1/1), `/issues/33` (1/1).

Feed-linked `/commit/` paths: **0**. Neither `3fce375` nor `7d9b5b1` appears in `changes.xml` or any `c/*.xml` (Grep of the working tree at `78ef90b`). Each would be reported as "a view, possibly ours" if it had appeared.

What this read settles: the hypothesis on `A-108` was that popular paths counts this ledger's own views. PROBE-H's presence confirms it for a signed-out headless view from this machine, showing up 14.5 to 37.7 hours after the view. So any single `/commit/` hit is "a view, possibly ours" with evidence now, not by caution. PROBE-S (a signed-in owner view) stays UNREAD. The paid-watch bar on the row, at least one feed-linked path that is not ours, is not met. `A-108` closes as built at the close, with this result named.

<!-- findings:begin -->
### Corrections found during P3 (Codex round 1 on commit 9b117d1, read-only, gpt-6.2-sol at xhigh)

- **The packet said a reader got "the empty state". That was wrong.** The A-80 shortened-number retry was already live, so a bare `1.502862`, `2.288513` or `1.999281` fell back to a match on its first digits (`1.50286`, `2.288`, `1.999`). That shows rows matching those digits under the "not necessarily the one you meant" notice. Codex round 2 reconstructed the search without today's change and found each of the three reached its OWN constant that way, alone. The true statement is narrower: the exact search missed, and the reader reached the right row through a shortened match, under a notice that named the shortened digits and warned the row might not be the one meant. `check-resolvability.mjs`'s own MISSES heading uses the same wording ("gets the empty state") and is wrong for the same reason; it is not changed today.
- **84b's cause, the P1 HYPOTHESIS, is now read:** one value change, then a comment-only edit, so `changeFor()` returned kind "text" with no `prevExpect`.
- **The 44a pin did not "break"** as the `7ded5b7` commit body says. The old candidate row is still in `44a.md`, above the appended `3/2` row. The mirror's byte check caught the appended row, and `extract-pins.mjs` moved `pin:44a:U` to the new last-listed row. Also, "the paper does not state C_44" rests on its pages 1-2 only.
- **"Every value finds its row, and says why" claims too much.** The narrower claim: cells this ledger pinned in the past now extend exact search, and an eligible literal match gets an explanation. Notation aliases (57b's `10^-335`) get no sentence, as before.
- **Codex round 2 (on `b76a3a0`) refuted the card sentence's provenance claim a second time** ("pinned as the last-listed row of this constant's table"). By the stop-on-second-appearance rule the sentence now claims less, not more filter: "appears in an earlier pin this ledger kept for this constant, but not in the last-listed rows shown here now."
- **Codex round 3 (on `049483e`, read-only, gpt-6.2-sol at xhigh) found no page defect** and two wording overstatements, taken here as its narrower sentences. (a) After the change all three values match exactly; the sentence appears for `1.502862` on 1a and `2.288513` on 81a, while on 84b the page highlights `1.999281` in the shown comment and correctly shows no sentence. `049483e`'s body ("no word on why") is wrong: the old fallback notice named the prefix. (b) `049483e`'s body says "no prose expect enters the search whole"; the true sentence is that the history reader skips expects whose first non-blank character is not `|`. The card sentence itself HOLDS, and all 85 rows with past pin text carry it (Codex, reproduced against the built page).
<!-- findings:end -->

## State Appendix

- **Section 0.** Primer: `docs/cold-starts/2026-12-02.md`, read whole (no `2026-12-03.md`). Listener: SSE alive (restart marker 2026-12-03T14:29:39Z, hello received), idle wake armed by tool call, waker ladder ranks 1-3 running. Codex: GREEN per the kickoff's `[codex-probe: GREEN …]` line (2026-12-03T14:33:51Z). CI: `check-ci-status --workflow reverify.yml` GREEN at `78ef90b`, exit 0. Deployed-sha drift: NOTHING SWEPT by class (a GitHub Pages lane with no Render service), neither a stop nor a pass. Harness: running 2.1.335 · fleet UNIFORM · installed 2.1.335 (SAME). Recs yesterday: none (`docs/daily/2026-12-02-prelaunch.md` has no `## Recommendation` block; its H2s are BLUF, What changed, State Appendix). Product-love rotation: `check-cycle-rotation.mjs --lane bounds-ledger` exit 0, no cycle picks this lane today.
- **`npm run verify` at `049483e` (the last code commit) exited 1 on ONE leg, `check:lines`** (`check-audit-lines.mjs`: "109 value-vs-source entries checked — 91 at their line, 10 moved, 8 changed"). Every other leg passed: "No drift. 131 files match upstream 42eb84d…" (an upstream sha), "274 claim(s): 272 hold, 0 broken/unreachable, 2 unverified (manual)", state block in sync, and `render-site --check` and `render-constant-pages --check` PASS. **That leg was already red before this session:** the same checker in a detached worktree at `78ef90b` printed the same 10 MOVED entries (84a ×2, 1a, 21a ×2, 71a, 1b ×2, 67a, 3b) and exited 1. None of them is in `44a.md`. The fix re-points `rowLine` in `continuity/depth-audit.json`, with a `rowLineBefore` field that has no shape anywhere in the store yet. It changes the badges readers see on constant pages, so it gets its own reviewed change and is not done today; it routes to `A-47`. CI does not run this leg, so the push below is green in CI and red locally on this one pre-existing leg. <!-- pragma: allowlist sha -->
- **Due-gate snapshot:** `check-due-gates-dispositioned.mjs --snapshot` wrote `tmp/due-gates-snapshot.json`, "8 gate(s) due on/before 2026-12-03": `A-108`, `A-2`, `A-45`, `A-47`, `A-77`, `A-81`, `W-3` (the erdosproblems.com/36 acknowledgement watch), `W-4` (prove each new detector can fail). Its overall exit was 2 (NOTHING-SWEPT on its read-source leg); the snapshot was written.
- **Prior-day retro finding that bears on the choice:** "a sentence stating more than its record supports" recurred 11-29 to 12-01, still on discipline. It bears directly: today's acceptance sentence must say the figure becomes partly structural, and every evidence line here names its command.
- **Revenue:** pre-revenue, and no payment wording in CLAUDE.md. What would make a stranger pay is a paid watch on the constants they cite. `A-108`'s read today is the first step, and it says the evidence for that watch is not there yet (0 feed-linked paths, and a hit cannot be told from our own view). This session cannot take a further step toward revenue without a reader signal.

### Close

ACTION: COMPLETED · item A-45 (the stale-value resolvability floor) · P3 bus 5d3839d9

- **Acceptance met, as the P1 packet and the manager review set it:** `check-resolvability.mjs` "RESULT: 387 of 387 resolvable (100.0%)" after commit `0165162`, and on the live page (Pages build `a21c40b`, built 2026-12-03T18:55:25Z) typing `1.502862` / `2.288513` / `1.999281` shows only `c-1a` / `c-81a` / `c-84b`, with no near-match notice: the card sentence on 1a and 81a, and on 84b the value highlighted in its shown comment ("This row previously recorded that suggested value, $1.999281$."), which the manager's own read took as the why. CI `reverify.yml` and `page-check.yml` green on commit `a21c40b` (`check-ci-status --sha a21c40b9fc3e68d7f4a187ead35fb6571d2b472a`).
- **Changed since the P3 post (bus 5d3839d9):** nothing on the page. The manager review (bus c991187b) marked P3 COMPLETED.
- **Hygiene draft: 8 lines — 1 accepted · 7 amended · 0 rejected.** Accepted: A-108 (the per-constant change feed) closed as built. Amended: A-2 (the drift log; the cycle ran today and is logged as cycle 25 at commits `7ded5b7` and `9b117d1`), A-47 (the depth audit), A-77 (the filed-report check), W-4 (prove each new detector can fail), and W-3 (the erdosproblems.com/36 acknowledgement watch), both of its lines. Each was re-dated by `--set` on every clock the row carries, not the drafted `--extend`. A-81 (the Ramsey newer-paper watcher) was UNDECIDED and is resolved as a re-date to 2026-12-05, when its watcher run is owed. READ-MUTATED: "READ-MUTATED A-77 scripts/render-site.mjs — NOT named in the readCommand: may be the lane's own concurrent P3 edit" — it was this session's own P3 edit. Checks the helper ran: wait-justification "RESULT: PASS — 3 of 141 row(s) carry `waitJustification`; 0 warn / 0 info"; engineering zero "RESULT: PASS — lane bounds-ledger: 0 findings, 0 unreadable". Positive control: the same engineering-zero run printed RED lines for other lanes (agentic-dir, bloom-edu, buddha-ur, frolic, skylark-site), so the check can return findings.
- **Ledger delta** (`continuity/items.json`, through `continuity-edit.mjs`): A-108 (the change feed) closed. A-118 (the resolvability check's misses heading) minted: the heading says a reader "gets the empty state", which the A-80 shortened retry makes untrue; due 2026-12-10. Re-dated: A-2 (the drift log), A-45 (resolvability), A-47 (the depth audit), A-77 (the filed-report check) and W-4 (detector red-arms) to 2026-12-10; A-81 (the Ramsey watcher) to 2026-12-05; W-3 (the /36 watch) to 2026-12-17. W-4's `readCommandTimeoutMs` is now 600000, set by `continuity-edit --set`. A-47 now carries the pre-existing local red on `check:lines` (10 MOVED audit entries, the same at commit `78ef90b`), owed by 2026-12-10.
- **Due-gate verification:** `check-due-gates-dispositioned.mjs` (no flag): "snapshot CURRENT: taken today (2026-12-03); this verdict certifies today's Phase-0 due set of 8 row(s)" and "RESULT: PASS (exit 0)".
- **Receipt:** P3's line still holds; nothing new is written. Encounter blind: A-59 (nothing can tell whether a real reader met a changed page). The outcome is open.
- **Pending reads, scheduled and not done:** A-81 (the Ramsey watcher) runs on 2026-12-05. On 2026-12-10: A-47 (the depth audit) re-points its audit lines and reads its next slice; A-118 (the misses heading) gets its fix; A-2, A-45 and A-77 come due again; W-4 (detector red-arms) re-runs under the raised cap. W-3 (the /36 watch) on 2026-12-17. Due on 2026-12-04: A-89 (the decimal-vs-exact census; the six-shape check comes before its three CUT verdicts are judged), W-17 (the dated newer-papers line on every constant page), A-93 (Anthropic's formal-math release map), A-98 (scripts that act when imported) and A-102 (somewhere on the page for an UNREACHABLE audit entry to say what would settle it).
- **Codex:** codexCalls 3, all read-only foreground `codex exec`, `gpt-6.2-sol` at xhigh, banner workdir checked each round.
