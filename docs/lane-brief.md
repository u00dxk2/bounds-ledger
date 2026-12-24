# A record that moved, and a page that didn't

**David-facing brief · bounds-ledger · 2026-07-24**

> **Source of truth for the hosted brief.** This file is the source; the orchestrator ports it to
> <https://skylarkcreations.com/t/lanes/bounds-ledger> (noindexed). Edit here, then post a bus note
> so it gets re-ported. Never hand David an artifact link - those only work inside the
> chat window they were made in, so they open to nothing in his browser (learned 2026-07-24, the
> hard way).

> ## Sent - 24 July 2026
>
> David opened the gate and emailed the correction to the erdosproblems.com maintainer. **Nothing further is needed from him right now.**
>
> The wording that went out is the corrected version below - with the false "and the source-paper abstracts" clause removed, which *he* caught at his pre-send read.
>
> **What we're waiting for, and it isn't the same thing as being done:** sending is not acknowledgement. The lane's one real metric - externally-acknowledged corrections - was **still 0** when this was sent in July. It moves only when the maintainer replies. *(Corrected 21 December 2026: this used to say a changed ceiling or a moved last-edited date would also count. The page was edited that day, and an edit does not say why it was made, so it is not counted.)*
>
> **One thing to send my way** - forward any reply from the maintainer. Tracked as **W-3**. (Separately, one *decision* stays his: whether we ever comment publicly if the email goes unanswered. See the update below.)
>
> *(This said "two things" until 26 July: it also asked him to glance at the page by hand. That ask is retired - see the update below.)*

> ## Update - 26 July 2026: one of the two asks is retired
>
> **The hand-glance at the page is no longer needed.** When this brief was written we believed the site blocked us outright, so watching it had to be David's eyes. That was half wrong, and the half matters: the block is **IP-dependent** - it refuses our CI servers but serves an ordinary home connection normally. So the page *can* be checked mechanically; it just can't be checked by the always-on CI.
>
> As of today both page-side triggers are pinned and read whenever a session runs the lane's check: the **bound** (does it still say 0.380876?) and the **last-edited date** (has the page been touched since 23 January?). Both checked today - page unchanged on both.
>
> **The honest limit:** it runs when someone runs it, not continuously. If nobody works the lane for a week, nobody checks for a week. Against the screenshot round-trip it buys cadence and removes the human step - it is not stronger evidence than David's own eyes on the page, and it is not a 24/7 monitor. The daily CI alarm still can't see this page, and won't for as long as the site refuses datacenter traffic.
>
> **What's left for David is one thing: forward the maintainer's reply if it comes.** That's the acknowledgement, and no amount of engineering reaches his inbox.
>
> Also since he last read this: a **second surface** is now stewarded - the community metadata database behind erdosproblems.com. Worth knowing for one reason: we checked, and **the bounds are not in it**, so a correction like this one can never be submitted there as a code change. If the email goes unanswered, the remaining route is a **public comment on the problem page itself**. That is outward contact, so it would come to him for a decision first - not something to do on our own.

> ## Update - 28 July 2026: the alarm went off for real, twice
>
> Until this week the watcher had only ever been tested by us - it caught drift, meaning a published number
> quietly changing after other people have already cited it, in a fake file we planted to
> prove it worked. On 28 July the real thing happened: the curated table we mirror was edited upstream, and
> the alarm caught it within the hour. Then it happened again twenty minutes later.
>
> **Neither was a record change, and that turns out to be the more useful result.** The first edit fixed a
> link that pointed at a page which doesn't exist, and restored a character missing from a formula. No number
> moved. The second added a brand-new constant to the table - the first time the thing we're watching has
> *grown* rather than shifted. Our copy went from 109 files to 110 and the number of individual values under
> watch went from 225 to 227, absorbed the same evening.
>
> **Why the boring version matters:** the temptation with a "nothing important changed" alarm is to wave it
> through. We didn't - each change was checked against the source before our copy was updated, which is the
> only discipline that keeps the alarm meaningful. An alarm you're allowed to silence isn't one.
>
> **What it does not change:** the erdosproblems.com page is still untouched - same bound, still last edited
> 23 January. This week's movement was the curated table correcting itself, not anyone acknowledging us. The
> lane's one real metric is still **0**.

