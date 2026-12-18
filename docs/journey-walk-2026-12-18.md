# Journey walk, 2026-12-18: an agent, and a reader holding a cited link, arrive cold

Second journey walk on this repo (the first: `docs/journey-walk-2026-11-07.md`). A logged-out, cold
walk of the live site at https://u00dxk2.github.io/bounds-ledger/, at 1440x900 desktop and on an
exact "iPhone 15" device profile (393x659 viewport; touch proof: `matchMedia('(pointer: coarse)')`
true, `'ontouchstart' in window` true). Every finding is tagged OBSERVED (seen on the live site,
with the screen and viewport), HYPOTHESIS or SUGGESTION. Screenshots are local only, under
`tmp/journey-walk-2026-12-18/` (gitignored), named `bl-journey-NN-<screen>.png`.

## Flow chosen, and the rule used

Rule: rotate away from the flow walked last (11-07 walked F-2 as a human's first visit to the
index), and take the surface longest unwalked. F-1 (the drift alarm) ends in a GitHub issue for the
steward and F-3 (receive a correction) is upstream's, so neither is a cold-visitor walk. The agent
surfaces (`llms.txt`, `constants.json`) have never been walked: `git log --since=2026-11-07` shows
15 commits on them (they did not exist at the last walk), 73 on `c/`, 54 on `index.html`. Since
2026-12-12 agents are the primary audience (`CLAUDE.md` § What this lane is), so this walk took two
entries a newcomer actually uses:

- **Entry A, the agent path:** `llms.txt` → `constants.json` → `c/1b.html`, asking "is 0.380868,
  the bound I once cited for the Erdős minimum overlap constant, still current?"
- **Entry B, the cited link (share-link cold-walk variant):** `c/1b.html` opened cold, as someone
  who found that address in a citation, then "← all constants" to the index and the same question.

This flow is not in `docs/key-user-flows.md` (a search for `llms.txt`, `constants.json` and `agent`
there returns 0 matches). See Map vs territory.

## Walk record (analytics exclusion)

- Window (UTC, from clock calls): 2026-12-18T16:22:08Z to 2026-12-18T16:29:29Z.
- Visitor ids: none readable. Looked at `document.cookie` (empty), `localStorage` and
  `sessionStorage` (no keys) in both sessions, and the index's scripts (three inline, no external
  script, `window.posthog` undefined).
- Event-emitting actions: page loads only, plus typing in the index filter (client-side). Nothing
  submitted; no `looks wrong?` link followed; no issue, comment or message of any kind.

## The walk, in order

### Entry A, the agent path (desktop)

1. **`llms.txt`** (`01`). OBSERVED: a short, well-shaped file: what the mirror is, what a row means
   (a listing position, not necessarily the best bound), how to cite (cite the row's source, not
   this ledger), and links to the index, `constants.json`, `changes.xml`, the sitemap and the repo.
   Good. Console: one 404, for `/favicon.ico` at the domain root (still present from 11-07; the
   HTML pages carry an inline icon, the text files cannot).
2. **`constants.json`** (`02`). OBSERVED: top-level `about`, `meaning`, `dates`, `mirror`
   (repository, full 40-hex sha, `mirroredOn: 2026-12-17`) and `constants` (148 entries). Each entry:
   id, name, page, feed, `mirroredPath`, upstream `source` at the mirrored sha, and per side
   `lastListedRow` (raw table text) and `currentTextSince`. All 296 sides have both fields; 0 null
   dates. The `meaning` and `dates` prose is careful and accurate to what the file holds.
   - OBSERVED: **an agent holding an older number cannot answer the question from this file.**
     `0.380868` does not occur anywhere in `constants.json`; the file carries only the last-listed
     row per side. It does give the upstream `source` URL at the mirrored sha, so the answer is one
     more fetch away, but nothing in the file says "an older value you cited may sit higher up the
     table at `source`". The human index answers this exact question in one step (step 8 below).
   - OBSERVED: **the asterisk is unexplained on the agent surface.** 127 of the 296 last-listed
     first cells end in `*` (counted in the browser over every side). Neither `meaning` nor
     `llms.txt` says what it means. The constant page does, near its foot: "Upstream marks bounds
     'for which the level of available verification is currently at minimal levels' with an
     asterisk". An agent reading only the JSON would quote 1b's two starred rows without that
     qualifier.
   - OBSERVED: `currentTextSince` is `2026-12-17` on 118 of 296 sides and `2026-07-24` (the day
     tracking began) on 83. The `dates` field says a date "can be the day this ledger started
     tracking the row", but the entry does not say WHICH kind a given date is; the HTML label does
     ("value changed", "tracked since"). HYPOTHESIS: an agent will read `2026-07-24` as "changed on".
