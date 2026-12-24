---
project: bounds-ledger
---

# daily-config — bounds-ledger

## The first action — DECLARED, and what the primer generator copies

<!-- primer:first-action -->
```
git pull --ff-only
node scripts/sky.mjs update-david-board.mjs --list --json --full-ids --project bounds-ledger
git rev-parse HEAD origin/main
git rev-list --count origin/main...HEAD
node scripts/sky.mjs check-ci-status.mjs --workflow reverify.yml
node scripts/sky.mjs check-ci-status.mjs --workflow page-check.yml
# The next two lines are the short gate. AGENTS.md, Commands, says when npm run verify is owed in their place
npm run check:drift > tmp/drift-out.txt 2>&1
npm run check:claims > tmp/claims-out.txt 2>&1
npm run upstream -- --send
npm run traffic -- --send
npm run reports -- --send
node scripts/open-pulls.mjs --fetch
node scripts/render-constant-pages.mjs
node scripts/render-constant-pages.mjs --check
```

**The last three lines joined on 2026-11-11 (`A-96`, option (b)): they refresh the open pull request
list on every constant page that shows one, every rail day.** Before they joined, the list refreshed
only at a resnap or by hand. On 11-11 it was a week old and showed 60 open pull requests against 89
upstream (30 opened since, 1 closed), and those pages were about to say their list was out of date.
Upstream opens about four a day. A refresh that succeeds records when it read the list (`readAt`),
and the page shows that date; how old the list is when a reader sees it depends on when the commit is
pushed, and nothing enforces the cadence. On a day with no session, or a day `--fetch` refuses, the
list ages, and the page's own out-of-date sentence (shown once the list is more than seven days old,
by the reader's clock, and only with scripts on) is the fallback. `render-constant-pages.mjs --check`
takes several minutes: run it in the background and wait for its exit.

**The review a refresh commit gets: the normal one, nothing special (the outward gate, `AGENTS.md`
§ Hard invariants).** Run the render lines only after `--fetch` exits 0. Put what the render changed
in a commit of its own, made on top of `origin/main` with nothing else unpushed, and give that commit
the same read-only Codex round any other public commit here gets
(`~/.claude/skills/_shared/codex-review.md`), asking what a reader would see differently. Then push
exactly that commit by its sha, `git push origin <full sha>:main`. Three Codex rounds on 2026-11-11
each broke a lighter procedure meant to stand in for that review (staged file names, a list of
preconditions, a fixed comparison prompt): the renderer reads many inputs besides the list (the
mirror, `ledger/claims.json`, `continuity/depth-audit.json`, other stores, one of them settable by an
environment variable to a file outside git, and git history), and its `--check` compares against the
working tree. So no lighter procedure is claimed here.

**The 200 ceiling:** `--fetch` refuses at 200 open pull requests (`scripts/open-pulls.mjs:76`). On
11-11 there were 89, and about 30 opened in the week before, so at that rate it could have arrived
around early December. It did not: on 2026-12-23 there were 43. When it refuses it writes nothing, so the pages keep
their last good list and read date, and the out-of-date sentence shows once that list is more than
seven days old. Fix the fetch then (paginate); never just raise the limit. Recorded on `A-96`
(field `ceiling2026_11_11`).

**`npm run upstream` and `npm run traffic` joined the first action on 2026-11-05.** `npm run upstream` is
`A-77`'s caller, decided that day as option (a) of its onTrigger: the filed-report check runs in this
cadence beside the gate instead of when someone remembers (option (b), a scheduled workflow filing a
public issue, was not chosen: it adds an automation that writes to a public surface, for a check whose
population is three issues). Exit 1 names an issue whose state moved; read it before anything else.
`npm run traffic` keeps the 14-day GitHub traffic window from being lost (it had not run from 09-25 to
11-05, and those days are gone); commit `continuity/traffic.json` with the day's close.

**`-- --send` on those two, and `npm run reports -- --send` beside them, joined on 2026-12-06 (`A-120`).**
Each makes one attempt to send that run's aggregate event to PostHog (`docs/commands.md`, the `--send`
entry). The first three real events and a synthetic control were read back from PostHog by uuid that
day. A send that did not happen exits 4 on an otherwise-0 run; read the line, do not re-run in a loop.
The parity read of these events against the readers' own records is `A-122`, done and closed 2026-12-21: they agree, with one same-day repeat explained on the row.

