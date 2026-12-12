# Evangelism bar — bounds-ledger

Authored 2026-08-25 (A-26). The portfolio asks every project for three things: the ONE core
problem in the user's words, the would-tell-a-friend moment, and the metric that proves movement
toward product-love. This lane had none of them written down, and the gap had been re-reported
as a gap on three consecutive days, which is the stale-blocker pattern this repo is trying to
kill. So it is written now, including the parts that are uncomfortable.

**Superseded in part on 2026-12-12 (David's mission ruling, paraphrased; the verbatim is in agent memory).** Two things below changed. First, the primary user is now an **AI agent** acting for a mathematician, with the person second. The core problem is the same ("is the number I already have still current, and what checked it?" (not David's words), this doc's own phrasing of the user's problem), but an agent can start from `constants.json` and `llms.txt` and then follow the constant's page and the upstream source for citation context. Per-row check results for agents are planned in `A-131`. Second, **measuring readers is approved** (`A-129`). The line under *Reader reach is unmeasured* that kept a reach instrument out of this lane's own approval no longer holds. Stars are a stated goal. A route to the community around Terence Tao's table is wanted (`A-130`), and it still goes through David's yes on a draft. The sections below are kept as written on their dates.

## Who the user is

A mathematician, graduate student, or referee who is **about to cite a number** — a bound, a
constant, a certificate — in a paper, a talk, a problem set, or a review.

They are not looking for records. They already have the number. They got it from a source they
had no particular reason to distrust: a survey, a course page, a well-known problem index, a
previous paper of their own.

## The ONE core problem, in the user's words

> "I got this constant from a page that says it was last edited in January. I don't know if
> that means it's current or that nobody has looked at it since."

Second phrasing of the same problem, which is the one that actually stings:

> "I cited a bound and a referee told me it had been improved. I had no way to know."

The problem is **not** "find me the best known bound". That is a search problem and other people
are better placed to solve it. The problem is **"is the number I already have still true, and
how would I find out without redoing the literature search I did last year?"** Verification, not
discovery. The lane's whole thesis is that these are different jobs and only the second one is
unowned.

## The would-tell-a-friend moment

A user looks up a constant they are about to cite and the page tells them something about their
own citation that they could not have known without re-deriving it themselves:

- **"value changed 2026-08-23"** — the numerals in that row moved, recently, and here is the
  upstream sha and the exact pinned string so you can check it yourself.
- **"text edited 2026-08-24 — bound unchanged"** — somebody touched the row and the number
  held. This is the one that saves a wasted afternoon.
- **"first pinned 2026-07-24 — unchanged since"** — tracked for a month, never moved. A
  believable "nothing to see here", which is worth more than silence.

The moment is the **third** label as much as the first. Before 2026-08-24 all 222 rows carried a
bootstrap date and read as though something had happened that day; a reader could not tell "this
moved" from "we started watching". Telling those apart is what converts a page of numbers into a
page of answers.

The friend-telling sentence we are trying to earn is roughly: *"there's a thing that watches the
bounds page and tells you when a number you cited moved."*

## What would make this NOT worth telling a friend

Stated plainly, because a bar that only lists successes is decoration:

- **Coverage.** If the constant a user cares about is not among the files this ledger mirrors, the
  page has nothing for them and the visit is a dead end. Coverage is the single biggest threat to
  the moment above. **Amended 2026-09-17**: a second area now has its own page — small Ramsey
  numbers R(k, l) as printed in the *Small Ramsey Numbers* survey, `ramsey.html` — so the answer is
  no longer one mirrored surface plus a handful of hand claims. It is still two areas out of the
  whole of mathematics, and the threat stands. Read the live figures rather than quoting this line:
  `node scripts/render-state-block.mjs --check` for the mirrored constants and
  `node scripts/render-ramsey.mjs --check` for the second area's entry count (115 and 72 when this
  line was written; the original text said 111, which was already stale).
- **The record/listing distinction.** The generated pins assert the LAST-LISTED row of a table,
  never "the record". That is correct and deliberate — numeric record-ranking here is defeated
  by symbolic cells, negatives and asymptotics — but a user who reads "value changed" as "the
  record improved" has been misled by their own inference, and the page has to keep saying so.
- **Frequency.** See the loop archetype below. If the answer is almost always "unchanged since",
  the honest read is that the instrument is working and the user still has little reason to
  return.

## Loop archetype: the citation check

**Low-frequency, high-stakes, externally triggered.** The user does not come back daily. They
come back when they are writing, refereeing, or revising — a cadence of weeks to months, driven
by their calendar and not by ours.

This is recorded as `loopArchetype: "citation-check"` in `continuity/health.json`, and it is the
most decision-relevant line in this document, because it disqualifies the metrics the portfolio
reaches for by default:

