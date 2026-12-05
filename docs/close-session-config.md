# close-session-config — bounds-ledger

What `/close-session` runs in this lane. Created 2026-08-20, because the primer gate approved that
morning was wired as an npm script and **nothing told the close skill to run it** — a gate with no
caller is a gate that never fires, which is this repo's founding defect wearing a new hat.

## The close battery, in order

```
npm run close:primer     # 1. the next session's primer, named for the day it is written, must exist
git status --porcelain   # 2. must be EMPTY — see the warning below
npm run verify > tmp/verify-out.txt 2>&1   # 3. gates + a receipt at the CURRENT HEAD (this exact shape: AGENTS.md § Commands)
```

**1. `npm run close:primer`** — fails unless `docs/cold-starts/<today-MT>.md` exists: a primer is named for the MT day it is WRITTEN (fleet rule since 2026-09-30), and a later-dated file, if one exists, is the one owed instead (`AGENTS.md` § Commands). Until 2026-11-10 it demanded a tomorrow-named file and so exited 1 at every close from 2026-09-30; `A-94` fixed it.
Deliberately **not** in `npm run check` or CI: tonight's primer legitimately does not exist for most
of the day, so a cadence placement would be red from midnight until close ran, and a permanently-red
alarm carries as much information as a permanently-green one. Its self-test *is* in the offline
battery and in CI. Both answers demonstrated live on 2026-08-20 (exit 1 that morning, exit 0 that
evening) and again under the written-date rule on 2026-11-10 (exit 1 with only 2026-11-09.md present,
exit 0 with a temporary 2026-11-10.md, removed in the same call).

**2. `git status --porcelain` must be empty — this is a real gate here, not tidiness.**
`continuity/traffic.json` is a **write-once record**: the GitHub API forgets days older than 14, so
that file is the only copy of anything outside the current window. An uncommitted sample is not
untidiness, it is **data that disappears silently when the session ends**. Found dirty on 2026-08-20
by a close-readiness sweep rather than by anyone remembering. When it is dirty, check the diff is
purely additive (`git diff --numstat`, 0 removed lines) before committing.

**3. `npm run verify`, not `npm run check`** — writes a receipt at the current HEAD. (The receipt rules are single-sourced in `AGENTS.md` § Commands; this is the close-time summary.)
`agent-status` refuses a post claiming gate results unless a receipt exists at the HEAD you actually
have; a receipt for another commit says nothing about the code in hand. Run it **after** the last
commit, or the receipt is stale before you post. Never reach for `--no-verify-receipt` or
`CC_VERIFY_RECEIPT_DISABLED=1` — the override buys one post and loses the cadence.

## Close shape

- **The primer is APPENDED, never overwritten.** `docs/cold-starts/<date>.md` is a multi-session
  document; later sections supersede earlier ones and the earlier ones stay as the record.
- **Engineering zero is structural here, not swept.** `package.json` carries zero dependencies and
  zero devDependencies, so Dependabot has nothing to find; there is no Sentry project, which is why
  `check-instrument-liveness` returns NOTHING SWEPT. Report that as *absence*, never as a clean
  sweep — an absent instrument renders null, never a count. No waiver is needed for residue that
  does not exist.
- **Correct with `--supersedes`, never a silent edit.** If a claim made earlier in the day proved
  wrong, supersede the post that carried it.
- **Held PRs are not loose ends.** Trusted-print instruments wait for the cross-family review lane.
  Open PRs at close are expected when a review has not returned; do not merge to tidy the count.

## What this lane does NOT have

No `carry-forward.md`, no `current-state.md`, no `report-caches.json`. The cold-start primer plus
`continuity/items.json` carry that role, which is the documented layout — their absence is by design
and should not be read as a gap.

## The next session's primer — GENERATED first, prose second (added 2026-08-26)

At close, BEFORE writing a word of the next session's primer, run both — the first WRITES the mechanical sections, the second GRADES them. `<MT-date>` is TODAY's Mountain-Time date, the day the primer is WRITTEN (fleet rule since 2026-09-30; the generator reads the `--out` filename as its target date, and `npm run close:primer` owes that same file). It read "tomorrow's date, the day the primer is READ" until 2026-11-10, which contradicted § 1 above and would have created a tomorrow-named file that the gate then accepts as later-dated (Codex review of `A-94`, finding 1). **Exception: if a primer dated LATER than today already exists in `docs/cold-starts/`, use that file's date instead.** It is the one the next session reads and the one `npm run close:primer` checks, so a close that updated today's file would pass the gate while the primer actually read stayed stale (fleet rule `choosePrimerTarget`, append-later-dated; Codex round 2):