> ## Update - 1 August 2026: the biggest drift yet, and the door we've been looking for
>
> The alarm fired again on 1 August - **twelve files**, the largest single event since the lane opened. Every
> change was verified against sources before our copy was updated (including recomputing, by hand, every value
> in the rewritten pages that can be recomputed - all of them check out). Our copy is now 111 files and 229
> pinned values. Two of the twelve matter beyond housekeeping:
>
> **A previously-open problem in the table is now solved - by a construction developed with AI assistance.**
> A brand-new page entered the table for the "single-set sum-difference exponent," recording that the question,
> open until this year, was settled on 29 July 2026, with the construction credited to an AI research
> agent's assistance. Records in this corner of mathematics now move at the pace of software.
>
> **Outside contributors are getting record values accepted with machine-checkable certificates - and at
> least two of them appear to be automated systems.** The rewritten sum-difference page lists records
> submitted through ordinary pull requests by contributors called "Numaro" and "Mosaic Intelligence," each
> with an archived certificate, one with a *replayable checker* anyone can re-run. In plain terms: the venue
> we steward has a working, public acceptance channel for exactly the kind of mechanically-verifiable
> contribution this lane exists to make.
>
> **Why that matters for the metric:** our only outward act so far is one email, unanswered (eight days -
> normal for a personal site). An accepted contribution to the curated table itself would be a public, dated
> acknowledgement that cannot sit in an inbox. Which contribution to build toward is the subject of the
> research question David is running now; nothing outward happens without the usual adversarial review and
> his gate.

> ## Update - 31 August 2026: the number that was zero is now two, and neither of them found us
>
> **Everything below this line was written in July, when the honest answer to "has anyone outside
> confirmed we're right?" was zero. That answer has changed, so read the July material as history.**
>
> **What happened, with dates.** On 20 August we filed a public issue on the curated table - the
> reviewed list of these constants that Terence Tao and two colleagues maintain - saying that one
> record's supporting evidence didn't actually support it. The record was the value 857.567 on the
> entry the table calls 87a, and the worked example printed beside it did not produce that number.
> Three days later, on 23 August, two different people acted on it:
>
> - **A stranger fixed it.** Someone with no connection to us, posting as Chessing234, opened a
>   change request on the table and wrote the fix. Their note ending that change says, in their own
>   words, *"Reported in issue 150."* That is them citing our issue as the reason they did it - we
>   are not inferring it from timing.
> - **Tao closed our issue as done** the same afternoon and committed the correction himself.
>
> **So the count is two, and this lane's founding question is answered.** The premise was that a
> machine watching continuously would find real errors that people who care would then fix. That is
> no longer an argument; it happened, in public, with dates and names attached. You ruled the goal
> met on 26 August.
>
> **The honest limit, and it's the interesting part.** *Neither of them found us.* The path ran
> through an issue a person here wrote and posted - not through anyone discovering our work on their
> own. In the same fortnight the public page had **3 unique visitors**. So we have proved the work
> is useful and have not yet proved anyone can find it. That gap is the new top goal: an outsider
> acting on a record we watch **without us filing the report for them**. It currently reads zero,
> and that zero is measured rather than assumed - we check the paths an arrival would come through.
> Expect it to stay zero for a while; 3 visitors a fortnight cannot produce much.
>
> **Also since the July notes.** The repository has been public since 8 August. There is now a page
> listing all 111 constants we watch, with a "looks wrong?" link on every row so a stranger who
> spots an error can tell us in one click. Today we fixed both document links on every row: they had
> been handing readers the raw file, which a browser shows as one run-on line of symbols instead of a
> readable table - which defeated the one thing the page is for.
>
> **The July email is still unanswered** after five weeks. That is not a rejection; it is a personal
> site with its own cadence. Still the only thing to send my way if it ever arrives.
>
> **Nothing is needed from you.**