3. **`c/1b.html`** (`03`), followed from the entry's `page`. OBSERVED: page described under Entry B.

### Entry B, the cited link (phone, then desktop)

4. **`c/1b.html`, first screen** (`06`, iPhone 15). OBSERVED: "← all constants", the name, "1b",
   then "Upper bound, last-listed row" and a monospace block of the raw table row: a leading `|`,
   the number in `$…$` with an escaped `\*`, the citation key, and about 450 characters of LaTeX
   source notes. That block fills the first screen. Above the fold there is no mirror date, no
   sha, no "last-listed is not the record" caveat and no word on what the asterisk means. Page
   height 7,132 px (about eleven screens); the asterisk note is at about 5,860 px, "Newer papers"
   at about 5,500 px, "Cite this row" at about 6,230 px, the "Mirrored from … on 2026-12-17" line
   at the foot. No horizontal overflow (scrollWidth 393).
5. **`c/1b.html`, rest of page** (desktop, `03`). OBSERVED: a "Checked or tried against material
   for its cited source" section listing audited OLDER rows, one of which is the `0.380868` row
   (so a reader who scrolls finds their number, with what was checked about it). A "Newer papers"
   paragraph (arXiv search 2026-09-26 to 2026-12-13, 29 papers read, none stronger than the
   strongest bound on this page). Feed link, cite block, snapshot paragraph, run-history link.
   OBSERVED: the page has no filter, so "is my number here?" is Ctrl-F or scroll (unchanged since
   11-07). The cite block reproduces upstream's inconsistent escaping verbatim: the upper bound
   ends `$\*`, the lower `$*`.
6. **"← all constants" → index** (`04` desktop, `07` phone). OBSERVED: the H1 is now "148
   mathematical constants with last-listed bounds rows and, where available, dates for pin changes
   or the start of tracking." The 11-07 headline question survives only in the `<title>`. Filter
   label "Look up a bound you are about to cite", Order control, "Browse all 148 constants",
   snapshot paragraph, Atom-feed line. "148 constants" equals 148 `tr[id^=c-]` rows (DOM) and 148
   entries in `constants.json`. The first card, 1a, is 1,500 px tall on the phone (about 2.3
   screens) because its lower-bound row's notes run to roughly 2,000 characters of Lean and LaTeX
   detail; the phone index is 134,878 px tall in all.
7. **Index: no direct link to the agent files.** OBSERVED: the index's raw HTML, `c/1b.html`,
   `ramsey.html` and `sitemap.xml` contain neither `llms.txt` nor `constants.json`; `robots.txt`
   is 404; the index `<head>` carries only the icon, the canonical and the Atom alternate. And
   because the site is a project page, the conventional `https://u00dxk2.github.io/llms.txt`
   returns 404. The inspected pages had no direct link to the agent files; the index's source link
   leads to the repository README, which links both. (Corrected after review on 2026-12-18; the
   first draft said the files could be found only by guessing the path.)
8. **Index: paste the older number "0.380868"** (`05` desktop, `08` phone). OBSERVED: **the 11-07
   worst seam is fixed (A-100, A-104).** The filter shows only 1b; above the snapshot paragraph,
   in view on the phone without scrolling, a line names the constant, both date labels and says
   "“0.380868” appears in a table row of this constant's mirrored file, but not in the last-listed
   rows shown here. Read the file before citing it." The card repeats that sentence with a link to
   the mirrored file. Two small rough edges remain: the line runs "…value changed 2026-12-17
   “0.380868” appears…" with no full stop between the date and the quote, and the count line
   lower down still reads "1 constant matching “0.380868” — nothing highlighted", which now
   sits beside a verdict that says more.
   OBSERVED: 1b's audit link on the card shows raw LaTeX outside math delimiters:
   "another row, (4-\sqrt{6})/5 \approx 0.310102 [S1958]".