- **D7-return-rate is the wrong instrument.** A tool used at citation time SHOULD have a bad
  D7 number. Optimising it would push toward engagement mechanics that make the product worse.
- **Session frequency is the wrong instrument** for the same reason.
- **Share-rate and repeat-visit-over-a-quarter are the right shape**, because they survive a
  loop measured in months.

## The metric that would prove movement toward product-love

**The one we want:** the count of *useful non-obvious answers delivered* — a distinct person
looking up a specific constant and getting either a "value changed" or a dated "unchanged since"
they then acted on. That is the moment above, counted.

**The honest status: we cannot read it, and we are not going to pretend otherwise.**

What exists today is a static page on GitHub Pages with no analytics of any kind, and the
arrival figures we do have are close to unusable. **Sampled 2026-08-25** (`npm run traffic`;
re-run it rather than quoting this line later): the trailing 14-day window reads **3 unique
viewers against 194 unique cloners**. The clone figure is largely our own CI, which checks out
on a schedule and on every push and every PR, so number-provenance rule 2 — *is this number
mine?* — disqualifies it outright. The viewer count is the only arrival figure here that is not
mostly ours, and 3 is not a denominator you can compute a rate against.

The date stamp on that paragraph is deliberate. A ledger whose product is noticing stale cited
numbers must not carry undated ones of its own; the first draft of this section quoted a
figure lifted from yesterday's primer and was already a day behind when it was written.

**So the highest-leverage move is to stand up the instrument, not to write a retention target
against a number nobody can read.** The smallest honest instrument, in order:

1. **A per-row "report a problem" click already exists on every row.** That is a real
   intent signal, it requires no analytics stack, and it lands in a place we control. Nothing
   currently counts it over time.
2. **A denominator.** Any privacy-respecting count of distinct lookups — even server-side and
   coarse — turns (1) from an anecdote into a rate.
3. **Only then** a share-rate or quarter-scale return read.

Until (1) and (2) exist, this lane's product-love metric is **NOT MEASURABLE**, and any number
quoted as if it were should be treated as a defect in this document.

## What this bar is not

It is not a launch metric, not a funnel, and not a self-rating. This lane has refused a
self-rating contract on purpose, and an evangelism bar that quietly became a score would be the
same thing wearing a different hat.

## Reader reach is unmeasured, and that absence is CONSIDERED

Approved 2026-09-03. The orchestrator's ruling is the reason this section exists in words rather
than as a shrug: **a clean absence with nothing considered-and-declined reads as a question rather
than an answer.** So the two options are named, and both are dead.

**(a) Client-side analytics on the published page — refused by an enforced invariant.**
`render-site.mjs`'s selftest asserts the page references no third-party asset and fetches nothing
at runtime. That invariant is load-bearing for a public mathematics ledger, and it is checked, not
merely intended.

**(b) A server-side request log — NOT forbidden by that invariant, and this is the correction
worth holding.** The no-fetch rule says nothing about the server. What actually kills this option
is that **GitHub Pages hands us no request log at all.** Anyone re-deriving this will otherwise
conclude the selftest is the whole blocker and propose a server-side read as the way around it.

**Consequences, so they are not re-derived each session:**

- `[reached: …]` on a page ship reads `unknown` with that reason. That is the honest answer, not a
  gap awaiting an instrument.
- `npm run traffic` (repo views) and `npm run reports` (report arrivals) both count github.com,
  **never page readers.** Neither may be quoted as readership.
- Standing up a reach instrument is **not** a substrate task to self-approve. Whether to move to a
  surface that can be measured was `A-34`'s breadth-versus-depth question, and **David answered it on
  2026-09-09: depth.** He ruled to go with depth: read our own 543 records against their
  sources on a schedule, and bring him the second-area comparison once it is ready. So the answer is
  not "wait for a measurable surface" — the ruled work is on the corpus we already hold, which is
  auditable offline at any audience size. The scheduled reading is `A-47`; the comparison he asked for
  was delivered as `A-48` on 2026-09-16 (board card `ba297b25`). **What his 09-09 ruling did NOT settle:** adopting a second
  surface is still his call, and so was `G-4`, whose 2026-11-06 outcome read inherited a denominator
  that cannot fill. **He settled the `G-4` half on 2026-09-10** — *"keep the goal as it is, drop the
  November verdict date, and judge the project meanwhile on how much of our own material stands up
  when we check it"* — so that outcome read is dropped rather than re-dated, the goal is untouched,
  and `A-47` carries the interim judgment (argued, and open to challenge, at
  `G-4.meanwhileJudgment2026_09_10`). Adopting a second surface remains not self-approvable here.