> ## Update - 22 September 2026: a second area is watched, and the weekly count cannot see it
>
> **Since 17 September we watch a second area:** the small Ramsey numbers R(k, l), as Radziszowski's
> survey *Small Ramsey Numbers* prints them, on a page of their own. You ruled on 20 September that
> the table is to be rebuilt from the underlying papers as our own arrangement, with the survey still
> credited, and that the page stays as written until then. The rebuild's first working session is
> 24 September.
>
> **One thing to know when you read our numbers.** The weekly count of records that moved covers the
> curated table of constants only, not the Ramsey page and not the Erdős problem entries we also pin. If the survey behind the Ramsey page publishes a new revision, a
> separate daily check turns red until a person has compared the two, but that revision never shows
> up in the weekly count. So a quiet week in that count says nothing about the Ramsey area. We chose
> to say so rather than build a second counter, because the Ramsey table is about to be rebuilt anyway.
>
> **You answered the one question on your board this morning**, and the fix is in: the Ramsey page
> promised every R(k, l) in its range and printed 72 of the 76, without saying which four were
> missing. It now says so, naming them. Nothing else on that page changed, as you asked.

---

In July, an index of Erdős problems listed a number that two later results had beaten. Below is everything behind the correction that was sent, including what we did *not* check.

---

## What we found

There's an old Erdős puzzle: split the numbers 1 to 2N into two equal halves. No matter how cleverly you split them, some amount of "overlap" between the halves is unavoidable. The constant that measures how little overlap you can possibly get away with is what people have been chasing since 1955.

Nobody knows the exact value. What exists is a bracket - a floor and a ceiling that it must sit between. Lowering the ceiling means someone found a cleverer split. That's a search problem, which is why AI systems have been hammering on it: the ceiling has dropped three times since January.

**Update, 21 December 2026: the page has changed.** It was edited that day, gives 0.38068352 ≤ c ≤ 0.380854836…, links the curated table and thanks Terence Tao. We do not know why it was edited. The rest of this write-up describes the page as it stood in July.