Run from the repo root, one command per line, **no leading `cd`** and no `&&` chain — a compound the
permission classifier cannot statically resolve parks the pane at a silent prompt that reads exactly
like a hang. Read each exit code directly; never through a pipe (`| tail` reports the pager's `0`,
which is this lane's founding defect).

**`git pull --ff-only` leads, added 2026-09-07, and the reason is that the two loudest instructions in
the primer's banner contradicted each other whenever origin had moved overnight.** The banner says to
start the gate before reading the document, and it also says never to carry a receipt across a code
change. On 2026-09-07 this checkout was 13 files behind — including `scripts/gates.mjs`, which IS
`npm run verify` — so obeying the first instruction literally would have spent a three-minute,
~450-request run on a tree the same banner then forbade trusting. One line, and the conflict is gone.
**Refer to these lines by COMMAND, never by position.** This paragraph used to open "Line 1 is new on
2026-08-28 and it is first on purpose", and inserting the pull above it made that sentence false —
a line-number reference into a block that a different file edits is a stale-reference generator, and
it broke on the very edit that fixed the thing it described.

**The board read (`update-david-board.mjs`) is new on 2026-08-28 and sits above the gate on purpose.**
Every other line in this block asks *is the code green*; none can answer *does David want something*,
and those are different questions. On
2026-08-28 David answered a board card at 02:27Z and the only reason this pane saw it is that a bus
dispatch happened to carry it — with a quiet bus the whole cadence would have run past a live answer
and the day would have closed reporting no blockers. Read the `state` field: `waiting` means he has
ALREADY replied and the ball is with us. Needs `CC_PROMPTS_PIN`; if it is missing the command fails
loudly, which is correct — an unread board is not an empty board.

**The `git rev-list --count` line MUST print `0`.** Any other number means your HEAD and public `main` differ, so check which commit the
`check-ci-status` line names. Both polarities demonstrated on 2026-08-27 at
adoption (KP-78): with two unpushed commits it printed `2`; after the push, `0`.

**The two `npm run check:*` lines are the first gate only when the rule in `AGENTS.md` § Commands allows
the short one** (`A-133` finding 8, approved 2026-12-21). When it does not, run
`npm run verify > tmp/verify-out.txt 2>&1` in their place. Output goes to a file because piping a gate is refused by the pre-commit corruption
guard, correctly.

**`npm run verify` took about 3 minutes on 2026-08-30 (15:04→15:07Z). It has grown since: it now includes the
constant-page check, which alone takes several minutes. Time the next run and reset this figure. Give the call a
10-minute tool timeout.** That is longer than the common 120-second default, so a run left on the
default can be cut off before it finishes. Do NOT background it instead: on this machine a
backgrounded run's exit code is only knowable from a completion notification, and the presence of
`tmp/.verify-receipt.json` is not its verdict — the receipt records an exit code, so read the code,
not the file's existence. What a foreground run returns when the timeout does cut it off has NOT been
measured here; do not assert a failure mode for it.

**Why this fence and not the CI-truth fence below** (declared 2026-08-27): the orchestrator's two
candidates were both CI-truth reads, and the local gate was put first instead. Since 2026-12-24 the CI
read comes before the gate because it decides which gate is owed. It still does not replace the local
drift and claims reads.

**CI truth (R-2, 2026-08-15):** before any "shipped and verified" / "CI green" claim, run

```
node scripts/sky.mjs check-ci-status.mjs --workflow reverify.yml
node scripts/sky.mjs check-ci-status.mjs --workflow page-check.yml
node scripts/sky.mjs check-posted-unpushed.mjs --project bounds-ledger
```

Exit 0 GREEN (a completed run's headSha matches YOUR HEAD) · **2 UNKNOWN (never a pass)** · 3 RED. The last one finds task-completes citing commits absent from origin >3h (exit 3 = findings).

⚠ Keep `--workflow reverify.yml`, but **know which guard is actually protecting this lane** — checked live 2026-08-16 rather than inherited from the dispatch. The fleet warning is about multi-workflow repos where a cron workflow's success masks a red `ci.yml`; this lane now has three workflows (`reverify.yml`, `page-check.yml`, `history-sweep.yml`; read `.github/workflows/`), so `--workflow` does name which one you mean, and the primer runs the read once per build-triggered workflow. What protects us is the **event filter**, which is unconditional in `classifyCiRuns` and not gated on the flag: a `schedule` run can prove RED but never GREEN.

That filter is load-bearing here, because `reverify.yml` **is** the scheduled job (`cron: "17 9 * * *"`). Runs pile up at one sha: at `fd70f11` there were two — a `schedule` success at 09:25Z and a `push` success the previous 19:57Z — and the script counted `1 non-scheduled success`. On any quiet morning where HEAD has not moved since the cron, the overnight run is the **only** run at that sha, and an event-blind read would call that green while nothing had validated the commit. Do not "simplify" to a bare `gh run list --commit`.

`gh` also intermittently serves stale green pages: green must match the commit you have. Same failure the fleet hit 2026-08-15, when a bare read called every repo green over five consecutive `ci.yml` failures.

Both scripts carry `--help` / `--selftest`. Read the exit code by redirect, never through a pipe (`| tail` reports the pipe's 0).

⚠ **A FAILED RUN IS NOT A FAILED CHECK — read the JOB layer before believing this script in either direction (added 2026-08-26).** `check-ci-status.mjs` reads the run-level `conclusion`, and during the GitHub Actions outage that field was wrong **both ways on this repo inside four minutes**: `8a35eaf` reported `completed/failure` with both jobs `queued` and **zero steps executed**, while `1cb3f65` reported `startup_failure` over a `check` job that was `completed/success` with **29 of 29 steps**, drift and claims legs included. Neither verdict was a verdict. Read `gh api repos/u00dxk2/bounds-ledger/actions/jobs/<id>` — positive control that the endpoint reports real conclusions is a settled run (`c25cecd` → `completed/success`, 29 and 7 steps). The script is not wrong, it is **insufficiently specific**, and the gap opens only when the platform is degraded, which is exactly when it is read most anxiously.

⚠ **`check-ci-status.mjs` reads your LOCAL HEAD, so run it from a `main` checkout or its verdict is about a different commit.** Near-miss 2026-08-17: it printed *"GREEN — 1 completed non-scheduled success(es) for HEAD"* while I was checked out on a feature branch, so the green described that branch's PR run and said nothing about `main`, which was red at the time. The script names the sha it used on its first line (`local HEAD cf1e2786a4`) — read that line, not just the verdict. The prompt's standing rule already says to discriminate with `git rev-parse HEAD origin/main`, but it frames that as the response to an UNKNOWN; this failure produced a confident **GREEN**, which is the direction nobody double-checks. Make the rev-parse unconditional: the first-action block at the top of this file already runs `git rev-parse HEAD origin/main` and `git rev-list --count origin/main...HEAD` before `check-ci-status`, and the count MUST print `0` (stated under that block; single-sourced there since 2026-11-04, when a second copy of the same three lines was removed from here). That pair replaced a one-line `&&` chain containing a `$(...)` comparison, which was correct as shell and could not be auto-approved by the permission classifier, so it PARKED the pane at a silent prompt that reads as a hang. One command per line; each exit code is read directly, never through a pipe.

**Both answers demonstrated at adoption, 2026-08-16** (KP-78 — ship no detector without showing it can fail): `--workflow reverify.yml` at HEAD `fd70f11` → exit 0, *"GREEN — 1 completed non-scheduled success(es) for HEAD"*; `--workflow nonexistent.yml` at the same HEAD → exit 2, *"UNKNOWN — CI read failed/unparseable — UNKNOWN, not green"*. It distinguishes; it does not blanket-pass.

## Deployed-sha drift (Section 0 Step 0.7, second leg) — this lane reads NOTHING SWEPT

Step 0.7 is a P0 hard stop with two legs. The CI leg is above. The second leg is
`node scripts/sky.mjs check-deployed-sha-drift.mjs`, and it is written down here because the
fleet's Section 0 is its only other carrier: a lane that never records the read re-derives it every
morning from a 33-service table.

**AS OF 2026-09-06, `bounds-ledger` owns no Render service and this leg reads NOTHING SWEPT — neither
a stop nor a pass.** This lane publishes through GitHub Pages (`build_type: legacy`, source `main` at
`/`), so it is absent from the checker's population by construction, and **the fleet run's own exit 0
is a verdict about 33 other services, not about us.** Say NOTHING SWEPT in words; never report the
fleet's PASS as this lane's.

Read command, and the only thing that settles it:

```
node scripts/sky.mjs check-deployed-sha-drift.mjs
```

**WHAT WOULD FALSIFY THE LINE ABOVE — check this, do not assume it.** The claim is *no Render service
exists for this lane*, and the evidence for it is an ABSENCE from a table, which is the one inference
this repo has a standing rule against. So the as-of matters and the falsifier is explicit: if
`bounds-ledger` ever appears in that run's population — in the `checksPass` block, the `autoDeploy:
off` block, or the other-trigger block — this section is STALE and the drift read becomes a real P0
gate for this lane. A lane that silently LOSES a service reads identically to one that never had one,
and nothing in the output distinguishes them; only re-running it does. Re-read on any change to how
the page is published, and re-state the as-of date when you do.

Measured 2026-09-06: `RESULT: PASS — 0 finding(s) across 33 service(s)`, population `33 checksPass
Render service(s)`, and `bounds-ledger` appears in none of the three blocks. (`--service <name>` is
the only narrowing flag; there is deliberately **no** `--project`, so a lane with no service has no
way to ask the script about itself — proposed upstream as a `--lane <slug>` selector on 2026-09-06.)

## North-star frontmatter — RE-POINTED 2026-12-17 at G-4's close (previously 2026-08-26 at G-3's, 2026-08-22 at G-1's)

Every `docs/daily/<date>-prelaunch.md` carries these four fields. **Copy them from HERE, never from
yesterday's report** — that copy-forward is exactly how a closed goal's flattering number survives.
G-1 closed 2026-08-22 with `north_star_value: 1` / `green`; carrying that forward would report a
CLOSED goal's value as the headline while the live Tier-0 goal reads zero.

```yaml
north_star_metric: a second outside project cites this ledger, seen when it happens (G-6; the value is the count accepted on that row; its readCommand searches GitHub's indexed public code for the repository's name, and the site-address search is A-129's)
north_star_value: 0
north_star_status: expected-zero
north_star_classification: expected-zero
```

**Re-pointed 2026-12-17.** David counted the first outside citation (1337isnot1337/solved-conjectures citing c/38a.html, committed 2026-12-15) toward G-4 and closed it, and set G-6: a second outside project citing us, seen when it happens (card dd612c28; paraphrased, public repo). The value stays 0 because the counted citation belongs to G-4. `npm run reports` still counts reports filed through the per-row links, and cannot see a citation elsewhere; the instrument that found this one was a hand-run code search, and A-129 owes a scheduled one. The paragraphs below describe G-4's era and are kept as history.

**The metric line carries NO path COUNT, and that is deliberate — corrected 2026-08-23.** It said
"all four detection paths" while the goal's readCommand had five legs, and yesterday's report said five;
a sixth landed on 08-23 when the empty-state ship created a new observable. A hand-typed count in a
config that another file is the source of truth for drifts silently every time the command grows,
and drifts in the flattering direction — it under-states what we check. Count the legs of
the live goal's `readCommand` if you need a number; do not re-introduce one here.

**`expected-zero` is a real status, not a red.** G-4 legitimately reads 0 for months — its own
`onTrigger` says the 2026-09-26 read is *could we DETECT an outsider*, not *has one arrived*, and
that is now the ONLY dated read this goal has: **David dropped the 2026-11-06 outcome verdict date
on 2026-09-10** (`G-4.davidRuled2026_09_10`; retired text kept at `noteRetiredOutcomeRead2026_09_10`),
keeping the goal itself unchanged and directing that the project be judged meanwhile on how much of
our own material stands up when we check it — `A-47`, the depth audit. `W-6` keeps its own
2026-11-06 date; his ruling named this goal.

(This block named G-3 until 2026-08-26, when David closed G-3 as MET on
the 08-23 upstream correction and set G-4 in its place. **G-4 is the harder question**, because it
removes our own outbound effort — G-3's single instance ran entirely through an issue we wrote — so a
zero here is even more expected than a zero there was.) A cold reader must be able to tell "zero because nobody has arrived
yet, which is expected" from "zero because the detector is dead", and only the second is
actionable. The detection paths ARE the live goal's `readCommand` — run it; a green chain means we could
detect an outsider and says nothing about whether one came. (This sentence said "the four detection
paths" until 2026-08-23. The count above it was corrected first and this one was missed by twelve
lines — a correction that reaches one copy is not a correction, and the second copy was in the same
file as the first.)

**Do NOT substitute an arrival count.** The traffic sampler read 4 unique repo viewers against 183
unique cloners on 2026-08-22; the clones are largely our own CI, which checks the repo out daily,
on every push and every PR.

## Reading `tmp/.bus-listen.err` — two bounded calls, never a bare `Read`

```
Grep '^--- restart' -n   (on tmp/.bus-listen.err)
Read offset=<line number of the LAST hit> limit=12
```

**Why this is a declared recipe and not a preference.** The `/listen` skill's verification step says
`tail -n 30`, and this lane cannot follow that — file reads go through Read/Grep/Glob here, and `Read`
has no tail affordance. On 2026-08-29 the obvious substitute (a bare `Read` of the file) returned lines
1–386 of 1365 and consumed the entire ~25k-token read cap on the **first tool call of the session**. The
file is append-only *by design* — `listen.mjs` keeps prior sessions above the newest `--- restart`
marker (S-20260827-08) — so it only grows, and the cost recurs every session, larger each time. The
only region anyone ever needs is the one below the newest marker.

**ESCALATE-IF: the newest `--- restart` hit is not the last line-numbered hit Grep returns.** That means
the file rotated or two listeners are writing to it — stop and read the whole marker list before
trusting any line under it. (The fleet-side half — the `/listen` skill's own `tail -n 30` instruction —
is the orchestrator's, routed 2026-08-29 as a fleet-skill defect.)

## Ledger gate battery (was the P2 gate battery)

Re-homed for the three-stage day (P1 → P3 → P5) on 2026-09-25 by the orchestrator; P2/P4 no longer run.

```
node scripts/sky.mjs continuity-check.mjs
```

Run it **at the P5 close, after applying the hygiene draft** (`docs/close-session-config.md`), and read its own RESULT line rather than inferring from a clean commit.

**Why it is pinned here.** On 2026-08-28 P2 diagnosed the tracked-and-untracked class — `A-35` carrying
`expiresOn` but no `expectedSignalBy`, visible to one instrument and invisible to another — and then
shipped a fresh instance of that same class on the same row, `releaseTest` present and `readCommand`
empty, **behind a green board, because `continuity-check` was not in that phase's battery**. The phase
that names a defect class is the phase most likely to ship one, and the only thing that would have
caught it was the checker nobody had wired in. Approved 2026-08-29.

## Two lines every daily report owes (approved 2026-09-11, P1 bucket a)

1. **A line opening `W-7 —`** naming the one instrument read against its own claim that day and what
   it found. The rule has been in CLAUDE.md since 2026-08-24; the token is fixed because the five
   reports from 09-06 to 09-10 carried no such line, so on 09-11 nobody could tell which instrument to
   rotate away from. Tomorrow's line names a DIFFERENT instrument than today's.
2. **Tomorrow's gate order is written once, in the primer.** The report's Recommendation points at
   the primer rather than restating the order. On 09-11 the 09-10 report said `A-42` then `A-20` while
   the primer, written later, said `A-20` first; a cold reader should be able to take one artifact's
   word. Corollary, same approval: `A-47` (the depth audit, a coverage figure over the CITED bound
   rows — read the denominator with `node scripts/depth-audit.mjs --corpus`, never quote one from a
   doc; this line said 543 until 2026-09-13, a figure nothing could reproduce) and `A-48` (the
   second-area citation comparison, binary) never share a sentence or a figure.

## Three more the report owes (approved 2026-09-13, P1 bucket a)

1. **Every Recommendation line carries `[A — user-visible]` or `[B]`.** On 09-12 the Recommendation put
   `A-48` first and the day's user-visible slice second, with nothing saying which was which, and the
   next morning's lead had to reverse it under the 80/20 rule. A cold agent should be able to rank the
   day from the report alone.
2. **An open question carries the command that closes it, or it is not written as open.** The 09-12
   State Appendix left "the Pages build row names `3d65a09` while the tip was `e035373`, and I have not
   established why" with no read beside it, and it arrived in the next kickoff as "unverified either
   way". The command was one line: `gh api repos/u00dxk2/bounds-ledger/pages/builds`.
3. **`A-45` is a FLOOR, so the State Appendix carries its MISSES count and never its ratio.** Release:
   `node scripts/check-resolvability.mjs`, read LOCALLY (CI is fetch-depth 1 and the history walk would
   report a smaller denominator for an infrastructural reason). Ruled 2026-09-13 on the row itself; the
   leading read that moves with the work is `A-47` coverage, never this one.