## Passes

### 2026-09-17 — a second area, because coverage is the named threat

The rotation read `check-cycle-rotation.mjs --lane bounds-ledger` printed `evangelism-pass DUE` and
P3 was the pass. Its seven steps, answered:

1. **The core problem, unchanged:** is the number I already have still true, and how would I find
   out without redoing last year's literature search.
2. **The moment, and the gap.** The moment is a reader looking up a value they are about to cite and
   being told something about their own citation. The gap was coverage, which this document already
   names as the single biggest threat: a combinatorialist about to cite R(5, 5) ≤ 46 found nothing
   here at all, because the only area watched was one upstream repository of named constants.
3. **The proving metric is NOT READABLE**, exactly as the metric section above says, and nothing in
   this pass changed that. No analytics exist on the published page and GitHub Pages hands us no
   request log; `[reached: unknown]` is the honest answer. **No instrument was stood up in place of
   the ship.** The one arrival signal that does exist — a report filed through an entry's own link —
   covers the new page from the day it shipped, because each entry's report link carries the title
   prefix `report-rate.mjs` counts as an arrival, asserted in the renderer's self-test.
4. **Real-user evidence: none.** This lane has no evidence ledger and no identified users, so the
   ship rests on judgment and on this document's own naming of coverage as the threat. That forbids
   the CLAIM that the gap is closed for real readers; it does not forbid the change.
5. **Expert best-practice:** no playbook in the research library addresses "a verification ledger's
   coverage of a second mathematical area", and none was invented to fill the slot. What the ship
   does borrow is this repository's own rule that a surface is pinned rather than mirrored when its
   licence does not permit republishing (`A-6`), and its refusal to assert which bound is "the"
   bound.
6. **What shipped:** `ramsey.html`, the second area's own page — every two-colour classical Ramsey
   number the survey prints for 3 ≤ k ≤ 10 and k ≤ l ≤ 15, each value exactly as printed, the
   reference the survey credits beside it, and for every entry whether anyone has read it against
   that reference. Nothing is merged: Table Ia and Table Ib are shown separately where they differ,
   and the four audit outcomes stay four. **No freeze was in play** — this lane has none dated,
   funded or in flight.
7. **The pre-registered read**, since the metric is unreadable: if this works, the observable is a
   report arriving through an entry's own link on this page, counted by `npm run reports`, which
   excludes our own authors. At the arrival rate this lane measures — 1 unique repository viewer in
   the trailing 14 days when the bar was written — **nothing is observable yet, and this ships on
   judgment.** The first such arrival is a single event, not a rate, and is worth surfacing the day
   it lands rather than folding into a weekly line.

### 2026-10-04 — the citing act itself, on a phone

The rotation read `check-cycle-rotation.mjs --lane bounds-ledger` printed `evangelism-pass DUE — P3 IS
the pass` (exit 3), and P3 was the pass.

1. **The core problem, unchanged:** is the number I already have still true, and how would I find
   out without redoing last year's literature search.
2. **The moment, and the gap.** The page's own heading asks "Is the number you cited still
   current?", and each row's cite block is the one control built for the act of citing. On a phone
   it was a 22px-tall summary a dot away from three 20px links. Once opened, it gave the reader no
   way to take the citation away except a long press and a drag across about nine lines. Getting
   the answer was easy; carrying it into the reader's own paper was the step that failed.
3. **The proving metric is NOT READABLE**, exactly as the metric section above says. A copy press is
   not counted and will not be: the page has no analytics, and that is an enforced invariant.
4. **Real-user evidence: none.** The evidence is a synthetic cold walk (the orchestrator's,
   2026-10-02) plus this session's own measurements. Neither is a real reader, so this ships on
   judgment, as the 09-17 pass did.
5. **Expert best-practice:** the 44px touch-target floor is the one the walk measured against. The
   copy button follows this repository's own rules: it is inserted by script, so a reader without
   scripts never sees a dead control, and it copies the block's own text, so the copied citation
   cannot drift from the shown one.
6. **What shipped (`A-70`, 5f42ce7 with review fixes through b1e6b08):** on the live index under
   iPhone 15 emulation, row c-22a's four controls went from 20 to 22px tall to 45px. Each citation
   block has a "Copy citation" button: one tap showed "Copied", and the pasted text equalled the
   block's text, all 516 characters. When the clipboard refuses, the block is selected instead and
   the line says so, never "Copied". The desktop layout read identical before and after. **No
   freeze was in play.** `index.html` is outside the 2026-09-20 freeze on `ramsey.html` and
   `copying.html`.