## Three-axis score (the journey as one thing)

- **Narrative coherence: 3/5.** The human index path is now coherent end to end; its worst seam
  from 11-07 is closed and the verdict arrives at the moment of the paste, on both widths. The
  agent path is coherent inside each file (`llms.txt` and `constants.json` say the same, carefully)
  but the three surfaces do not hand off: no page points to the agent files, and the JSON drops the
  two things the page explains (older rows, the asterisk). A cited-link arrival on a phone meets a
  screen of raw table markup with every caveat ten screens down.
- **Design / brand consistency: 4/5.** One quiet type system across index, constant page and the
  text files' voice; the same restrained "listing position" wording everywhere, including inside
  the JSON. Deductions: raw LaTeX in human-facing link text (1b audit link), a missing full stop
  in the match line, the count line's "nothing highlighted" beside the new verdict.
- **Effectiveness: 3/5.** A person can now answer "is the number I cited still current?" in one
  paste. An agent following `llms.txt` gets the current last-listed rows with provenance and a
  correct statement of their meaning, but cannot answer the older-number question from the JSON
  alone, may drop the asterisk qualifier on 43% of rows, and in practice may never find the files.
  Payoff quality: where it is reached, high (dates, sha, audited older rows, a newer-papers check).
- **Overall: 3/5** (11-07 had no numeric score; its words were "good with one broken seam,
  consistent, partial").

## Claims-vs-computed audit

- "148 constants" (index): equals 148 rows in the DOM and 148 `constants` entries. HOLDS.
- "this mirror last changed on 2026-12-17" (index) and `mirror.mirroredOn: 2026-12-17` (JSON):
  agree with each other; not traced to the commit this walk (UNREAD, not checked false).
- `constants.json` "It holds no bound values as numbers" (`llms.txt`): every side carries text in
  `lastListedRow` and a date string, no numeric field (key census over all 148 entries). HOLDS.
- `dates`: "It is null when no such commit is found": 0 nulls over 296 sides. Consistent; not
  re-derived.
- "6 of them report values for this constant, and none of those values is stronger…" (`c/1b`):
  not re-derived this walk (UNREAD).

## Map vs territory

`docs/key-user-flows.md` has no flow for an agent reading `llms.txt` / `constants.json`, and its
11-07 screen list does not include the cited-link arrival on a constant page as a first screen.
Owed to the map by the lane (this helper edits no file but this one): a flow row, e.g. **F-4, an
agent about to cite a number**, enumerating `llms.txt` → `constants.json` → `c/<id>.html` →
`source`, with an `already ships (read 2026-12-18, the browser census above)` line, and a
rotation-log entry naming this walk. The 11-07 list's step 4 ("weakest step", `A-100`) is now
shipped and should say so.

## The pattern

**The page knows; the agent copy does not.** Each thing a careful human reader is told (an older
cited value sits higher up the table; an asterisk means minimal verification; this date is the day
tracking began) is said on the HTML page and left out of the machine-readable copy, which is now
named the primary output. And no page linked the machine-readable copy directly.

## The one fix (SUGGESTION)

Make the agent files findable and self-sufficient in one pass: link `llms.txt` and
`constants.json` from every HTML page (a visible footer line and a `<link rel="alternate"
type="application/json">` in the head) and list them in `sitemap.xml`; and give `constants.json`
the three facts the page carries, as data rather than prose: the asterisk flag per side with
upstream's definition in `meaning`, the date's kind per side (the HTML label's "value changed" /
"text edited" / "tracked since"), and a sentence telling an agent that an older value it holds
should be looked for at `source`. Reversible and selftestable; the wording travels to a public
surface, so it takes the lane's usual cross-family review before it ships. It also feeds A-132
(the six-case usefulness test) directly.

Secondary, for David's taste-gate rather than a micro-fix: the constant page's first phone screen
is raw table markup with every caveat at the foot. A one-line plain summary above it (the shown
numbers, "last-listed, not necessarily the best", the mirror date, the asterisk meaning when
present) would serve the cited-link arrival. The 11-07 favicon 404 is still open and cosmetic.

Not walked: the `looks wrong?` link (opens a prefilled GitHub issue; not followed), the feeds,
`ramsey.html` beyond a text search, and the order-by-recency control.
