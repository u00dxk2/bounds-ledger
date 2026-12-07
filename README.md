# Bounds Ledger

**A continuously re-verified ledger of mathematical records, which alarms when a cited record drifts.**

Best-known bounds, constants and certificates move. The papers, repositories and index pages that cite them do not all move at the same time, so a number you looked up last month may already have been superseded. This repository reports the changes its checks detect in the files it mirrors and the claims it pins.

It is not a record-search engine. On a schedule, it compares its mirror with the live files in scope and checks pinned claims against their sources. A mirror difference or an automated claim failure fails the run. Claims marked manual are reported as UNVERIFIED.

## Is your number in here?

**Look it up on the index: [u00dxk2.github.io/bounds-ledger](https://u00dxk2.github.io/bounds-ledger/).** All 136 tracked constants are on that one page, filtered as you type. For each constant it shows:

- the last-listed upper and lower rows of its bounds table, from our copy, with citation keys simplified for display;
- a short label on each row saying what the ledger has seen of it, for example "value changed" or "text edited — bound unchanged", with its date when the ledger has one;
- a link to upstream's own file for that constant, where the bounds table cites its references.

That link opens the constant's file on upstream's `main` branch, which can be ahead of our copy. Use the row's references and comments to identify its sources, then check what the available material supports. The page needs no account and no clone, and it fetches nothing at runtime. It is a snapshot at the sha pinned under **Current state** below, and it says so on the page.

**One entry, as the page shows it.** As of 2026-11-21, the page for [the real Grothendieck constant](https://u00dxk2.github.io/bounds-ledger/c/10a.html) shows the last-listed upper row `$1.7813^\*$`, labelled "value changed 2026-10-18", and the last-listed lower row `$\dfrac{6\pi}{11}\approx 1.71360$`, labelled "value changed 2026-08-12". Each row also names the reference it cites.

**Small Ramsey numbers R(k, l) have their own page: [ramsey.html](https://u00dxk2.github.io/bounds-ledger/ramsey.html).** It is described below.

**To run the checks yourself, clone the repository and, with Node and a network connection (no account, nothing to install), run:**

```
node scripts/reverify.mjs --check && node scripts/check-claims.mjs
```

The first command compares our copy with upstream. If that passes, the second re-checks the pinned claims, and its output names any claim it reports as UNVERIFIED. How to read the result is under **Check any of that yourself, in about a minute** below. `npm run check` runs those two and more.

The short answer to "is my number in here?" is "maybe, and you can check in one click". **136 named constants** are tracked. Twelve of them are below, chosen because you may recognise them. Each link goes to this repository's mirrored copy, which GitHub renders as the bounds table itself, so you can read the upper and lower rows in this snapshot without cloning anything.

| Constant | The bounds table we watch |
|---|---|
| The real Grothendieck constant | [`10a.md`](ledger/teorth-optimizationproblems/constants/10a.md) |
| Erdős minimum overlap constant | [`1b.md`](ledger/teorth-optimizationproblems/constants/1b.md) |
| Chromatic number of the plane | [`27a.md`](ledger/teorth-optimizationproblems/constants/27a.md) |
| Maximum chromatic number of biplanar graphs | [`27b.md`](ledger/teorth-optimizationproblems/constants/27b.md) |
| The Crouzeix constant | [`2a.md`](ledger/teorth-optimizationproblems/constants/2a.md) |
| Moving sofa constant | [`41a.md`](ledger/teorth-optimizationproblems/constants/41a.md) |
| Lehmer's Mahler measure constant | [`40a.md`](ledger/teorth-optimizationproblems/constants/40a.md) |
| Kissing number in dimension 5 | [`29a.md`](ledger/teorth-optimizationproblems/constants/29a.md) |
| Sphere packing density in **R**⁴ | [`36a.md`](ledger/teorth-optimizationproblems/constants/36a.md) |
| Hadwiger covering / illumination number in **R**³ | [`39a.md`](ledger/teorth-optimizationproblems/constants/39a.md) |
| Bloch's constant | [`57a.md`](ledger/teorth-optimizationproblems/constants/57a.md) |
| Erdős unit distance exponent | [`84a.md`](ledger/teorth-optimizationproblems/constants/84a.md) |

The full set is [`ledger/teorth-optimizationproblems/constants/`](ledger/teorth-optimizationproblems/constants/), one file per constant, plus upstream's own README at [`ledger/teorth-optimizationproblems/README.md`](ledger/teorth-optimizationproblems/README.md). That README is where upstream explains its verification labels and marks the bounds whose available verification is minimal.

**What you are looking at when you click.** Not a live read. It is a copy of upstream's text at the sha pinned in [`manifest.json`](ledger/teorth-optimizationproblems/manifest.json), with line endings folded to LF, which is what makes it checkable: when the live comparison finds a difference, the alarm goes red. The **last-listed row of each table is pinned verbatim**, and a newly appended row trips the mirror diff. What this cannot tell you is which row is "the record". That judgement is deliberately not automated, for the reason set out under the four load-bearing rules below.

**If your number is not in the table above, it may still be tracked:** the twelve are a sample, not the set. And if it is not tracked at all, that is worth an issue. The surfaces this project watches are chosen, not exhaustive.

### The second area: small Ramsey numbers

**[ramsey.html](https://u00dxk2.github.io/bounds-ledger/ramsey.html)** holds what Radziszowski's dynamic survey *Small Ramsey Numbers* prints for the two-colour classical Ramsey numbers of its Section 2.1. It shows the credits the survey gives for each value and the ledger's audit status for each bound in Table Ia. Some bounds credit no outside source, and a source is not always a paper.

**What it covers is narrower than the range it names, and the survey is why.** That range, the 76 pairs R(k, l) with 3 ≤ k ≤ 10 and k ≤ l ≤ 15, is wider than what Table Ia prints, which is 72 of them. The survey gives no value at R(9, 14), R(9, 15), R(10, 13) or R(10, 14). Table Ib adds 50 further upper bounds, every one of them for a pair Table Ia already covers, so it closes none of those four gaps.

Every one of the 122 credited bounds in Table Ia has been attempted against the source the survey credits for it (42 reference keys), and each carries a recorded verdict: 53 sound, 0 defective, 49 unresolved, 20 unreachable. Unreachable means the credited source could not be opened, not that it was read and disagreed (`node scripts/ds1-depth.mjs`, its census line, as of 2026-11-20). That census was finished, and the page rebuilt to show its verdicts, on 2026-10-15 ([`b167f64`](../../commit/b167f64)). Before it, an initial sample of five bounds drawn by position recorded 2 sound, 2 unresolved and 1 unreachable. The page's coverage sentence said "every" until 2026-09-22, when that one sentence was corrected on the owner's approval.

The values are derived from the journal's PDF by [`scripts/extract-ds1.mjs`](scripts/extract-ds1.mjs). It places each number it recognises against the ruled grid the survey itself draws, and it refuses a layout where it detects a placement error rather than emitting a partial table. The table is stored in [`ledger/ejc-ds1/section-2-1.json`](ledger/ejc-ds1/section-2-1.json). The repository keeps no copy of the survey PDF; the journal landing page showed no republication licence when checked. What is stored is extracted values, reference keys, source details and the PDF's fingerprint, and the audit notes keep short quotations, as the [copying page](https://u00dxk2.github.io/bounds-ledger/copying.html) explains.

## One catch, verbatim

On **2026-08-02** the alarm went red on the [Fourier Entropy-Influence constant](ledger/teorth-optimizationproblems/constants/71a.md). Upstream had added a stronger reported lower bound, backed by a certificate on 18 variables, after the row on 17. These lines match the diff our mirror produced, and the spacing marks inside them are upstream's own LaTeX:

```diff
-C_{71}\ >\ 6.514326913930565372,
+C_{71}\ >\ 6.521845710923046575,
```

They come from [`da17be3`](../../commit/da17be3), the first drift here that was purely records moving. Two other constants moved in the same cycle. Each was checked **before** the mirror was updated, because a red alarm is the signal working, not a bug to be silenced; what was and was not verified is in [the write-up](docs/findings/2026-08-02-fourth-drift-first-pure-record-movement.md).

If you had cited `6.5143…` the week before, you could have missed the update. The ledger reported it on 2 August. That is the whole product, and everything below is detail.

## The problem, concretely

The ledger grew out of comparing reported upper bounds for the Erdős minimum-overlap constant. The curated table lists **0.380876**, **0.380871** and **0.380868** in that order.

The method that comparison used is this repository's template: cross-check the sources, date the reported values, and keep the history.

## What it has actually caught

Since the alarm was armed on 2026-07-24, 28 upstream drifts, the most recent resolved on 2026-12-07 — each investigated before the mirror was updated; how far each was checked against primary sources varies by cycle. Each resolution commit records which rows were checked, and the 2026-10-18 and 2026-10-26 ones also list the changed rows that were not. **Every one of them is on the mirrored surface** — which is the constants files plus upstream's own `README.md`, where several of these drifts landed. This count reads the mirror's own history, so a new revision of the survey behind the second watched area, small Ramsey numbers, trips that area's own check and never appears in this number; nor would a change to the erdosproblems entries this ledger pins. One row per resolution *story*, not per changed file and not per cycle — the twenty-seven rows below cover twenty-eight cycles, because the 2026-08-12 row is two of them. To count them yourself: `git log --oneline -- ledger/teorth-optimizationproblems/manifest.json`, minus the initial-snapshot commit `b5e3ac9` and the mirror-extension commit `3a698b1`, neither of which resolved a drift:

| Drift | What moved |
|---|---|
| [`50c8096`](../../commit/50c8096) | Editorial: a dead cross-link and a missing `C` in a LaTeX inequality. **Zero bounds moved** — and it still counted. |
| [`e856de9`](../../commit/e856de9) | Upstream added a constant (20 minutes after the previous drift). |
| [`60a044e`](../../commit/60a044e) | Certified record rows landed; a constant for a problem *solved* in 2026 was added. |
| [`da17be3`](../../commit/da17be3) | The first drift that was purely records moving: `5/3 → 7/√17`, `2.625622 → 2.6273856`, `>6.5143 → >6.5218`. Verified by recomputation before snapshot. |
| [`d30d4e4`](../../commit/d30d4e4) | Upstream re-marked a bound as having minimal available verification. **Every constants file was byte-identical** — the change lived entirely in upstream's README, i.e. in which rows it declares it stands behind. |
| [`ec01082`](../../commit/ec01082) | Two named constants in one morning. The real **Grothendieck constant**: both ends improved by one paper ([arXiv:2608.11158](https://arxiv.org/abs/2608.11158)), settling its tenths digit as 7. And **Crouzeix's conjecture**, upper bound `1+√2 → 2`, claimed proved ([arXiv:2608.03841](https://arxiv.org/abs/2608.03841)). Both verified against the papers before the mirror moved. |
| [`2026-08-12`](docs/findings/2026-08-12-two-record-movements-in-one-cycle.md) | A **priority correction** — a class we had not seen, and it took two cycles as upstream refined the attribution. No bound moved: upstream credited a *second, independent* claimed proof of Crouzeix's conjecture, posted eight days earlier. The preprint server returns HTTP 200 for a bot-protection page, so the citation was confirmed through Crossref instead. |
| [`433091b`](../../commit/433091b) | Upstream added Martinet's constant for totally real number fields (`constants/87a.md`), taking the mirror to 113 files. An addition is not a movement, and the catches-per-week indicator correctly counted it as zero — which is why that indicator is read alongside [`docs/findings/`](docs/findings/) rather than alone. |
| [`8a4192a`](../../commit/8a4192a) | Two record movements in one cycle, and a third row that is the reason this ledger refuses to name records. **Matrix multiplication exponent** `2.371339 → 2.371177` ([arXiv:2608.16884](https://arxiv.org/abs/2608.16884), AlphaEvolve) and the **Gyarmati–Hennecart–Ruzsa sum–difference constant** `1.1835129324 → 1.19102809`, both verified against primary sources before the mirror moved. Meanwhile **Brun's constant** gained a last-listed upper-bound row of `2.1594` that is *conditional on the Generalised Riemann Hypothesis* and therefore **not comparable** with the unconditional `2.288513` above it. Our generated pins assert listing position and never "the record", so the ledger reports the row and makes no claim the bound improved. |
| [`f5b5589`](../../commit/f5b5589) | Editorial again, and the clearest case yet for why editorial still counts. Upstream escaped the markdown-active characters inside inline math on six pages so GitHub would stop rendering them as emphasis; **no number changed anywhere**, and two generated pins broke anyway, because a pin is a byte comparison of a whole table row. Verified against upstream's own commit before the mirror moved: additions and deletions balanced per file, so no row was added or removed, with `7/64=0.109375` and `1.1835129324` byte-identical on both sides as the positive controls. |
| [`3eb95d7`](../../commit/3eb95d7) | The **bounded prime gap constant** arrived, and with it the whole chain `70000000 → 4680 → 600 → 246 → 240` — the last step Stadlmann's, published two days earlier. Its exponent came in the same push. Upstream's own note carries the trap: the exponents of distribution behind these results hold only for smooth moduli, so they do **not** lower-bound `C_66`, "an easy and tempting mistake to make from the abstracts alone". |
| [`c28ffd7`](../../commit/c28ffd7) | Upstream added the unnormalized single-set sum-difference exponent `C_3e` **two minutes before our check ran**. An addition, not a movement. Its published lower pin reads `≈ 1.21` — AlphaEvolve's *inferior* row, not the bound — which is the clearest live example of why a generated pin is a listing position and never a record. |
| [`3907e7a`](../../commit/3907e7a) | Upstream **retracted an attribution it had published for fifteen days**, in its own words: it had described Lorist–Schwenninger as merely acknowledging Jin, which "read a citation of prior public posting as a statement of dependence, and was incorrect." No number moved — `$C_2 = 2$` is byte-identical on both sides — so this is a byte-only pin change on a record-facing event. Our [2026-08-12 finding](docs/findings/2026-08-12-two-record-movements-in-one-cycle.md) had recorded that same claim as *unverified by us, not contradicted*, because a fetch returned the arXiv abstract page rather than the paper; declining to assert it turned out to be right. Every leg of the replacement text was verified before the mirror moved: Crossref for Jin's title, author and v4 date, the arXiv API for LS2026's v2 and posting date, and the rendered **v1** body for upstream's §1 quotation, which is verbatim there and reworded in v2 — so checking it against v2 alone reads as a misquotation and is not one. |
| [`c9b3599`](../../commit/c9b3599) | Editorial, and caught by the CLOSE battery rather than by the scheduled alarm: `npm run verify` exited **1** where this lane's standing red is **3**, and that difference in exit code is what said the failure was upstream and not the brief leg. Upstream swapped one cross-link on `88a.md`, from the Wikipedia article on bounded gaps between primes to the one on Polignac's conjecture. Verified at the live sha before the mirror moved, with the prime-gap prose and the string `246` as the positive control that the fetch was the right document; every bound row byte-identical — `70000000`, `4680`, `600`, `246`, `240`, `2` — with the same citation keys. **The proof that no record moved is a file's ABSENCE from a diff:** `git diff --numstat` over `ledger/claims.json`, the mirrored file, the manifest and this README returns three rows and `claims.json` is not among them, so not one generated pin's `expect` changed. |
| [`d834f10`](../../commit/d834f10) | **Two records moved in one night, and five other pins moved with no bound behind them** — the sharpest case yet for reading a generated pin as a listing position rather than a record. The **bounded prime gap constant** fell `240 → 186`, cited to an OpenAI preprint of 30 August establishing `DHL[40,2]`; the **Steiner ratio** lower bound rose `0.8559 → 0.860*`, which upstream marks *unverified*. Both were checked against the artifacts rather than against the preprints' summaries of themselves: `openai/PrimeGaps186`'s `formalization.yaml` records `sorry_count: 0` for both named theorems, three non-standard axioms beside Lean's own three, and a review block reading `self-assessed` with "No independent human semantic review"; the Steiner Zenodo record carries, in its own description, the certificate counts upstream quotes — 330,193,755 records re-verified, 1,104,177,103 regions at the exact rational `43/50`. Meanwhile **five pins moved with no number behind them**: `47a` and `53a` were pure row reorders (the set-diff said so and the hand diff confirmed it), `41a` gained an asterisk, `50a` lost a row to prose, `8a` gained an escaping fix and a justification. And a **hand claim broke on a rounding direction**: upstream changed Haugland's minimum-overlap bound from `0.380927` to `0.380926` — the truncation, which is strictly below the `0.3809268534330870` the cited paper proves, re-fetched that day with "minimum overlap" and "Haugland" in the same response as the control. |
| [`ce5a57c`](../../commit/ce5a57c) | **The maintainer cleared a queue**: seventeen pull requests merged in about sixteen minutes, one of them ours, and sixteen mirrored files moved at once. **Several records moved**, each read against its source before the mirror did: Spencer's discrepancy constant `7/√17 → 5/√8` from an 8×8 matrix whose discrepancy we recomputed over all 256 sign vectors, and the leading coefficient of the cited upper-bound theorem corrected *upward* `3.7 → 4.1` by the authors' own erratum (the theorem reads `4.1√n + O(1)`); the bidisc Bohr radius `0.3174541 → 0.302825279492`; the Shannon capacity of the 7-cycle through four papers in six weeks to `3.25883262…`; the Furstenberg–Sárközy exponent past `3/4` to `0.75806770413`; and the `≈ 0.733412` exponent (a modulus-205, twelve-residue construction) re-attributed from Lewko to Beigel–Gasarch, who published it first. The pins moved on the **bounded prime gap constant** too, to `240` — and there the record did *not* move: it is still `186`, and upstream now lists rows in date order, so the last row is simply the newest. Reading the sources also turned up four small defects in text merged that day — a dead verification link, a quotation that is not verbatim, an asterisk on one page and not the other, and two control characters where a `\approx` was meant — recorded and not sent. |
| [`ee2c4a0`](../../commit/ee2c4a0) | **Another queue cleared**: about twenty pull requests merged overnight, 23 mirrored files moved, and six pins broke. **The alarm fired and then filed nothing**, because its report was longer than GitHub accepts in an issue; that was fixed the same morning ([`995cce6`](../../commit/995cce6), [`40cb248`](../../commit/40cb248)), and the drift was resolved from the run's log. Two constants were added (`1c`, `1d`), and among the bounds that moved are the **de Bruijn–Newman constant**'s asterisked upper rows, down to `0.1595*`, and the **irrationality measure of π**, to `< 7.101862832357` ([arXiv:2609.11276](https://arxiv.org/abs/2609.11276v2)). A construction our 1b page had described as proposed in an open pull request is now an asterisked row of the table, so that note was retired. Reading the sources also turned up three small points in text merged that day (a written decimal that disagrees with its own fraction, and, by a reading helper's fetches, a reference title that differs from the paper's own and a "not registered" beside a registry record that reads registered), recorded and not sent. |
| [`f85e829`](../../commit/f85e829) | **The largest queue yet**: about thirty-five pull requests merged in twenty-four minutes, one of them ours (a reference title and DOI fix on `13a`), and thirty mirrored files moved. Eight pins broke and three constants were added (`17b`, `89a`, `90a`). The eight moved last-listed rows were read against their sources before the mirror moved, among them the **Komlós discrepancy constant**, whose conjecture is now claimed proved, with an asterisked upper row of `6.9013` ([arXiv:2609.27172](https://arxiv.org/abs/2609.27172v2), Theorem 2.4). One row changed only its words: the `0.79970` lower bound for the binary **Chvátal–Sankoff constant** now says it is a Monte Carlo estimate that holds with probability `1 − 10⁻¹²`, "not a deterministic lower bound". The commit lists the changed rows that were not read. |
| [`e8f7e7f`](../../commit/e8f7e7f) | One constant, five new rows. The **Sidon set constant**'s listed upper bound moved `0.97633 → 0.94304`, cited to a preprint of 26 October ([arXiv:2610.36207](https://arxiv.org/abs/2610.36207)) whose abstract states `diam(A) ≥ k² − 1.88607 k^{3/2}` for `k ≥ 483`; the `0.94304` itself is cited from the paper's Corollary 1.2, which we did not read. A second published row, `0.9435` ([arXiv:2607.01169](https://arxiv.org/abs/2607.01169)), was checked against its abstract too. Three further rows, each announced in the erdosproblems forum thread for problem 30, are asterisked by upstream as unverified and are mirrored as written. |
| [`4210b26`](../../commit/4210b26) | **About fifty pull requests over two days**, 46 mirrored files, seventeen pins broken, and three constants added (`31b`, `89b`, `89c`). The alarm filed four issues, one per scheduled run, and the drift was resolved once, after upstream went quiet. Before the mirror moved, the cited sources were read for all seventeen rows whose old pins broke; 22 further pins moved to a newly last-listed row while their old row stayed on the page, and those new rows were not read. Among the numbers that moved, the last-listed upper row for **Turán's pure power sum constant** went `0.6873358063* → 0.686360751`, and the **Conway thrackle constant** gained a `4/3` upper row ([arXiv:2610.31589](https://arxiv.org/abs/2610.31589)). Ten of the seventeen broken pins kept the same listed bound value; their changes were added and removed asterisks, replay notes and a comment clause. The review also found two discrepancies in the updated mirror (a row whose asterisk was removed while its own comment still calls it not yet replayed, and a cited preprint whose newer arXiv version states a larger bound than the page quotes), recorded and not sent. |
| [`97944af`](../../commit/97944af) | **A burst over one night and morning**: 62 mirrored files moved (56 changed, six added), nine generated pins and one hand claim broke, and six constants were added (`89d`, `91a` to `95a`). The alarm filed [#55](../../issues/55), and the drift was resolved once, after upstream's recorded tip was still unchanged when re-read an hour later. Before the mirror moved, the cited sources were read for the nine rows whose old pins broke and for the hand claim; 54 further pins moved to a newly last-listed row while their old row stayed on the page, and those new rows were not read. **The hand claim broke because upstream fixed the defect it recorded**: from 2026-09-05 the `1b` table printed Haugland's bound as `0.380926`, a truncation below his construction's value, which his paper prints as `0.3809268534330870`, and upstream restored `0.380927` after an exact replay reported in its issue [#348](https://github.com/teorth/optimizationproblems/issues/348). Among the numbers that moved, the **complex Grothendieck constant** gained a `1.4*` lower and a `1.404898554746*` upper row ([arXiv:2609.25462](https://arxiv.org/abs/2609.25462)). One row's changed note, on `3e`, gives a limiting ratio that neither cited source prints; it is mirrored as written. |
| [`0a1de52`](../../commit/0a1de52) | **The second burst of 2026-11-29**: eleven mirrored files moved (upstream's README and ten constant files). One generated pin broke, `94a:U`: the resnap refreshed it to the edited text of the same last-listed row, whose value stayed `$1.570479158429$*`. It re-pointed eleven other pins to newly last-listed rows; their old row strings were still in the files, so the presence check had kept passing them. The newly last-listed rows were not read against their own sources. |
| [`63a6aa3`](../../commit/63a6aa3) | **Upstream's 2026-11-30 merge batch**: twelve mirrored files changed and one constant was added, `4c`, the Behrend constant for three-term progression-free sets. **Three pins broke with no number moving**: on `1a`, `70a` and `89c` the last-listed row kept its numerical expression, lost its trailing asterisk and had its comment cell edited. Rows added below other pins were not read against their own sources. The second render then mislabelled an untouched row on `20c`; the page-date reader was rebuilt in `866ff60` to `1d6d87e` after cross-family review. |
| [`7ded5b7`](../../commit/7ded5b7) | **Problem 44 solved upstream**: `constants/44a.md` now gives $C_{44} = 3/2$ exactly, citing a preprint by Barthe, Ivanisvili, Malliaris and Xie that upstream labels unrefereed, so the upper-bound pin moved from the candidate $1.9916994577$* to $3/2$ and now equals the lower bound already listed. Before the mirror moved, the paper's Theorem 1 was read: it gives $R_d = 3\cdot 2^{d-1}-2$, and with the mirror's own definition $C_{44} = \sup_d R_d/2^d$ that makes the constant exactly $3/2$. The Lean formalization the paper cites was not re-run here. |
| [`c6f25ca`](../../commit/c6f25ca) | **171 upstream commits after our 2026-12-03 snapshot**, after the alarm filed [#61](../../issues/61). Upstream kept merging during the cycle, so a first local snapshot was folded into one final resnap: 63 mirrored files changed, five of them new constants (`21b`, `21c`, `96a`, `97a`, `98a`). Sixteen pins broke. Twelve kept the same last-listed row and the same numerical value; each gained comment text, and three also lost their asterisk. On `1c` the upper bound's fraction changed in place, `1643069/4000000 → 16430687/40000000`. On **`22b`** the old lower row was not removed but reattributed: `1/59.5` now cites Diao's arXiv version, followed by `1/56` for the published version, `1/12`, and an asterisked `1/6` listed last. Rows added below other pins were not read against their own sources. Reviewing this cycle found that pages for constants added after the 2026-11-27 newer-papers search said that search had found nothing about them; those pages now carry no such line. |
| [`b190611`](../../commit/b190611) | **A two-day upstream burst, resolved once** after the alarm filed ten issues ([#62](../../issues/62) to [#71](../../issues/71)). Ten mirrored files changed and one constant was added, `22c`, the minimum ropelength of a nontrivial knot; its tables have no leading pipe, so it has no pins yet. **Four bounds moved**: `1b` upper, `89a` upper, `98a` lower and `9a` lower. Before the mirror moved, each new value's arithmetic was recomputed here: the exact fractions on `1b` and `89a` reduce to the stated values and round the stated way, both integer inequalities printed for `9a` hold, and the `98a` fractions are exact. The proofs, the Lean build on `9a` and the `98a` manuscript were not re-checked. Upstream also changed several closed-form decimals to round to the nearest digit. On `4b` that now shows a lower bound slightly above the value it rounds, while the row's own comment still says the column truncates. It is mirrored as written. |
| [`3cd51c8`](../../commit/3cd51c8) | **A day of upstream merges, resolved once** after the alarm filed [#72](../../issues/72). Upstream's `82efea5` (an upstream sha; it does not exist in this repo) carries 83 commits that the previous snapshot did not, the newest committed at 08:58Z UTC on 2026-12-07, and upstream's main branch still pointed there when the resnap ran, so the mirror moved once. Thirty-one mirrored files changed, upstream's README and 30 constant files, and no constant was added. The expected text of 35 generated pins changed; a generated pin records the last-listed row, not a record. Before the mirror moved, the source cited by each added or changed bound row was read, and none of the bound values disagreed with it. Some smaller details could not be confirmed, such as two certificate hashes. |

**And one of those catches is now in the source.** A correction we found — five citation keys in `constants/15a.md` that did not match the page's own reference list — was submitted upstream and **merged by the repository's maintainer on 2026-08-11** ([`teorth/optimizationproblems#141`](https://github.com/teorth/optimizationproblems/pull/141)). That is the bar this project set for itself: not "we noticed something", but "someone who owns the record agreed and changed it".

### Reading our own records against their sources

Everything above catches upstream **changing**. All of it is structurally blind to upstream being wrong and *staying* wrong: a row that never moves fires nothing, ever. So since 2026-09-10 cited bound rows are read against the source each one cites. The reads that count toward coverage are **drawn by position**, in slices of five since 2026-09-11, at positions `node scripts/depth-audit.mjs --draw <position…>` re-prints for anyone (slice 24, drawn on 2026-11-12, was `--draw 209 259 309 359 409`); rows read because something already looked wrong are labelled as such and counted apart. What the stored fingerprints prove is which row a verdict belongs to. That the positions were fixed before the sources were opened is this repository's own account of the order, which nothing in the artifact independently establishes — the audit says so itself, in the sampling note it prints above its own result.

`node scripts/depth-audit.mjs`, as of 2026-11-20: **111 audit entries: 66 sound, 1 defective, 30 unresolved, 14 unreachable.** An entry records an audit outcome for a row. A retry can update an existing entry, and a row checked both by position and on suspicion can have two entries. 102 entries were drawn by position from the cited bound rows that `node scripts/depth-audit.mjs --corpus` enumerates and defines. Those draws span several mirror revisions: the frame has grown as upstream added rows, earlier slices were drawn from smaller frames, and the audit records which frame each slice used. Today the frame is 798 cited rows of the 901 bound rows across the 120 constant files. The other nine entries were chosen because something already looked wrong, and are counted apart from the coverage figure for exactly that reason. **Neither figure is a rate, and neither is projected onto the corpus.** 111 entries settle nothing about the rest, and the audit prints what it is blind to beside its own result.

The verdicts mean what they say, and the cited source is not always a paper — two of the sound rows were settled against a code repository, and one by recomputing a certificate printed in the constant's own file. *Sound*: the source was read and it supports the row. *Unresolved*: the source was read and does not settle the row — the whole content of that verdict is that it is still open. *Defective*: the source was read and it does not support the row. *Unreachable*: the source could not be read at all, and the eight of those recorded by 2026-09-26 were their own small finding about how checkable this literature is — four publisher bot-walls, a publisher serving a redirect page instead of the paper, a DOI resolver returning 502, a host that refused the connection, and one citation URL that served a "Site not found" page when we read it on 2026-09-05. Upstream replaced that link with the arXiv copy on 2026-09-26, through [`teorth/optimizationproblems#194`](https://github.com/teorth/optimizationproblems/pull/194), and that day the old URL was serving the paper again, so it was down and then up rather than permanently dead.

**The one defective row is about attribution, not the number.** Constant [46a](c/46a.html) credits the bound 58/15 to Bourgain's 1991 paper in *Geometric and Functional Analysis*. The published text of that paper proves 31/8 and states 58/15 on no page. The 58/15 is proved in Bourgain's companion paper, IHES preprint M/90/74 (Proposition 2.15).

**And the verdict counts are narrower than "nothing else is wrong".** A defective verdict means an audited row was not supported by the source it cites. A citation that is wrong *about itself* — a year, a title, a co-author's name, a quotation following a preprint rather than the journal the entry credits — is a real finding and is not what that verdict counts.

### Check any of that yourself, in about a minute

These three steps re-run the current mirror check, exercise the differ, and open one historical catch. They need Node and a clean clone — no package installation, no account. (Run them from a *fresh* clone: step 2 deliberately edits a mirrored file and then restores it with `git checkout`, which would also discard any other local edits to that file.)

```
node scripts/reverify.mjs --check && node scripts/check-claims.mjs   # 1. is the ledger green now?

node -e "require('node:fs').appendFileSync('ledger/teorth-optimizationproblems/constants/2a.md','x')"
node scripts/reverify.mjs --check          # 2a. exit 1, "CHANGED constants/2a.md"
git checkout -- ledger/teorth-optimizationproblems/constants/2a.md
node scripts/reverify.mjs --check          # 2b. exit 0, "No drift." — the half that matters

git show da17be3 -- 'ledger/teorth-optimizationproblems/constants/*.md'   # 3. a real catch, verbatim
```

Step 1 is the two checks that need nothing but a network connection, and it is the fastest read. `npm run check` attempts those two plus ten more, in order (an entry-point guard, the re-derivation of the small Ramsey numbers table from its pinned source, the README state block, the rendered index page, the per-constant pages, a check that each audited row is still on the line it was audited at, the Ramsey page, a notation-coverage check, the deferral gate, and a check on our own David-facing brief) — it needs no account either. In a clone with nothing beside it, the entry-point guard is the one check that does not run: it lives in a second repository the maintainers keep beside this one, it checks how this repo's scripts detect that they were run directly rather than anything in the ledger, and it prints `ENTRY GUARD NOT RUN` instead of failing, so the chain moves on to the other eleven. The first check that fails stops the run. An exit code of 0 means no check that counts toward the exit code failed; disclosed skips and unverified exclusions, like that guard and the brief check below, can remain. A non-zero exit can mean a finding, a source that could not be read, or a check that could not run. Read the output for which.

One leg is reported but deliberately not counted. The brief check verifies a page on `skylarkcreations.com` that went Google-session-only on 2026-09-04, so it cannot be read by any script, ours included — it prints `BRIEF UNVERIFIABLE` on every run and says so. It is excluded from the exit code on the same rule as the two `manual: true` claims above: **reported every run, never green, never counted.** A brief that is genuinely *stale* still fails the gate — only unreachability is excused, and `scripts/check-brief-advisory.mjs --selftest` asserts both halves. Run `npm run check:brief:strict` for that leg's own unexcused verdict.

Step 2 is the one worth doing, and **2b is the half that matters**: an alarm that fires is easy, an alarm that also goes quiet on its own is the property this repo failed to have for its first two days. It demonstrates the differ, not upstream moving — provided step 1 was green and upstream has not pushed in the meantime, the manifest and live shas stay identical and the only change reported is the one you just made.

Step 3 prints the bounds from the fourth cycle as they actually changed: `5/3 → 7/√17`, `2.625622 → 2.6273856`, `>6.5143 → >6.5218`, each with the certificate text upstream attached to it.

What these steps do *not* do is re-derive the mathematics or re-check the primary sources behind each catch; for that the write-ups in [`docs/findings/`](docs/findings/) name their sources and you are invited to go after them.

It has also caught itself. [`docs/findings/`](docs/findings/) holds both kinds of write-up — the drifts above, and every occasion the *instrument* was the thing that was wrong. The worst of the second kind: **the drift alarm was green-by-construction for its first two days**, because a piped command in CI reported the pipe's exit code instead of the check's ([`2026-07-24-drift-alarm-was-never-armed.md`](docs/findings/2026-07-24-drift-alarm-was-never-armed.md)). A ledger whose alarm cannot fail is decoration; those findings are the evidence that this one can.

## Current state

<!-- state-block:start — generated by scripts/render-state-block.mjs; do not hand-edit -->

Generated from committed state by `scripts/render-state-block.mjs`. For the **live** verdict —
whether every claim still holds right now — run `npm run check` and read its exit code.

- **137** mirrored files — 136 constant files plus upstream's repo-root `README.md` — identical as text (CRLF folded to LF) to upstream [`teorth/optimizationproblems`](https://github.com/teorth/optimizationproblems) at `82efea5` (an upstream sha; it does not exist in this repo). The README is in scope because it is where upstream declares which bounds it stands behind: a bound demoted to "verification at minimal levels" leaves every constants file unchanged.
- **286 pinned claims** — 272 generated (one per bounds table, asserting the last-listed row's **position**, never "the record") and 14 hand-written. 2 are `manual: true` and therefore report UNVERIFIED by design: their source blocks automated fetch from CI runners.
- Checks run daily in CI (09:17 UTC), on push, and on demand

<!-- state-block:end -->

## Run it

No dependencies — Node stdlib and `fetch` only. `npm install` installs nothing; its one effect is the `prepare` script, which points git at this repo's pre-commit hook (`git config core.hooksPath .githooks`).

```
npm test         # network-free self-tests (the run prints the live count)
npm run check    # LIVE: re-fetch upstream, diff the mirror, re-verify every claim
```

Individual checks: `scripts/reverify.mjs --check` (mirror diff), `scripts/check-claims.mjs` (cross-surface claims), `scripts/extract-pins.mjs` (regenerate generated pins).

Indicators, which never gate a build and whose live reads never run in CI (CI runs only their offline self-tests) — and which refuse rather than print a figure they cannot stand behind, because a zero from a dead probe is indistinguishable from a measured one: `npm run depth-audit` (what has been read against its own sources, above), `npm run catches` (record movements per week — a ceiling, and it cannot see the Ramsey area at all), `npm run reports` (outside reports arriving through the per-row links on the page).

## How it works

Two complementary checks, because either alone has a blind spot.

**1. Mirror diff** (`reverify.mjs`) — `ledger/teorth-optimizationproblems/` holds a copy of the adopted surface as text, with CRLF line endings folded to LF, and `manifest.json` pinning the upstream sha. A change to that text in any file it mirrors — every `constants/*.md` file plus upstream's root `README.md` — trips it. A change elsewhere in upstream's repository does not, and nothing outside that repository is seen at all.

**2. Claim pins** (`check-claims.mjs`) — `ledger/claims.json` names, per claim, a source URL and the exact string that must still appear there, **on each source that file names**: the upstream repo at live HEAD, arXiv, Wikipedia, erdosproblems.com and the community metadata database behind it, and the two published copies of the *Small Ramsey Numbers* survey. Papers that the mirrored files cite on other hosts are not pinned. Cross-surface divergence produced this lane's founding finding; a same-repo mirror diff would never have seen it.

Coverage is every constant file in the mirror — an upper- and a lower-bound pin generated for each — plus the hand-written claims, which sit *beside* the generated pins rather than in place of them. The exact inventory is in **Current state** above, which is generated; this sentence deliberately carries no count, because the counts that used to sit here went stale twice and the claim built on them was wrong in a way no number would have revealed.

*What it used to say, kept because the mistake is the instructive part:* "220 pins … for each of 110 constant files. The 111th, `1b.md`, is deliberately excluded from generation and hand-pinned as C-1/C-3 instead, **so ledger coverage is complete**." Ledger coverage *was* complete. **Page** coverage was not: the published page builds its rows from generated pins alone, so excluding a file from generation removed it from the page entirely — and the excluded file was `1b`, the Erdős minimum overlap constant this repo opened on, the one in **The problem, concretely** above. Corrected 2026-09-03: nothing is excluded from generation.

## Four rules that are load-bearing

**A red run is the alarm working, not a bug.** Records are *supposed* to move. Re-snapshotting to silence a red run is the one thing that would make this repo worthless. The discipline is: verify against primary sources → `--snapshot` → regenerate pins → commit deliberately. Editorial drift gets the same treatment as numeric drift; the mirror's contract is fidelity to the text, not just "the numbers still look right".

*Rolling one back:* a `--snapshot` that blessed an upstream change you should not have accepted is reverted like any other commit — `git revert` it (mirror, `claims.json` and `manifest.json` move together in one commit), then re-run `scripts/extract-pins.mjs` and commit that too. Pins do not follow the mirror automatically in either direction, which is what makes both the forward and the backward step deliberate.

**An unverifiable claim reports UNVERIFIED, never green.** Two claims cite a page that serves HTTP 403 to datacenter IPs, so CI can never check them. They stay UNVERIFIED permanently and never count toward a pass. A run from a residential connection prints an *advisory* result that touches neither the counts nor the exit code. Two UNVERIFIED claims are not a gap in the ledger — they are the ledger declining to launder an unverifiable fact into a green.

**A generated pin asserts listing position, not "the record".** Each pins the last-listed row of a bounds table, verbatim. Numeric record-ranking is defeated by symbolic cells (`$K_{DR}+10^{-26}$`), negatives and O(·) asymptotics — a ranking prototype mis-picked three constants — and auto-asserting "record" would put unverified mathematical statements into our own ledger. Last-listed is true by construction; a newly appended record trips the mirror diff instead. Only hand claims say "record", because a human checked them.

**A high-churn surface does not get a whole-file alarm.** The community metadata database behind erdosproblems.com is pushed near-daily; mirroring it byte-for-byte would produce a permanently red alarm, which carries exactly as much information as a permanently green one. It is stewarded through pins on specific, stable entries instead.

## Status and limits, stated plainly

- **As of 2026-11-20, the ledger records three externally acknowledged corrections.** The first: five citation keys, submitted as a pull request and merged by the maintainer of the adopted repository on 2026-08-11. The second: a reference cited in two constants' tables, whose URL served a "Site not found" page on 2026-09-05 and 2026-09-21, opened upstream as [`teorth/optimizationproblems#194`](https://github.com/teorth/optimizationproblems/pull/194) on 2026-09-21 and merged by the maintainer on 2026-09-26. **The maintainer corrected our premise when merging:** the old URL was serving the paper again that day, so it had been down and then up, and the change was accepted because a project page that goes up and down is not a stable thing to cite, not because the link was dead. The third: the title and DOI of one reference in `constants/13a.md`, opened upstream as [`teorth/optimizationproblems#244`](https://github.com/teorth/optimizationproblems/pull/244) on 2026-10-20 and merged by the maintainer on 2026-10-26 (UTC), among the pull requests merged that day. A further correction, sent by email to a different site on 2026-07-24 after an adversarial review that cut one claim, has **no recorded reply**; the channels are separate and none of the merges says anything about the email.
- **Two adopted surfaces.** This is not a survey of mathematical records; it is a deep watch on a small, named set.
- **Known limit:** this ledger checks that a cited record still says what it said, and that the surfaces citing it agree. It does not verify the mathematics behind any record — the depth audit above reads a sampled row against the source it cites, which is a different and much weaker thing than checking a proof. Where a bound is supported by a claimed proof that has not been refereed, the ledger tracks the row and upstream's own hedging — it does not adjudicate the proof.
- Bounds do not live in the metadata repository, so a bound correction can never be filed there. Its PR channel covers metadata only.

## One thing deliberately removed

This repository records an outward correction sent to the maintainer of another site in July 2026. That
person is not named here, and the text of the message is not reproduced — both were removed before this
repository was made public. They were private correspondence with someone who never asked to be written
about, and nothing in the mathematics depends on either.

What remains is the finding itself, which is about a *page*, not a person: a public problem index listed an
upper bound that later curated work had superseded. Where documents here discuss the wording of that
message, they describe its substance and what review changed, which is the part with any methodological
value.

Citations of published papers by that author elsewhere in this repository are ordinary scholarly
references in mirrored upstream content, and are untouched.

## Tell us this ledger is wrong

**Open an issue.** A pinned value that no longer matches its source, a claim whose citation does not
support it, a record we have listed as current that has since moved, a check that passes when it should
not — those are the reports worth the most here, and they are welcome without ceremony. Quote the claim
id (`C-3`, `pin:15a:U`) or the file, and say what you expect instead.

This project exists because a cited number can go unchecked for months. A ledger that had no way to be
told it was wrong would be making the same mistake it was built to catch — and unlike the surfaces it
watches, this one is small enough that a single reader can check it.

For security reports specifically, see [`SECURITY.md`](SECURITY.md).