7. **The pre-registered read**, since the metric is unreadable: the only arrival this page can show
   is a report filed through a row's "looks wrong?" link, now a larger target, counted by `npm run
   reports` and readable at N = 1. It read 0 outside arrivals of 32 raw issues on the morning of the
   pass. Nothing about the copy button itself is observable, by design.

## Review

Re-read this whenever coverage changes materially, when an arrival instrument first produces a
readable number, or at the next forced-decision pass — whichever comes first. If the loop
archetype above turns out to be wrong, most of the metric section is wrong with it.

## Cold audit 2026-11-15

Rotation pass, 41 days after the 2026-10-05 audit, asked for by David. **The auditor was a sub-agent
that read only this file, `docs/key-user-flows.md` (this lane has no `docs/evangelism-evidence.md`)
and the live site by plain HTTP fetch**: the index, `c/1a.html`, `c/41a.html` and `ramsey.html`,
all 200, `Last-Modified` 2026-11-15 19:35 UTC, fetched ~18:30 MT. It read no retro, status post,
report or commit.

**Verdict: distance to the moment UNKNOWN on the evidence; no observed movement.
`evangelismMovement` null**, because the bar's own proving metric is NOT MEASURABLE by design (no
page analytics, no Pages request log; § Reader reach) and no real-user evidence ledger exists. A
null is the honest output here. Nothing tonight shows a stranger reaching the moment, and nothing
could.

**What a stranger sees, cold.** The page asks the right question in its title. Its honesty is real,
and it is the rarest thing about it: every number carries its listing position, its sha and a
caveat that travels inside the citation. What it costs the reader:
- **The shown "bound" is a raw table row, not a number.** 1a's upper bound reads
  `| $1.5027434868$ | [A2026] | Atris. Step function with 65,536 equal steps ...` and runs about 70
  words, with LaTeX shown as `$...$` source. A mathematician who came to check one number has to dig
  it out of a pipe-delimited string. The exact pin is the right thing to keep; it is the wrong thing
  to lead with.
- **The intro and notes run to several hundred words of caveats before and after the table**
  (snapshot vs check date, last-listed vs record, the read-verdict grammar, italic-line rules). Each
  sentence holds up. Together they make the reader do the work of trusting the page.
- **The change labels on the live page are not the three this bar names.** Census of the index:
  175 `tracked since … no movement seen yet`, 50 `value changed`, 8 `text edited`, 7 `bound cell
  edited` (240 labels over 120 rows). `bound cell edited` is not explained in the notes section
  read tonight, and it sits on 1b's upper row, whose shown value (0.3808585504) is not the 0.380868
  in the README's founding story. A reader cannot tell from the page whether that is a moved bound.
- **There is a lot to see.** 35 `value changed` labels are dated October (14 on 10-18, 20 on 10-26,
  1 on 10-28). The material the moment needs exists; the reader who would be told about it does not
  come back to look, and the page has no way to reach them.

**Does the written bar still describe the product?** The core problem and the loop archetype hold.
The moment section is stale in two places: its three labels are not the live vocabulary, and it
leaves out what the product has become since David's 09-09 depth ruling, which is a second answer
per row: whether someone has read the cited row against its source. Refresh below.

**PROPOSAL (not David's words; his taste call)** — Job 1 shape, the moment section only; core
problem, metric and loop archetype unchanged:

> ## The would-tell-a-friend moment
> A researcher about to cite a constant looks it up and learns two things about their own citation
> that they could not have known without redoing the literature search: **whether the number has
> moved since we began watching it** (`value changed <date>`, or a dated `tracked since … no
> movement seen yet`), and **whether anyone has read that row against the source it cites**, with
> what was read and what it said. Then they cite it with that provenance in hand.
> The sentence we are trying to earn: *"there's a ledger that tells you if the bound you're citing
> moved, and whether anyone actually checked the paper."*
> The share channel is the cite block and the row permalink; neither is the moment.

**The ONE change that would most move it: let the reader be told, instead of having to come back.**
This bar's own friend sentence is "a thing that ... **tells you** when a number you cited moved".
The product does not tell anyone anything. It waits to be revisited, on a loop this file says runs
weeks to months, so the October movement was announced to nobody. A static per-constant feed
(`c/<id>.xml`, Atom, written by the renderer beside `c/<id>.html`, one entry per `value changed`)
plus a "watch this constant" link on each page and each cite block keeps the no-runtime-fetch
invariant intact: a link to a feed is not an asset the page loads. It turns the citation check from
a visit into a subscription, and it is the moment as the bar words it. (Feed subscriptions cannot be
counted here either, so it would ship on judgment, like every pass above.) A cheaper second choice is
to lead each row with the bare number and its key and fold the raw pinned row into a disclosure, as
Rotation 10 already does for anchors on constant pages.