In July, [erdosproblems.com/36](https://www.erdosproblems.com/36) still showed the January ceiling. It was last edited 23 January 2026.

**What the page shows:** `0.379005 < c < 0.380876`
**What the field's curated table shows:** `0.379005 < c < 0.380868`

The full sequence of ceilings, and where the page stopped:

| Ceiling | Found by | When | On the page? |
|---|---|---|---|
| 0.380927 | Haugland | 2016 | yes |
| 0.380924 | AlphaEvolve | 2025 | yes |
| **0.380876** | TTT-Discover | Jan 2026 | **shown as current** |
| 0.380871 | Together AI | 2026 | no |
| **0.380868** | SimpleTES | Apr 2026 | **no - current best** |

The correction is one line: the ceiling is 0.380868, not 0.380876.

## Why it matters

Honestly? The number itself barely matters. The difference is eight parts in a million, nobody's work breaks because of it, and a stale bound harms no one on a clock. If this were only about the number, I'd say drop it.

It matters because it is **the exact thing this lane was built to do, actually happening**. The premise was that published records drift faster than the pages citing them get updated. That is now demonstrated rather than argued, on the very first surface we watched. The catch came from the comparison that started this lane, before the continuous alarm existed.

Until now that catch had an audience of one: us. The lane has produced **zero external acknowledgements**, and that number is the whole point - a steward nobody has ever confirmed is right is just a script. Sending this was the shortest path from "we think this works" to someone outside saying so.

The counterweight, which David weighed and accepted: it attaches our name to an unsolicited correction while we're still pre-launch and private.

## Who it went to

erdosproblems.com is maintained by a mathematician who built and curates the site personally. One person, own cadence, no team.

That shapes the tone: they are not a support desk with an SLA, and the page isn't neglected - it's a personal project that a fast-moving result outran. The message should read as a heads-up from someone who found it useful, not a bug report.

The site blocks automated visits, so I could never read its contact page myself. **David found the route and sent it by email on 24 July.**

## How sure we are

Sure about the disagreement. Not sure about the mathematics - and the difference matters, so let me be exact.

**What we verified ourselves:**

- **What the page says.** From your own browser screenshot on 23 July: `0.379005 < c < 0.380876`, no sign of 0.380868, last edited 23 January. At the time we believed we could not check this ourselves, so it rested on your eyes. It has since been confirmed three independent ways that agree - your hand-check, a direct fetch from a home connection, and a real browser read - and re-confirmed on 26 July. The evidence behind the sent message was your screenshot; the corroboration came later and did not change it.
- **What the curated table says.** Terence Tao and two collaborators (Davis and Ivanisvili) maintain a reviewed table of these constants. It lists 0.380868 as current, citing a published paper. We keep a byte-for-byte mirror of that table and re-checked it against the live version on 24 July: **no drift**, all 109 files identical.
- **That the two pages are about the same quantity.** The obvious way to be wrong here is to compare two different problems. The curated table states the equivalence outright and links to that exact page - and independently, *both* of the page's numbers (the floor 0.379005 and the ceiling 0.380876) appear as rows in the table. Two coincidental matches isn't plausible.

> ### What we did *not* verify
>
> **We have not checked the mathematics behind 0.380868.** We did not reproduce the construction or read the proof. We are trusting the authors' paper and Tao's curation of it.
>
> So what we can actually stand behind is *"your page disagrees with the field's curated table, and the table is newer"* - not *"we proved this number."* The draft below is worded to say only the first. If it ever drifted toward the second, it would be overclaiming and I'd pull it.
>
> **This nearly went wrong.** The draft said "cross-checked against the curated table *and the source-paper abstracts*" right up to the moment of sending. It isn't true: none of the three cited abstracts (SimpleTES 2604.19341, White 2201.05704, TTT-Discover 2601.16175) state their numeric bounds - verified 2026-07-24. The phrase was carried over from the Haugland work on 7/23, where the abstract *did* carry the value, and no one re-examined it. The adversarial review attacked the finding from five angles and never audited the evidence sentence. **Our verification of 0.380868 rests on Tao's curated table alone.** Caught at David's pre-send check; clause removed.

The evidence was one day old when it went out - David's screenshot on 23 July, sent 24 July - so the expiry condition we'd set (re-check by hand if the gate opened after 30 July) never came into play.

## What we said

The message itself was private correspondence and is not reproduced here. In substance it gave three
things and nothing else: the later curated upper bound 0.380868 with its paper and arXiv id, the
curated page it sits on, and the resulting bracket 0.379005 < c < 0.380868.

Short on purpose. It gave the value, the source, and a way to disagree - and it doesn't tell a mathematician what their own page should say.

## What the adversarial review changed

Standing rule: nothing goes outward until someone has genuinely tried to break it. Five angles of attack. Three bounced off, **two landed and changed the message** - which is the point of running it.

**Held up.** Two different problems? No - the equivalence is stated in the table, and both of the page's numbers match its rows.

**Held up.** Is the page lagging *deliberately*, on a stricter standard? No - it already cites AI-discovered bounds, so a later result of the same kind is in scope.

**Held up.** Has 0.380868 itself been superseded since? No - re-verified clean on 24 July.

**Landed - cut the 0.380871 line.** The earlier draft cited it too. Its source turns out to be a GitHub README rather than a paper - and naming the project attached to it would point the recipient at a public leaderboard showing an even lower, *unvetted* number we don't stand behind. We'd have broken our own rule about never mixing checked numbers with unchecked ones, in our first outward message. It's also redundant: 0.380868 supersedes it anyway.

**Landed - rewrote the subject line.** It read "upper bound is two curated improvements out of date" - asserting error at someone about their own field. Now it offers information and lets them judge.

## What happens next

**Sent 24 July 2026, by David, by email.** A-3 is closed.

Nothing is owed by anyone right now. The open question is whether it lands, and that's out of our hands - which is the honest shape of a first outward result.

**One thing to send my way, and it's the only one I can't get myself:**

- **Any reply from the maintainer** - paste or forward it. That is the acknowledgement, and it's what moves the lane's metric off zero for the first time.

The other half of this ask used to be yours and no longer is. Both page-side signals - the bound changing to 0.380868, and the last-edited date moving off 23 January - are now pinned and read mechanically whenever a session works this lane (26 July; both checked today, page unchanged). If either moves, it surfaces here without you looking. *(Update, 21 December 2026: both have changed, the ceiling to 0.380854836… rather than 0.380868. That is recorded as a change to the page, not as an acknowledgement.)*

No reply is also an answer, just a slower one. Maintainers of personal projects have their own cadence, and a factual note that sits unanswered for weeks isn't a rejection.

Tracked as **W-3** until one of those arrives or we decide the watch has run its course.

---

*Full detail in-repo: `docs/decisions/2026-07-24-A3-adversarial-review.md` (the review), `docs/decisions/2026-07-23-A3-erdosproblems-report.md` (the original decision).*