```bash
node scripts/sky.mjs gen-primer-first-action.mjs --repo . --target-date <MT-date> --out docs/cold-starts/<MT-date>.md
node scripts/sky.mjs gen-primer-first-action.mjs --repo . --target-date <MT-date> --check --out docs/cold-starts/<MT-date>.md
```

Generated: the banner slot, the first-action block (the fence under `<!-- primer:first-action -->` in `docs/daily-config.md`, copied verbatim — re-point it by moving that marker, never by editing the primer), the owed-gates LIST, what shipped (from git log), and State rows as `value · as of <stamp> — release: <command>`. Hand prose goes ONLY inside `<!-- hand:begin narrative -->` … `<!-- hand:end narrative -->` (the banner/INVARIANT inside `hand:begin banner`, rewritten in place, never appended under); everything outside the markers is replaced on the next run, and a dropped region is printed, never silent. A file that already holds prose with no markers makes the generator REFUSE — wrap that prose in the narrative markers and re-run; it merges back. `--check` exits 3 on a failed generation-time check: fix the flagged line and re-run. Why (8/26 retro, 11 of 14 lanes): the hand-authored half of a primer drifts, the generated half does not. Fleet read: `node scripts/sky.mjs check-primer-generated.mjs`.

**The week-ahead "Owed, dated" line in the narrative is PASTED OUTPUT, never typed** (2026-12-05, Q12 #19). The generator's owed-gates list covers what is due TODAY; the narrative's longer list (the next seven days) was hand-built, and the 2026-12-04 hand list missed `A-78` and thirteen rows due 12-09. At close, run this and paste its first line verbatim into the narrative (and its second line, if it prints one):

```bash
node scripts/owed-rows.mjs --through <MT-date + 7>
```

It resolves each not-closed row's date with the fleet's own resolver (`cc-due-gates.mjs` `resolveSignalDate`), so it agrees with the due scan by construction, and the line it prints names its own command and read date. It is local-only (it needs the skylark-site checkout) and exits 2 rather than printing an empty list when it cannot run.

## P5 close order (three-stage day)

Re-homed for the three-stage day (P1 → P3 → P5) on 2026-09-25 by the orchestrator; P2/P4 no longer run.

1. Apply the hygiene draft (`tmp/hygiene-draft-bounds-ledger-<MT-date>.md`: ACCEPT / AMEND / REJECT each line), then run the no-flag due-gate verify.
2. Run the ledger gate battery, `node scripts/sky.mjs continuity-check.mjs` (`docs/daily-config.md` § Ledger gate battery; it ran inside P2 until 2026-09-25), and read its own RESULT line.
3. Generate the next session's primer, named for today (the section above). It ran first thing at P2 from 2026-08-27 to 2026-09-25; P2 no longer exists, so the close's run is the only one.

## Tomorrow's primer was generated at P2, not at close (approved 2026-08-27; history — P2 no longer runs, see § P5 close order)

The P2 run was, every day — `<MT-date>` is TOMORROW's Mountain-Time date:

```
node scripts/sky.mjs gen-primer-first-action.mjs --repo . --out docs/cold-starts/<MT-date>.md
node scripts/sky.mjs gen-primer-first-action.mjs --repo . --check --out docs/cold-starts/<MT-date>.md
```

**Why it moved off close.** On 2026-08-27, the day the generator was adopted, running it against
TODAY's primer at midday made it REFUSE at exit 2 — the file held prose with no `hand:` markers, so
nothing in it would have survived. Wrapping the banner and narrative took four minutes at midday. The
same discovery at 20:00, mid close-out, is a scramble against a gate that is already red. The
success signal for the rule is that the close-out generate exits 0 on its FIRST run; it did on
2026-08-27, from P2.

Generalised, and worth applying past this one script: **a newly adopted tool gets its first run
against a file that already exists, at a moment when failing is cheap.** A tool first exercised at
the boundary it was adopted to protect is a tool whose first real test is also its first
emergency.
