#!/usr/bin/env node
// One static page per constant, at c/<id>.html, generated from the same ledger the table reads.
//
// WHY: until now the only way to point at a constant was `#c-<id>` — an anchor into a single
// long table. A citation could not name a page, a search engine had one document to index for
// every constant we watch, and a reader arriving on the anchor landed mid-table with no context
// for the row under their cursor. A per-constant URL makes the row citable and findable.
//
// WHAT IT DOES NOT DO, and this is the same refusal the table makes: it asserts no record. The
// pins are LAST-LISTED table rows, a listing position, and every page says so in those words.
// It also renders no previously-pinned value as a from-to pair — a current value beside a former
// one is a movement claim whatever noun sits in the sentence (refuted 2026-09-01 on Brun's
// constant, where upstream APPENDED a conditional row below an unconditional one).
//
// ponytail: flat files, no router, no index of its own — the table already is the index, and the
// pages are small enough that 114 of them cost nothing. Revisit if the mirror grows an order of
// magnitude.

import { writeFileSync, readFileSync, mkdirSync, readdirSync, rmSync, existsSync, realpathSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { buildRows, flagUrl, citation, reportLinks, whenLabel, whenHtml, historyUrl, displayCell, readable } from "./render-site.mjs";
import { boundCell, pinEvents, claimsVersions, realDay } from "./lookup.mjs";
import { cellAt } from "./lib/table-row.mjs";
import crypto from "node:crypto";
import { REPO, esc, unesc, copyCiteScript, ogMeta, ogMismatch } from "./lib/html.mjs";
import { noteBlock } from "./openai-math.mjs";
import { newerBlock, newerFor, searchLine, loadStore as loadNewerStore, validateStore as validateNewerStore, STORE as NEWER_STORE } from "./newer-results.mjs";
import { pullsBlock, staleListScript, loadStore as loadPullsStore, validateStore as validatePullsStore, STORE as PULLS_STORE } from "./open-pulls.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUTDIR = join(ROOT, "c");
const SITE = "https://u00dxk2.github.io/bounds-ledger/";
const RUNS = `${REPO}/actions/workflows/reverify.yml`;

import { MARKUP, PLAIN_TITLES, plainTitle } from "./lib/plain-titles.mjs";
import { CONSTANT_ID, isConstantId, firstBadConstantId, constantIdRefusal } from "./lib/constant-id.mjs";
import { mirrorFolderRefusal, RESNAP_STOPPED } from "./lib/mirror-shape.mjs";
import { loadStarDefinition, checkStarDefinition, starSentenceHtml } from "./lib/star-definition.mjs";
export { MARKUP, PLAIN_TITLES, plainTitle };

// DATA-SUFFICIENCY RULE for c/<id>.html (written 2026-11-21, search day; narrowed on Codex's review the
// same day). Each constant page is generated from at least one pinned last-listed row in that constant's
// mirrored file. It shows the pinned row, a date label, and any reference keys the renderer can read.
// A page is never generated from a name alone, and two pages may never differ only in wording. Measured that day over the 120 committed pages: 240 of 240 sides
// render a pinned row ("bound, last-listed row"), and 0 render "not pinned". Any new page template is
// judged against this rule before it ships.
//
// What a search result shows. Says what the page holds and nothing it cannot back: the rows are the
// LAST-LISTED ones (DISCLAIMER), so never "best known" or "record".
export function pageTitle(r) {
  return `${plainTitle(r.title)}: upper and lower bounds (${r.id}) — Bounds Ledger`;
}

// ONLY the clauses two claims passes found true on every page (Codex r1 and r2, 2026-11-05). Dropped
// after refutation: "when each row last changed" (most rows say "tracked since"), "the source to
// cite" (the page links upstream's file, not the cited paper), "any change this ledger has seen" (the
// page shows one published label, and an unresolved drift is not on it). The daily re-check stays in
// the footer, which states it with its own caveat; a snippet cannot carry that caveat.
//
// THE MIRROR DATE, AND NO VALUES (2026-11-26). The description now opens with the day the mirror was
// taken (manifest fetchedAt as an MT day), written "mirrored", never "as of" (round 0: upstream may move
// later that day) and never a change date. The footer states the same day, so the preview says nothing
// the page does not (Codex r2 2026-11-26: the date was in the description only).
//
// Bound VALUES were in this description for two review rounds the same day and were withdrawn. Round 1
// refuted lifting a row's first cell (a note in the row could make it conditional: 81a needs GRH); round
// 2 refuted lifting even a row with no note, because the qualifier can sit OUTSIDE the row, in the
// table's prose or heading (45a's values bound an upper and a lower density that may not exist; 52a's
// bound a limsup and a liminf of a threshold whose existence is conjectured). Two rounds, one defect
// class, so the shape changed: CLAIMS LESS. A value is not safe to show without the context a snippet
// cannot carry, so the snippet shows none of its own (the constant's title, upstream's name for it, is
// repeated as before and may itself contain one, as 10c's does) and sends the reader to the rows. Do not re-add values without
// a design that carries that context; a qualifier word list is the shape both rounds ruled out.
export function pageDescription(r, mirroredOn = null) {
  const lead = mirroredOn ? `Last-listed rows, mirrored ${mirroredOn}.` : "Last-listed rows.";
  return `${lead} Read the rows and any notes on the page before citing. ${plainTitle(r.title)} in teorth/optimizationproblems, with a link to the upstream source file and a citation you can copy.`;
}

// The manifest's fetchedAt as an MT calendar date. Only the full UTC timestamp reverify.mjs writes is
// accepted, and the date must survive a round trip, so V8's roll-over of "2026-02-30" into March is
// refused (Codex r1: a bare "2026-11-25" parses as UTC midnight, the previous MT day; r2: the roll-over).
export function mirrorDate(fetchedAt) {
  if (typeof fetchedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(fetchedAt)) return null;
  const t = Date.parse(fetchedAt);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== fetchedAt.slice(0, 10)) return null;
  return new Date(t).toLocaleDateString("en-CA", { timeZone: "America/Denver" });
}

// The page check, a STATED RULE judged on the rendered page, whose failure mode is a refusal:
//   1. exactly one `<meta name="description"` and one `og:description`, with equal content (ogMismatch);
//   2. the description's first sentence is exactly "Last-listed rows, mirrored <D>." for the given D;
//   3. the footer's mirror sentence states that same D;
//   4. no digit in the description outside that date and the page's own title (so no value can creep
//      back in by a template edit).
// What it does NOT claim, named rather than chased (Codex r3): the description repeats the constant's
// TITLE, and a title can itself carry a value in words or digits (10c's is "six standard deviations
// suffice"); that is the page's own heading and upstream's name, so it is exempt, and a value spelled
// in words outside the title would not be seen. It reads the HTML as text, so a tag hidden inside an
// HTML comment would still be counted; this renderer writes no comments in the head.
export function pageMismatch(r, html, mirroredOn) {
  const h = String(html);
  const tags = (h.match(/<meta name="description"/g) || []).length;
  const og = (h.match(/<meta property="og:description"/g) || []).length;
  if (tags !== 1 || og !== 1) return `${r.id}: the page carries ${tags} description and ${og} og:description tag(s), not 1 and 1`;
  // og:description's CONTENT, on every page (Codex r3: only the fixture compared it).
  const ogBad = ogMismatch(h);
  if (ogBad) return `${r.id}: link-preview tags: ${ogBad}`;
  const desc = renderedDescription(h);
  const lead = `Last-listed rows, mirrored ${mirroredOn}.`;
  if (!desc.startsWith(`${lead} `)) return `${r.id}: the description does not open with "${lead}": ${desc.slice(0, 80)}`;
  // The footer's mirror sentence itself, not the date anywhere in the footer (Codex r3).
  const footer = (h.match(/<footer>[\s\S]*?<\/footer>/) || [""])[0];
  if (!footer.includes(`</code> on ${mirroredOn} — a snapshot at that commit`)) return `${r.id}: the footer's mirror sentence does not state the mirror date ${mirroredOn}, so the preview would say more than the page`;
  const rest = desc.slice(lead.length).replace(plainTitle(r.title), "");
  if (/\d/.test(rest)) return `${r.id}: the description carries a number outside the mirror date and the title: ${desc}`;
  return null;
}

// Every page plus the index, for search engines. robots.txt cannot point at it: crawlers read
// robots.txt only at the host root (RFC 9309 § 2.3), and this site lives under /bounds-ledger/.
// It is submitted in Search Console instead.
export function sitemapXml(ids) {
  const urls = [SITE, `${SITE}ramsey.html`, `${SITE}copying.html`, ...[...ids].sort((a, b) => a.localeCompare(b, "en", { numeric: true })).map((id) => `${SITE}c/${id}.html`)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${esc(u)}</loc></url>`).join("\n")}\n</urlset>\n`;
}
const SITEMAP = join(ROOT, "sitemap.xml");

/**
 * WHEN WE LAST LOOKED, said on the page a citer actually lands on (2026-09-22). The index has
 * said this since 2026-08-27; the constant pages never did. Those pages are what a search result
 * or a "Cite this row" link reaches, which makes them the page this lane's user reads just before
 * citing. Their only freshness words were "a snapshot at that commit, not a live read", which
 * answers the reader's question ("is it current, or has nobody looked since?", docs/evangelism-bar.md)
 * with half of the truth. A dated row can look abandoned when it has been checked every day.
 *
 * DELIBERATELY NOT "an old date means the row has been steady". The page changes only after a
 * person verifies an upstream change and republishes, so during an unresolved drift the alarm is
 * red, upstream HAS moved, and this page still shows the old date. The sentence therefore claims
 * only what the date cannot mean (neglect), and it sends the reader to the run history for the
 * verdict, which is the one read that knows about an unresolved change.
 *
 * SCOPED TO THE DATES AND VALUES, not to "this page" (adversarial review, 2026-09-22). The first
 * draft said "This page changes only after a change upstream has been verified and published here",
 * which this very commit falsifies: the mirror is untouched at 9d57db8 and all 115 pages changed,
 * because a page is also rewritten whenever its renderer is. It also hung the daily-re-check
 * conclusion on the wrong clause — an old date is not neglect BECAUSE of the daily check, not
 * because of what publishing does.
 */
export const FRESHNESS =
  "This row is re-checked against upstream every day by a scheduled job, so an old date above does not mean nobody has looked. The dates and values above change only after an upstream change has been verified and published here, so an old date does not prove nothing has moved upstream either.";

// The handbook look (design rollout, 2026-11-18 MT; A-110's SCREENS.md NEXT row for these pages):
// docs/DESIGN.md's cool tinted neutrals, its book serif for the headline from faces already on the
// reader's device (no font file: the selftest refuses url() and @import), ink-and-underline links,
// sentence-case field labels (the <dt> strings are already written in sentence case; only the old
// uppercase transform is dropped), a double rule under the head, hairlines between entries, and the
// one 2px radius. A "value changed" line (a .when holding a link) is set as an errata slip: ink with a
// solid rule; "no movement seen yet" stays muted with no rule. Styling only: no markup or sentence
// changes. The light values are the index's handbook values; like before, the page sets no dark scheme.
const STYLE = `:root{--ink:#14181f;--muted:#566072;--line:#dde2ea;--code:#f2f5fa;--paper:#fbfcfe;--display:"Palatino Linotype",Palatino,"Iowan Old Style","Book Antiqua",Georgia,serif}
*{box-sizing:border-box}body{margin:0;padding:1.5rem 1.25rem 3rem;font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:var(--paper);max-width:52rem;margin-inline:auto}
a{color:var(--ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:.15em}
h1{font-family:var(--display);font-weight:700;letter-spacing:-.01em;font-size:1.625rem;line-height:1.3;margin:.2rem 0 .1rem}
.id{font-size:.875rem;color:var(--muted)}
.back{font-size:.875rem;display:inline-block;margin-bottom:1.5rem}
dl{margin:1.5rem 0;padding:.25rem 0 0;border-top:3px double var(--ink)}dt{font-weight:600;font-size:.875rem;color:var(--ink);margin-top:1rem;padding-top:1rem;border-top:1px solid var(--line)}dt:first-child{border-top:0}
dd{margin:.375rem 0 0}code{display:block;background:var(--code);border-radius:2px;padding:.5rem .75rem;font-size:.875rem;overflow-x:auto;white-space:pre-wrap;word-break:break-word}
.when{display:block;font-size:.875rem;color:var(--muted);margin-top:.375rem}
.when:has(a){display:block;width:max-content;max-width:100%;color:var(--ink);background:var(--paper);border:1px solid var(--ink);border-radius:2px;padding:.25rem .5rem}
.stale:not([hidden]){display:block;font-size:.875rem;font-weight:600;margin-top:.375rem}
.pin{font-size:.875rem;color:var(--muted);margin-top:.375rem}
.refs{display:block;font-size:.875rem;margin-top:.375rem;overflow-wrap:anywhere}
.sel{color:var(--muted);font-size:.875rem}
.none{color:var(--muted)}
ul.audit{margin:.375rem 0 0;padding-left:1rem}ul.audit li{margin:.25rem 0}
ul.oai{margin:.375rem 0 0;padding-left:1rem}ul.oai li{margin:.25rem 0 .75rem}ul.oai p{margin:.375rem 0}ul.oai .tag{color:var(--muted);font-size:.875rem}
.ours{display:block;width:max-content;max-width:100%;margin-top:.5rem;font-size:.875rem}
.ours+.ours{margin-top:.25rem}
.actions{margin:1.5rem 0;padding-top:1rem;border-top:1px solid var(--line);font-size:.875rem}
.cite code{user-select:all;margin-top:.5rem}
.copy{margin-left:.5rem;font:inherit;font-size:.875rem;color:var(--ink);background:var(--paper);border:1px solid var(--ink);border-radius:2px;padding:.25rem .5rem;cursor:pointer}.copied{margin-left:.5rem;color:var(--muted);font-size:.875rem}
footer{margin-top:2rem;padding-top:1rem;border-top:1px solid var(--line);color:var(--muted);font-size:.875rem}
@media(max-width:60rem){
.actions a{display:inline-block;min-height:44px;padding:.7rem .3rem}
.copy{min-height:44px}
}`;

/**
 * A-47 depth audit, surfaced. Until now a reader could see what we MIRROR and never what we have
 * CHECKED. Those are different claims and only one of them takes work: mirroring is byte-fidelity,
 * checking means somebody opened the cited paper and read it against the row.
 *
 * THE DENOMINATOR IS THE HONEST HALF, and it is load-bearing rather than decoration. A block that
 * showed verdicts without the ratio would read as "this ledger is verified", which is exactly the
 * coverage claim the audit is instructed NOT to manufacture before the auditing exists. Both the
 * numerator and the denominator come from the store; neither is typed on this page.
 */
export function loadAudits() {
  try {
    const s = JSON.parse(readFileSync(join(ROOT, "continuity", "depth-audit.json"), "utf8"));
    const audits = Array.isArray(s.audits) ? s.audits : [];
    // COMPUTED HERE AND OVERWRITTEN ON EVERY ENTRY, so a stored `inMirror: true` can never assert it.
    for (const a of audits) {
      if (a && typeof a === "object") a.inMirror = mirrorHas(a.rowFile, a.rowLine, a.rowText);
    }
    return { audits, corpus: s.meta?.corpus || null };
  } catch {
    // No store, or an unreadable one: the pages render exactly as they did before this existed.
    // An audit block is ADDITIVE, so its absence must never take a constant page down with it.
    return { audits: [], corpus: null };
  }
}

/**
 * VERDICTS ARE AN ALLOWLIST, and an unknown one is DROPPED rather than printed. Adversarial review
 * 2026-09-10 demonstrated the alternative: a store value of "VERIFIED BEST KNOWN BOUND" was emitted
 * verbatim onto a public constant page — the exact claim this file forbids — because the old code
 * fell back to `VERDICT_PROSE[v] || v`. The store is ours, but a renderer that trusts its input to
 * be well-formed is one bad row away from publishing a record claim in this lane's name.
 *
 * LINK TEXT IS PER VERDICT, because "the source we read" beside UNREACHABLE contradicts itself.
 */
/**
 * A VALUE IS SHOWN ONLY WHEN IT IS PROVABLY THE ROW THAT WAS AUDITED AND THAT ROW STILL STANDS.
 * Adversarial review, 2026-09-13: printing the stored rowText's first cell beside "supports this row"
 * trusted the store completely — an entry edited to $9.999999$ with its hash left alone rendered that
 * number as a supported bound, and non-table text or a comment-only cell came through wholesale.
 * Three independent conditions, each able to fail on its own: the text is a table row; its hash is
 * the one recorded when it was audited; and the identical line is still in the mirror today. Any one
 * failing shows NO value — the verdict line still renders, because the reading happened; only the
 * number is withheld, since we can no longer say it is the number that was read.
 */
const MIRROR_PREFIX = "ledger/teorth-optimizationproblems/constants/";
/**
 * THE AUDITED ROW, AT THE AUDITED LINE — not the audited text anywhere in the file (adversarial
 * review round 2, 2026-09-13). The first version searched every line, so changing 1b:23 while the old
 * text survived under a historical note left the check passing and printed the OLD value beside the
 * NEW row. Identity is the recorded location plus the recorded text; an upstream insertion that moves
 * the row is correctly read as "cannot prove it", never guessed at.
 */
export function mirrorHas(rowFile, rowLine, rowText, root = ROOT) {
  if (typeof rowFile !== "string" || typeof rowText !== "string") return false;
  if (!Number.isInteger(rowLine) || rowLine < 1) return false;
  if (!mirrorFileExact(rowFile, root)) return false;
  const want = rowText.trim();
  if (!want) return false;
  try {
    const line = readFileSync(join(root, rowFile), "utf8").split(/\r?\n/)[rowLine - 1];
    return typeof line === "string" && line.trim() === want;
  } catch {
    return false;
  }
}

/**
 * A SOURCE THAT IS A HEADING IN THE MIRROR (A-65, 2026-10-08). 10c's reading is a recomputation of a
 * certificate printed in the constant's own file, so its source is a place in our mirror. It was stored
 * as a link ending `#L281`, a hand-typed line number that an upstream row insertion had already made
 * wrong (the heading was at 283), and that did nothing anyway, because GitHub opens a .md file rendered.
 * So the store keeps the heading's TEXT, copied from the mirror bytes, and this finds its line at
 * render time: the link lands on the heading, and there is no stored number to drift. Exactly one line
 * must match; none or several returns null, and the entry is then refused by name (UNUSABLE_CHECKS),
 * never linked to a guess. Accepted edge, the same one a deleted constant has: an upstream rename of
 * the heading refuses the render until a human re-points the entry.
 */
export function headingLine(file, heading, root = ROOT) {
  if (typeof file !== "string" || typeof heading !== "string") return null;
  if (!mirrorFileExact(file, root)) return null;
  const want = heading.trim();
  if (!/^#{1,6} \S/.test(want)) return null;
  let lines;
  try { lines = readFileSync(join(root, file), "utf8").split(/\r?\n/); } catch { return null; }
  const hits = [];
  lines.forEach((l, i) => { if (l.trim() === want) hits.push(i + 1); });
  return hits.length === 1 ? hits[0] : null;
}

/**
 * THE PATH WE READ MUST BE THE PATH WE PUBLISH (A-65 review r1, 2026-10-08). Both callers build a
 * public URL from the same string they read the file with, and Windows reads `10C.md` or
 * `constants/.\10c.md` as `10c.md` while GitHub serves neither. So the path must be the mirror prefix
 * plus one plain file name, and that name must appear, case and all, in the mirror directory's listing.
 */
export function mirrorFileExact(file, root = ROOT) {
  if (typeof file !== "string" || !file.startsWith(MIRROR_PREFIX)) return false;
  const name = file.slice(MIRROR_PREFIX.length);
  // A-108: the file name is a constant id plus ".md", by the one shared rule (was /^[A-Za-z0-9_-]+\.md$/).
  if (!name.endsWith(".md") || !CONSTANT_ID.test(name.slice(0, -3))) return false;
  try { return readdirSync(join(root, MIRROR_PREFIX)).includes(name); } catch { return false; }
}

/** The code view of one mirrored line; `?plain=1` is what makes the anchor work (see rowLink). */
function mirrorLineHref(file, line) {
  return `${REPO}/blob/main/${file.split("/").map(encodeURIComponent).join("/")}?plain=1#L${line}`;
}

/** Is this audit PROVABLY about the row that stands at its recorded line today? */
export function identityVerified(a) {
  if (!a || typeof a.rowText !== "string" || typeof a.rowTextSha256 !== "string") return false;
  const t = a.rowText.trim();
  if (!t.startsWith("|")) return false;
  const sha16 = crypto.createHash("sha256").update(t, "utf8").digest("hex").slice(0, 16);
  if (sha16 !== a.rowTextSha256) return false;
  return a.inMirror === true;
}

export function verifiedValue(a) {
  return identityVerified(a) ? boundCell(a.rowText.trim()).replace(/<!--[\s\S]*?-->/g, "").trim() : "";
}

/**
 * A PINNED bound-row audit whose identity can no longer be proved is HISTORICAL (round 2's second
 * finding): the reading happened, but on a version of the table that is not the one a reader sees, so
 * the page must neither link the live line nor say the source "supports this row", and it is not
 * counted as a read. Review round 3 closed the gap this left: an audit with NO stored rowText cannot
 * prove identity either, so it is historical too — no identity, no live link, no support claim, no count.
 */
const isStale = (a) => a.leg === "value-vs-source" && !identityVerified(a);

const VERDICT_PROSE = {
  // "source link", NOT "the source we read/reached" (2026-10-01, round 2): the store's `source` is
  // sometimes the copy that was read and sometimes the cited edition's DOI while the reading happened
  // elsewhere (examples, not an inventory: A-47-0020, -0038, -0047, -0048 and -0053, the last being 22a,
  // whose link went to the publisher that refused us). The
  // label now claims nothing about which; the `sourceRead` note beside it says what was actually read.
  // VERDICT TEXT CLAIMS ONLY WHAT THE VERDICT GUARANTEES (review round 3, 2026-10-01, the third round
  // in a row to refute a sentence about our own reading). "The cited source was read/reached" was false
  // for 22a and 32a, where only a preprint was; "supports this row" was wider than the claim checked on
  // 15a and 26a. Every audit checks ONE named claim against what was read, so the text says exactly that,
  // and the sourceRead note beside it says what was read.
  SOUND: { text: "what we read supports the claim we checked in this row", link: "source link" },
  DEFECTIVE: { text: "what we read does NOT support the claim we checked in this row", link: "source link" },
  UNRESOLVED: { text: "what we read could not settle the claim we checked in this row", link: "source link" },
  UNREACHABLE: { text: "the cited source could not be read at all", link: "the source we could not read" },
};

/**
 * WHICH CLAIM WAS CHECKED (A-63 round 1, 2026-10-05). The verdict text above says "the claim we
 * checked" and never which one, so a reader of 15a or 26a took one checked claim for the whole row.
 * An entry whose claim was named BEFORE its source was opened carries `claimReader`, a reader-facing
 * restatement of that claim (the store's `claimChecked` is written for us and never published). The
 * verdict sentence then names it in place of the vague phrase: "the claim we checked: <claimReader>.
 * <result>." The result is CLAIM_RESULT's default for the verdict, or the entry's own `claimResult`
 * where the claim is a question ("…, and whether it credits Lehec") that a bare "supports it" cannot
 * answer; `claimNotCovered` adds what the verdict does not cover. Review r1 rewrote seven of the
 * twenty restatements before any code existed.
 *
 * AN ENTRY WITH NO `claimReader` IS NEVER GIVEN ONE AFTER THE FACT: a claim named after the reading
 * is the failure the depth audit exists to prevent. It keeps the generic verdict text and says so,
 * with UNNAMED_CLAIM, which claims only what the page itself does not do. Review r1 refuted the first
 * wording ("we did not record which claim that was"): several such entries' notes DO record their
 * scope, just not before the reading.
 *
 * THE ONE ROUTE BY WHICH SUCH AN ENTRY GAINS A CLAIM (stated 2026-10-11 after a cross-family review
 * read the rule above as forbidding it): a RETRY. The claim is named and pushed first (A-63's draw
 * fields), the source is then read again under it, and the new reading REPLACES the one the page
 * shows; the earlier reading's fields are kept as `<field>Before<date>` and a dated `retry<date>`
 * field records the attempt. The claim therefore precedes the reading the page shows, which is
 * what the rule protects. Naming a claim for an entry WITHOUT a new reading stays forbidden.
 */
const CLAIM_RESULT = {
  SOUND: "What we read supports it",
  DEFECTIVE: "What we read does NOT support it",
  UNRESOLVED: "What we read could not settle it",
};
const UNNAMED_CLAIM = (what) => `This page does not yet say which part of the ${what} that reading checked`;

/**
 * AN UNREACHABLE ENTRY SAYS WHAT IT LEFT OPEN (A-102, 2026-11-13). Until today the line for a source we
 * could not read said only "the cited source could not be read at all (tried <date>)", while seven such
 * entries carried a claim named before the attempt (`claimReader`) and its stated result, and some
 * carried, in their notes only, the reading that would settle it. A reader who holds the login we lack
 * is exactly the person that sentence should reach, so the page now gives them both.
 *
 * WORDING: "the claim we meant to check", never "the claim we checked": nothing was checked, and the read
 * verdicts' phrase would be false here (manager review, 2026-11-13). The result is the entry's own
 * `claimResult` or UNREACHABLE_RESULT. `claimNotCovered` is NOT rendered on this verdict: with no source
 * read, every part of the claim is uncovered, and the stored exclusions all say so.
 *
 * `settleReader` is the reading that would settle it, written for a reader (no terminal punctuation, no
 * TeX). It is allowed ONLY on an UNREACHABLE entry: on a read verdict the sentence would sit beside a
 * reading and could be taken to qualify it. Each rule is refused by name in UNUSABLE_CHECKS.
 */
const UNREACHABLE_RESULT = "Not settled: the cited source was not reached";
const unreachableText = (a, v) => {
  const tried = attemptDate(a.fetchedAt);
  let s = tried ? `${v.text} (tried ${tried})` : v.text;
  if (a.claimReader) s += `. The claim we meant to check: ${a.claimReader}. ${a.claimResult || UNREACHABLE_RESULT}`;
  if (a.settleReader) s += `. What would settle it: ${a.settleReader}`;
  return s;
};
// Each claim field, when present, is non-blank text with no terminal punctuation of its own: the
// renderer supplies the full stops, so "that X." would print "that X.." and "  " an empty clause
// (code review r2, 2026-10-05).
// No claim field may carry TeX-style markup: the pages load no math renderer, so "BH^{≤d}_{±1}"
// reached 26a's readers as literal braces (A-63, round-one defects, 2026-10-05). Refused here and
// NAMED by its own UNUSABLE_CHECKS reason. A bare "^2" or "C_32" is ordinary plain-text notation and
// passes; only a braced group or a backslash command is refused.
const TEX_MARKUP = /\^\{|_\{|\\[A-Za-z]/;
const claimMarkupFree = (a) => [a.claimReader, a.claimResult, a.claimNotCovered].every((v) => typeof v !== "string" || !TEX_MARKUP.test(v));
// `!`, `?` and `…` joined on 2026-11-13 (A-102, Codex review r1): "the issue!" printed "the issue!.".
// Measured then: 0 of 111 stored entries carry a claim field ending in any of them.
const claimText = (v) => v === undefined || (typeof v === "string" && v.trim() !== "" && !/[.;:!?…]\s*$/.test(v) && !TEX_MARKUP.test(v));
// A SOURCE IS ONE URL (A-102, Codex review r1, 2026-11-13). A-47-0081 stored prose and a second URL in
// `source`; safeUrl accepted the whole string and the page emitted it as one malformed link. Prose
// belongs in sourceRead or notes. Measured then: 1 of 111 stored sources carried whitespace (corrected).
const sourceSingleUrl = (a) => typeof a.source !== "string" || !/\s/.test(a.source.trim());
// A result or an exclusion with no claim to attach to would print beside the generic text and read
// as if it answered "the claim we checked"; refused, like any other malformed entry. So is a claim on
// an entry with no recognised leg: such an entry is never judged stale (isStale reads the leg), so a
// named claim there could print beside a row nobody can match (code review r2, finding 2).
// THE THREE SOURCE-HEADING FIELDS COME TOGETHER OR NOT AT ALL (A-65). `sourceHeading` is the mirror's
// exact heading line, TeX included, used only to find the line; `sourceHeadingReader` is what the page
// prints, so it carries no markup and no `$`. A partial set, or a heading that is not exactly one line
// of `sourceFile`, is refused: half a set would print a heading with no link to it, or the reverse.
// A STORED SOURCE CARRIES NO FRAGMENT, on any host (A-65 reviews r1 to r3). A stored `#L281` was the
// unverified line number A-65 removed, and nothing would check one that came back. The first two forms
// of this rule tried to recognise "a link into this repository" and each round found another spelling
// of it (upper-case host, percent-encoded owner, `www.`), so the matcher was dropped for a rule with no
// equivalences to get wrong: the published URL has no `#…` at all. A line is pointed at only by a link
// the renderer builds after checking that line (rowLink, the heading source). Measured when this rule was
// written: 0 of the 66 stored sources carried a fragment; the pre-A-65 store carried exactly one.
const sourceLineFree = (a) => {
  const pub = safeUrl(a.source);
  if (pub === null) return true; // refused by its own check below
  return !pub.includes("#"); // not `.hash === ""`, which is also "" for a bare trailing `#` (review r4)
};
const sourceHeadingOk = (a) => {
  if (a.sourceFile === undefined && a.sourceHeading === undefined && a.sourceHeadingReader === undefined) return true;
  return typeof a.sourceHeadingReader === "string" && a.sourceHeadingReader.trim() !== ""
    && !TEX_MARKUP.test(a.sourceHeadingReader) && !a.sourceHeadingReader.includes("$")
    && headingLine(a.sourceFile, a.sourceHeading) !== null;
};
// A-102: settleReader is reader text under the claim fields' own rules, and only on UNREACHABLE.
const settleReaderOk = (a) => a.settleReader === undefined
  || (typeof a.settleReader === "string" && claimText(a.settleReader) && a.verdict === "UNREACHABLE");
const claimFieldsOk = (a) => claimText(a.claimReader) && claimText(a.claimResult) && claimText(a.claimNotCovered)
  && (a.claimReader !== undefined || (a.claimResult === undefined && a.claimNotCovered === undefined))
  && (a.claimReader === undefined || Object.prototype.hasOwnProperty.call(LEG_LABEL, a.leg));

/**
 * WHAT THE PAPER PRINTS ABOUT ITS OWN CITATION (A-74, 2026-10-10). Reading the cited source for a bound
 * sometimes shows that the table's reference entry and the paper disagree about the citation itself: on
 * 43a the title, on 54a the page range. Neither is part of the verdict, which is about the bound, so until
 * now both sat in `notes`, which is written for us and never published. `referenceNote` is the
 * reader-facing sentence, printed version first; `referenceNoteEntryText` is the exact text of the entry
 * that the sentence quotes, copied from the mirror bytes.
 *
 * Rules, each refused by name in UNUSABLE_CHECKS when broken:
 * - the two fields come together or not at all, and the sentence must contain the entry text, so the
 *   quote on the page is the quote we check;
 * - only a READ verdict carries one: a paper that was never read cannot be said to print anything;
 * - the entry's file must be THIS constant's own mirror file, because that is where the check reads.
 * And one rule that is NOT a refusal: the sentence is WITHHELD unless the quoted entry text stands on the
 * entry's OWN reference line in the References section (see referenceEntryLine: the bold key, or since
 * 2026-10-14 evening a plain entry line, see plainEntryKey), and exactly one line is that entry. The reading
 * is unchanged when upstream edits the entry, but "the entry gives X" would no longer
 * be true, and refusing would stop every render on an upstream edit (see auditStoreRefusal). The first form
 * searched the whole file, so an old wording surviving in another reference or a table row kept the
 * sentence printed after the entry itself changed (cross-family review r1, 2026-10-10). What this still
 * cannot see: a change elsewhere on that same line that leaves the quoted text intact.
 */
const referenceNoteOk = (a) => {
  if (a.referenceNote === undefined && a.referenceNoteEntryText === undefined) return true;
  return typeof a.referenceNote === "string" && claimText(a.referenceNote)
    && typeof a.referenceNoteEntryText === "string" && a.referenceNoteEntryText.trim() !== ""
    && a.referenceNote.includes(a.referenceNoteEntryText)
    && READ_VERDICTS.has(a.verdict)
    && a.rowFile === `${MIRROR_PREFIX}${a.constant}.md`
    && mirrorFileExact(a.rowFile);
};
/**
 * The one mirror line that is the reference's entry, or null when none or several are. WHERE an entry can
 * be is a stated rule, not a pattern over the whole file: a line in the file's References section, which
 * is the lines after its one `## References` (or `Bibliography`) heading and before the next heading. A
 * file with no such heading, or more than one, finds no line. Inside that section an entry is a line
 * carrying the exact bold key `**[<citedRef>]**`, or a plain entry line whose bullet opens with the key
 * (plainEntryKey: `- [K] …`, `* [K] …`, `- [K]. …`; most of the mirror is written this way). The section rule
 * exists because a bullet in the file's comments can open with the same key ("- [K2026] generalizes …",
 * 3a.md; cross-family review r1 on c5a5dd2, 2026-10-14): that bullet cites the reference and is not its
 * entry. Bold and plain hits are counted together, so a key whose entry is written twice finds none.
 */
/**
 * The key a PLAIN entry line opens with, or null (A-121 part 1, 2026-12-07). The rule: after any
 * indentation, a list marker (`-` or `*`) and one space, then the bracketed key as the bullet's FIRST
 * token, then the end of the line or any character except `(` and `[`. That reads the three plain forms
 * the mirror writes (`- [K] …`, `* [K] …` as in 19a, 22c and 25a, `- [K]. …` as in 22b) by one rule
 * instead of a list of shapes, and it still refuses a markdown link label (`- [K](https://…)`) and a
 * reference-style link (`- [K][1]`). `**[K]**` is a different form, handled by the caller. The section
 * rule in referenceEntry still decides WHERE such a line may count: a bullet of this shape in the
 * comments, or under a later heading such as `## Contribution notes` (21a, 89c), is never an entry.
 */
export function plainEntryKey(line) {
  const m = /^\s*[-*] \[([^\]\s]+)\](?![([])/.exec(line);
  return m ? m[1] : null;
}
export function referenceEntryLine(file, citedRef, root = ROOT) {
  return referenceEntry(file, citedRef, root)?.text ?? null;
}
/** The same rule as referenceEntryLine, returning the entry's text AND its 1-based line number (A-99). */
export function referenceEntry(file, citedRef, root = ROOT) {
  if (typeof citedRef !== "string" || citedRef === "" || !mirrorFileExact(file, root)) return null;
  let lines;
  try { lines = readFileSync(join(root, file), "utf8").split(/\r?\n/); } catch { return null; }
  const heads = lines.flatMap((l, i) => (/^#+\s*(References|Bibliography)\s*$/.test(l) ? [i] : []));
  if (heads.length !== 1) return null;
  const next = lines.findIndex((l, i) => i > heads[0] && /^#/.test(l));
  const end = next < 0 ? lines.length : next;
  const bold = `**[${citedRef}]**`;
  const hits = [];
  for (let i = heads[0] + 1; i < end; i++) {
    if (lines[i].includes(bold) || plainEntryKey(lines[i]) === citedRef) hits.push(i);
  }
  return hits.length === 1 ? { text: lines[hits[0]], line: hits[0] + 1 } : null;
}

/**
 * WHAT A BOUND ROW CITES, AND WHERE A READER CAN GO FROM IT (A-99, 2026-11-07). Until now the only source
 * link on a constant page went to upstream's whole file, and a reader had to find the cited key in its
 * References section by hand. Each bound now lists every key its reference cell cites, links each key
 * to its own entry line in the mirrored file, and repeats the web links that entry gives.
 *
 * What this deliberately does NOT claim: that a link is "the paper" (an entry may link a repository, an
 * index or a preprint, and classifying URLs would be a parser over hosts), or which of several cited keys
 * proves the bound (a cell citing two works lists both, under "cited in this row"). A key with no single
 * entry, an entry with no web link, and a cell with no key each say so in words.
 *
 * Keys: the reference cell is the row's second column, split on unescaped pipes. A key is `[Key]` with a
 * letter first and no space, bracket or colon inside; that one rule reads all three forms the mirror
 * uses (`[K]`, `[[K](#K)]`, `<a href="#K">[K]</a>`) and never a markdown link label such as
 * `[arXiv:2011.13266]`. Links: http(s) only, markdown `[label](url)` first and then bare URLs, a bare URL's
 * trailing `.,;:` dropped, duplicates of one href shown once. A DOI written without a URL is not a link,
 * so its entry reads as giving none; the key's own link still goes to the entry, where the DOI is.
 */
// A bracket followed by `(` and anything but `#` is a markdown LINK LABEL (`[certificate](https://…)`,
// 16a; Codex r1 finding 2), never a key; `[[K](#K)]` keeps its inner `[K]` because its target is an anchor.
const CITATION_PATTERN = /\[([A-Za-z][A-Za-z0-9_.+-]*)\](?!\((?!#))/g;
// One level of balanced parentheses inside a URL (`…/S0012-365X(02)00833-6`, 28a HR2003; Codex r1 finding 4).
const URL_BODY = String.raw`(?:[^\s()<>"'\]]|\([^\s()<>"'\]]*\))+`;
export function citedKeys(row) {
  if (typeof row !== "string") return [];
  // A-121: the reference column by the shared table rule, so a row without a leading pipe (22c) reads
  // its second column, not its third.
  const cell = cellAt(row, 1);
  if (cell === undefined) return [];
  return [...new Set([...cell.matchAll(CITATION_PATTERN)].map((m) => m[1]))];
}
export function entryLinks(text) {
  if (typeof text !== "string") return [];
  const out = [];
  const seen = new Set();
  const add = (label, href) => {
    if (seen.has(href)) return;
    seen.add(href);
    const plainLabel = label.replace(/`/g, "").trim();
    out.push({ label: /[$\\]/.test(plainLabel) || plainLabel === "" ? href : plainLabel, href });
  };
  const rest = text.replace(new RegExp(String.raw`\[([^\]]+)\]\((https?:\/\/${URL_BODY})\)`, "g"), (_, label, href) => { add(label.trim(), href); return " "; });
  for (const m of rest.matchAll(new RegExp(String.raw`https?:\/\/${URL_BODY}`, "g"))) {
    const href = m[0].replace(/[.,;:]+$/, "");
    add(href, href);
  }
  return out;
}
function citedHtml(file, row, root = ROOT) {
  const keys = citedKeys(row);
  if (keys.length === 0) return `<span class="refs">We read no reference key in this row&#39;s reference column.</span>`;
  const parts = keys.map((k) => {
    const e = referenceEntry(file, k, root);
    // "could not match", not "has no entry" (Codex r1 finding 1): the entry rule reads the bold form and
    // the plain bullet forms inside the References section only (21a and 89c put an entry under a later
    // heading), so a null here is a fact about our matching only.
    if (!e) return `[${esc(k)}], which we could not match to exactly one entry in upstream&#39;s reference list`;
    const links = entryLinks(e.text);
    const keyLink = `<a href="${esc(mirrorLineHref(file, e.line))}">[${esc(k)}]</a>`;
    return links.length === 0
      ? `${keyLink}, whose entry in upstream&#39;s reference list gives no web link`
      : `${keyLink}, whose entry in upstream&#39;s reference list links to ${links.map((l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`).join(", ")}`;
  });
  return `<span class="refs">Cited in this row: ${parts.join("; ")}.</span>`;
}
const referenceNoteShown = (a, root = ROOT) => {
  if (typeof a.referenceNote !== "string" || !referenceNoteOk(a)) return false;
  const line = referenceEntryLine(a.rowFile, a.citedRef, root);
  return line !== null && line.includes(a.referenceNoteEntryText);
};

/** What each audit leg actually examined. A reference entry is NOT a bound row. */
const LEG_LABEL = { "value-vs-source": "bound row", "citation-well-formed": "reference entry" };

/**
 * HOW THE ROW WAS CHOSEN, which decides what its count can mean. A row drawn by its position, without
 * looking at it, can accumulate into a coverage figure; a row chosen BECAUSE something already
 * looked wrong cannot — the set is selected on the outcome, so it carries no rate. The store has
 * said this in prose since 2026-09-10 and the PAGE said nothing, so a reader saw one undifferentiated
 * count with two suspicion-drawn rows inside it. Added 2026-09-13 with slice 4.
 *
 * AN ENTRY WITH NO `selection` COUNTS AS SUSPICION, never as systematic: the unlabelled direction
 * has to be the one that understates coverage rather than the one that flatters it.
 */
// The systematic wording was "drawn by position before it was read" until 2026-10-01; the 2026-09-29
// cold walk read it as jargon (A-53.walkCandidates2026_09_29r3), so it now says what "drawn by position"
// means, in the same words the page's count sentence uses. "Before it was read" was dropped: a row
// drawn this way may have been read earlier under suspicion (A-47-0052, 1b's row, first read
// 2026-09-05). "Fixed list" was rejected by review: the list grew from 673 to 691 rows at slice 8.
const SELECTION_PROSE = {
  systematic: "drawn by its position in the list of cited rows, not because it looked wrong",
  suspicion: "chosen because something already looked wrong",
};
const isSystematic = (a) => a.selection === "systematic";
const selectionNote = (a) => SELECTION_PROSE[isSystematic(a) ? "systematic" : "suspicion"];

/** Only http(s) reaches the page: `javascript:` survives attribute escaping and stays executable. */
export function safeUrl(u) {
  try {
    const p = new URL(String(u));
    return p.protocol === "http:" || p.protocol === "https:" ? p.href : null;
  } catch { return null; }
}

/**
 * A row reaches the page only if EVERY field it renders is a well-formed string. Type checks are
 * not defensive habit here: adversarial review 2026-09-10 reproduced `sourceRead: {toString: null}`
 * throwing inside escaping and aborting generation of ALL 115 pages, and the same shape in `verdict`
 * throwing during property lookup. One malformed row must never take the published site down.
 */
export function usableAudit(a) {
  return !!a && typeof a === "object"
    && typeof a.constant === "string"
    && typeof a.citedRef === "string"
    && typeof a.verdict === "string"
    && Object.prototype.hasOwnProperty.call(VERDICT_PROSE, a.verdict)
    && (a.leg === undefined || typeof a.leg === "string")
    && (a.sourceRead === undefined || typeof a.sourceRead === "string")
    && (a.settles === undefined || typeof a.settles === "string")
    && claimFieldsOk(a)
    && settleReaderOk(a)
    && referenceNoteOk(a)
    && sourceHeadingOk(a)
    && sourceLineFree(a)
    && sourceSingleUrl(a)
    && safeUrl(a.source) !== null;
}

/**
 * THE RENDER SIDE REFUSES A DROPPED ENTRY (A-53, option (b), decided 2026-10-01). `usableAudit` keeps
 * one malformed entry from crashing all 115 pages, and that stays: the renderers below still filter.
 * What it also did was make the entry VANISH — slice 5's 10c entry, recorded with a repository path
 * as its source, left the public count while `depth-audit.mjs` went on counting it, with no warning
 * and no non-zero exit anywhere. So both GENERATORS (this file's main, which writes c/ through
 * auditBlock, and render-site.mjs, which writes the index through badgeFor) call
 * `auditStoreRefusal()` first and write nothing when it names an entry. The alarm sits where the loss
 * happens, not in a second counter comparing two counts.
 *
 * SCOPED TO WHAT IS DROPPED, never to what is STALE. A stale entry (its row edited upstream since it
 * was read) passes usableAudit and renders as historical; refusing it would stop every render on
 * every upstream edit, and upstream drift is the event this ledger exists to show.
 *
 * ALSO REFUSED (adversarial review, 2026-10-01): an entry that passes usableAudit but whose `constant`
 * names no page — badgeFor and auditBlock both filter on `a.constant === id`, so it reached no page
 * while the ledger-wide sentence and depth-audit.mjs still counted it; and an ABSENT store, which
 * would drop every entry from every page while depth-audit.mjs refuses the same absence (exit 2).
 * The store is tracked, so its absence is never legitimate here.
 *
 * ACCEPTED EDGE (second review, 2026-10-01): if upstream DELETES a constant that holds audit entries,
 * those entries name no page and the render refuses, mid-`npm run resnap`, after the snapshot and the
 * pins have moved. That is deliberate. Their readings would otherwise vanish from every page in
 * silence; a human decides what a deleted constant's readings become, then renders.
 *
 * Not covered, and where it is caught instead: a THIRD importer of badgeFor or auditBlock that skips
 * this call. And CI does not run either --check (reverify.yml runs only the --selftests), so the
 * refusal fires in `npm run check`, `npm run resnap`, any render, and the pre-commit hook only when
 * index.html is staged. A commit that touches ONLY continuity/depth-audit.json — the 10c shape — is
 * refused by none of those until the next render or `npm run check`. The selftest drives both mains
 * against a bad store, so deleting either call fails it.
 */
const UNUSABLE_CHECKS = [
  ["not an object", (a) => !!a && typeof a === "object"],
  ["constant is not a string", (a) => typeof a.constant === "string"],
  ["citedRef is not a string", (a) => typeof a.citedRef === "string"],
  ["verdict is not a string", (a) => typeof a.verdict === "string"],
  ["verdict is outside SOUND / DEFECTIVE / UNRESOLVED / UNREACHABLE", (a) => Object.prototype.hasOwnProperty.call(VERDICT_PROSE, a.verdict)],
  ["leg is not a string", (a) => a.leg === undefined || typeof a.leg === "string"],
  ["sourceRead is not a string", (a) => a.sourceRead === undefined || typeof a.sourceRead === "string"],
  ["settles is not a string", (a) => a.settles === undefined || typeof a.settles === "string"],
  ["a claim field carries TeX-style markup (^{, _{ or a backslash command), which no page renders", claimMarkupFree],
  ["claimReader / claimResult / claimNotCovered malformed (a non-string, an empty claimReader, or a result or exclusion with no claimReader)", claimFieldsOk],
  ["settleReader malformed (a non-string or blank value, terminal punctuation, TeX-style markup, or a settleReader on an entry whose source was read)", settleReaderOk],
  ["referenceNote / referenceNoteEntryText malformed (a partial pair, a sentence that does not contain the entry text, a note on an entry whose source was not read, or a rowFile that is not this constant's own mirror file)", referenceNoteOk],
  ["sourceFile / sourceHeading / sourceHeadingReader malformed (a partial set, a reader heading with markup, or a heading that is not exactly one line of the mirrored file)", sourceHeadingOk],
  ["source carries a fragment (#…), which nothing verifies; point at a line with sourceFile and sourceHeading instead", sourceLineFree],
  ["source carries whitespace, so it is not one URL; put prose in sourceRead or notes", sourceSingleUrl],
  ["source is not an http(s) URL", (a) => safeUrl(a.source) !== null],
];

/** `pageIds`, when given, is the set of constant ids that get a page; an entry naming none is dropped too. */
export function droppedAudits(store, pageIds = null) {
  const audits = Array.isArray(store?.audits) ? store.audits : [];
  const out = [];
  audits.forEach((a, i) => {
    const at = a && typeof a === "object" && typeof a.id === "string" ? a.id : `audits[${i}]`;
    if (usableAudit(a)) {
      if (pageIds && !pageIds.has(a.constant)) out.push({ at, why: `constant "${a.constant}" names no page` });
      return;
    }
    const failed = UNUSABLE_CHECKS.find(([, ok]) => !ok(a));
    out.push({ at, why: failed ? failed[0] : "fails usableAudit" });
  });
  return out;
}

export const DEFAULT_AUDIT_STORE = join(ROOT, "continuity", "depth-audit.json");

/** null when nothing would be dropped; otherwise one line per entry that would vanish from the pages. */
export function auditStoreRefusal(storePath = DEFAULT_AUDIT_STORE, pageIds = null) {
  if (!existsSync(storePath)) return ["the audit store is absent, so every audited entry would be dropped from every page"];
  let s;
  try { s = JSON.parse(readFileSync(storePath, "utf8")); } catch (e) {
    return [`the audit store did not parse (${e.message}), so every entry in it would be dropped from every page`];
  }
  if (!Array.isArray(s?.audits)) return ["the audit store has no audits array, so every entry in it would be dropped from every page"];
  const dropped = droppedAudits(s, pageIds);
  return dropped.length ? dropped.map((d) => `${d.at}: ${d.why}`) : null;
}

/** Prints the refusal in the repo's RESULT shape; returns true when the caller must stop. */
export function refuseDroppedAudits(label, { storePath = DEFAULT_AUDIT_STORE, pageIds = null } = {}) {
  const refusal = auditStoreRefusal(storePath, pageIds);
  if (!refusal) return false;
  console.error(`RESULT: FAIL — ${label}: ${refusal.length} problem(s) would silently drop audit store entries from the published pages; fix the store, nothing was written (A-53):`);
  for (const line of refusal) console.error(`  ${line}`);
  return true;
}

/**
 * THE SOURCE WAS ACTUALLY READ for these three verdicts. UNREACHABLE is the one that means we never
 * got to it, and counting it as read was a self-contradiction the page printed in one breath:
 * "the cited source could not be read at all" beside "1 bound row(s) here have been read against
 * their cited source". A count of attempts presented as a count of readings overstates the work,
 * which is the defect this whole block exists to avoid.
 */
const READ_VERDICTS = new Set(["SOUND", "DEFECTIVE", "UNRESOLVED"]);

/**
 * WHAT COUNTS AS A READING OF A BOUND ROW, in ONE place. It lived as a local inside auditBlock until
 * 2026-09-14, when the index began showing it too — and two copies of this predicate are two chances
 * for the page and the index to disagree about whether a row was read. A STALE audit (pinned, identity
 * no longer provable) was read on an earlier version of the table, so it is not a reading of the row a
 * reader sees today and is never counted as read.
 */
export const isBoundRead = (a) => a.leg === "value-vs-source" && READ_VERDICTS.has(a.verdict) && !isStale(a);

/**
 * THE INDEX BADGE (2026-09-14). The index said nothing about which rows had been read against their
 * cited source: a citer who found their constant there could not tell a row we had opened the paper
 * for from one we only watch as a listing, without opening each of 115 pages. The page's audit block
 * stays authoritative; the badge says only that a provable reading EXISTS and which way the worst
 * one went, and links there.
 *
 * WORST VERDICT WINS. A constant with one SOUND row and one DEFECTIVE row must never badge as
 * supported: the badge's job is to stop a citer trusting a number, never to reassure them, so a mixed
 * constant takes the verdict that understates — the same direction this file already takes for an
 * unlabelled selection.
 *
 * NEVER A RECORD CLAIM. Each wording is about a ROW being read against ITS OWN cited source; none says
 * or implies the row is the strongest or most recent bound (see DISCLAIMER).
 */
const BADGE = {
  DEFECTIVE: "what we read does not support a claim in a row",
  UNRESOLVED: "checked against material for its source, not settled",
  SOUND: "checked against material for its cited source",
};
const BADGE_SEVERITY = ["DEFECTIVE", "UNRESOLVED", "SOUND"];

/**
 * A DECLARED SETTLEMENT (A-73, 2026-10-07). Worst-verdict-wins made the index keep naming 10a's row 32
 * as "not settled" after a second reading of that row answered the very question the first left open,
 * while the constant's own page showed the answer: two of our pages disagreeing about one row.
 *
 * The later reading DECLARES what it settles (`settles: "<id>"`); nothing here infers an order. The
 * store's dates are day-level prose and its id text and store order prove no chronology (Codex r1 and
 * r3, 2026-10-06), so a rule that picked "the latest reading" would rest on a guess. A declaration is a
 * human's statement on the entry that did the reading, and it is honoured only when it is checkable:
 * both entries are provable readings of the SAME row (same constant, same cited key, same row-text
 * hash; `reads` is already filtered to identity-verified rows by isBoundRead), the declaring reading is
 * SOUND, and the one it settles is UNRESOLVED. A DEFECTIVE reading is never set aside by a declaration:
 * a defect is overturned by fixing the row or the store, not by a later entry saying so. Any link that
 * fails a condition, names no entry, or names an id held by more than one entry ANYWHERE IN THE STORE
 * settles nothing, and the badge keeps the worst verdict exactly as before. Uniqueness is counted over
 * the whole store, not over the readings left after filtering (Codex r1, 2026-10-07): a duplicate that
 * is stale or belongs to another constant would otherwise vanish from the count and make an ambiguous
 * id look unique. Only the INDEX badge reads this; the constant's page still lists both readings.
 * `store` is optional for direct calls; without it, uniqueness is counted over `reads`.
 */
export function settledIds(reads, store = null) {
  const counts = new Map();
  for (const a of Array.isArray(store?.audits) ? store.audits : reads) {
    if (a && typeof a === "object") counts.set(a.id, (counts.get(a.id) || 0) + 1);
  }
  const byId = new Map(reads.map((a) => [a.id, a]));
  const out = new Set();
  for (const r of reads) {
    if (r.verdict !== "SOUND" || typeof r.settles !== "string" || r.settles === r.id) continue;
    if (counts.get(r.settles) !== 1) continue;
    const s = byId.get(r.settles);
    if (!s || s.verdict !== "UNRESOLVED") continue;
    if (s.constant !== r.constant || s.citedRef !== r.citedRef || s.rowTextSha256 !== r.rowTextSha256) continue;
    out.add(s.id);
  }
  return out;
}

export function badgeFor(id, store, shown = []) {
  const usable = (Array.isArray(store?.audits) ? store.audits : [])
    .filter(usableAudit)
    .filter((a) => a.constant === id);
  const bound = usable.filter(isBoundRead);
  const settled = settledIds(bound, store);
  const reads = bound.filter((a) => !settled.has(a.id));
  const worst = BADGE_SEVERITY.find((v) => reads.some((a) => a.verdict === v));
  if (worst) return { verdict: worst, text: `${BADGE[worst]}: ${namedRows(reads.filter((a) => a.verdict === worst), shown)}` };
  return triedFor(usable, shown);
}

/**
 * THE READ BADGE NAMES ITS ROW (A-62, 2026-10-01 round 2), as the tried line has since 2026-09-29. The
 * badge sat beside the last-listed row while the reading was of another: 15a read "read against its
 * cited source" beside 2.371177 [DEKMRSZAWB2026], and the row read was 2.371866 [DWZ2022]. It names the
 * rows that carry the badge's own (worst) verdict, one per row, and says "another row" or "the row
 * shown" by whole-row equality with the pins, never by assumption.
 */
function namedRows(reads, shown) {
  const byRow = new Map();
  for (const a of reads) if (!byRow.has(rowKey(a))) byRow.set(rowKey(a), a);
  const rows = [...byRow.values()];
  return rows.length === 1
    ? `${isShownRow(rows[0], shown) ? "the row shown" : "another row"}, ${plainRowName(rows[0])}`
    : `${rows.length} rows, ${rows.map((a) => `${plainRowName(a)}${isShownRow(a, shown) ? " (shown)" : ""}`).join("; ")}`;
}

/**
 * The attempted bound rows of one constant, ONE per row (a retry of the same row is one row), in the
 * order they were stored. Only rows whose identity is still provable, so every one can be named by its
 * value.
 */
//
// A row that was also READ is not an attempted row (review R2, 2026-09-29): the page would name it
// "not counted as read" beside a count that includes it. A retried row carries EVERY reference key it
// was tried through, in store order (reviews R4 and B2): picking "the latest attempt's key" needs a
// chronology the store's day-only dates cannot give, so the line claims less instead of guessing.
function attemptedRows(usable) {
  const read = new Set(usable.filter(isBoundRead).map(rowKey));
  const byRow = new Map();
  for (const a of usable) {
    if (a.leg !== "value-vs-source" || a.verdict !== "UNREACHABLE" || isStale(a) || read.has(rowKey(a))) continue;
    const prev = byRow.get(rowKey(a));
    if (!prev) byRow.set(rowKey(a), { ...a, triedRefs: [a.citedRef], attempts: [a] });
    else {
      if (!prev.triedRefs.includes(a.citedRef)) prev.triedRefs.push(a.citedRef);
      prev.attempts.push(a);
    }
  }
  return [...byRow.values()];
}

const refsOf = (a) => (Array.isArray(a.triedRefs) ? a.triedRefs : [a.citedRef]);

/** Is this audited row one of the last-listed rows the reader sees? Whole-row equality, never a substring. */
const isShownRow = (a, shown) => typeof a.rowText === "string" && shown.some((s) => typeof s === "string" && s.trim() === a.rowText.trim());

/** A row named in plain text for the index: its first cell without the math delimiters, then its key. */
function plainRowName(a) {
  const v = verifiedValue(a).replace(/^\$([\s\S]*)\$$/, "$1").trim();
  const keys = refsOf(a).map((r) => `[${r}]`).join(", ");
  if (!v) return keys;
  // A value is paired with a key ONLY when the row credits that value to it (review R2, 2026-10-01
  // round 2): 26a's row credits infinity to "Trivial" and cites DMP2019 in its comment, and the badge
  // read "the row shown, \infty [DMP2019]", a pairing the row never makes.
  // RULE (review round 2 changed the SHAPE here rather than patch the matcher a second time): the value
  // is paired ONLY with keys the credit cell names as whole citation keys; a retry key the credit cell
  // does not name is listed as "also tried through", never beside the value; keys found as whole keys
  // only in the comment are said to be cited there, and nothing more (35a's comment cites B2015 FOR its
  // bound, so "not for its bound" was false); anything citeLocation cannot place gets the keys alone,
  // a claim of nothing.
  const refs = refsOf(a);
  const fmt = (rs) => rs.map((r) => `[${r}]`).join(", ");
  const credited = refs.filter((r) => citeLocation(a, r) === "credit");
  if (credited.length) {
    const rest = refs.filter((r) => !credited.includes(r));
    return `${v} ${fmt(credited)}${rest.length ? ` (also tried through ${fmt(rest)})` : ""}`;
  }
  if (refs.every((r) => citeLocation(a, r) === "comment")) return `${keys}, cited in the comment of that row`;
  return keys;
}

/**
 * WHERE A ROW CITES A KEY: "credit" (its second cell), "comment" (any later cell), or null. A key counts
 * only as a WHOLE citation key — `[KEY]` or the linked form `[[KEY](#KEY)]` — never as a substring, so
 * `H2016` is not found inside `[H2016b]`. Cells split on UNESCAPED pipes only, so `$\|x\|$` stays one
 * cell. Read from the stored, hash-checked rowText; a row whose identity cannot be proved is null.
 */
function citeLocation(a, ref) {
  if (!identityVerified(a)) return null;
  const cells = a.rowText.trim().split(/(?<!\\)\|/);
  const key = new RegExp(`\\[\\[?${ref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\]`);
  if (key.test(cells[2] ?? "")) return "credit";
  if (key.test(cells.slice(3).join("|"))) return "comment";
  return null;
}

/**
 * THE ATTEMPTED BADGE (2026-09-29, A-53's second instance). Until today a constant whose cited source
 * we went to and were turned away from carried NO line on the index, exactly like a constant we never
 * looked at, so the work was invisible and a citer could not tell the two apart. This is a THIRD kind
 * of line, never a fourth way of saying "read": it has its own class (`tried`, not `read`), and its
 * wording says the number was NOT checked.
 *
 * It takes the read badge's exclusions: only a bound row (a citation-check leg is not one), only an
 * attempt we can still prove is of the row a reader sees (not stale), and ANY reading on the constant
 * wins, because badgeFor returns before reaching here.
 *
 * DATED, because an unreachable host is a moment and not a fact: 1b's cited link was down on
 * 2026-09-05 and serving again by 2026-09-26. The date is the latest attempt's, read from its
 * `fetchedAt`; an attempt with no parseable date gives the line without one rather than a guessed date.
 */
//
// IT NAMES THE ROW (2026-09-29, round 3). The first wording said only "we could not open its cited
// source" and sat above the two last-listed rows, so a cold walker read it as doubt about the number
// shown — while all seven attempted rows were older rows further up their tables. The line now carries
// the tried row's value and reference key, and says whether that row is one of those shown, decided by
// whole-row equality with the pins, never assumed. No year is printed: a key's digits are a label, and
// 65a's `Xyl2011` row credits Graham 1981.
function triedFor(usable, shown = []) {
  const rows = attemptedRows(usable);
  if (rows.length === 0) return null;
  const dates = rows.flatMap((r) => r.attempts).map((a) => attemptDate(a.fetchedAt)).filter(Boolean).sort();
  const date = dates.length ? dates[dates.length - 1] : null;
  const which = rows.length === 1
    ? `the source for ${isShownRow(rows[0], shown) ? "the row shown" : "another row"}, ${plainRowName(rows[0])}`
    : `the sources for ${rows.length} rows: ${rows.map((a) => `${plainRowName(a)}${isShownRow(a, shown) ? " (shown)" : ""}`).join("; ")}`;
  return {
    verdict: "UNREACHABLE",
    kind: "tried",
    date,
    text: `we could not open ${which}${date ? ` (tried ${date})` : ""}`,
  };
}

/**
 * The attempt's day, as a human label in MOUNTAIN TIME when the record states one ("2026-09-25 UTC
 * (2026-09-24 evening MT)" gives 2026-09-24), else the first ISO date the field carries. Free text is
 * never trusted further than that: no date found means none is printed.
 */
export function attemptDate(fetchedAt) {
  if (typeof fetchedAt !== "string") return null;
  const mt = fetchedAt.match(/\((\d{4}-\d{2}-\d{2})[^)]*\bMT\)/);
  if (mt) return mt[1];
  const first = fetchedAt.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  return first ? first[1] : null;
}

/**
 * A row IDENTITY, so a recheck of the same row does not read as a second row audited. The store
 * pins each audit to a file and line with a hash of the row text; falling back to the citation
 * would merge genuinely different rows, so an unpinned audit keeps its own id and counts once.
 */
function rowKey(a) {
  if (typeof a.rowTextSha256 === "string" && a.rowTextSha256) return `${a.constant}|${a.rowTextSha256}`;
  if (typeof a.rowFile === "string" && Number.isInteger(a.rowLine)) return `${a.rowFile}:${a.rowLine}`;
  return `id|${a.id}`;
}

function rowLink(a) {
  if (typeof a.rowFile !== "string" || !Number.isInteger(a.rowLine)) return "";
  // `?plain=1` IS WHAT MAKES THE ANCHOR WORK (2026-10-02 cold walk, finding 2): GitHub opens a .md file
  // rendered, where `#L<N>` does nothing, so "line 18" on c/22a landed at the top of the file. The code
  // view honours the anchor and highlights the line. Both callers reach here only for a row that still
  // stands at its recorded line (`!stale` at the verdict list, `isStale` inside attemptedRows), which
  // matters more now that the link points at one highlighted line.
  return ` <a href="${esc(mirrorLineHref(a.rowFile, a.rowLine))}">line ${esc(String(a.rowLine))}</a>`;
}

/**
 * The audit block for ONE constant. Empty string when nothing usable here has been audited.
 *
 * THE COUNTS SEPARATE POPULATIONS, because the denominator does. The corpus figure counts CITED BOUND ROWS, so
 * only `value-vs-source` audits may be measured against it; a reference-entry check is real work and
 * a different population. It also counts DISTINCT rows actually READ — not audit entries, and not
 * attempts. Every one of those three distinctions was a way to overstate the work, and every one of
 * them landed in the sentence describing our own method, which is where this lane's defects live.
 */
export function auditBlock(id, store, shown = []) {
  const all = (Array.isArray(store?.audits) ? store.audits : []).filter(usableAudit);
  const mine = all.filter((a) => a.constant === id);
  if (mine.length === 0) return "";

  // A ROW READ MORE THAN ONCE (A-47 slice 14, P1 review 2026-10-06): c/10a line 32 carries two readings
  // of one row, and without a label they looked like checks of two different rows. The label says only
  // what the page itself shows, that another reading of the row sits ABOVE it, and NEVER which reading
  // came first: nothing here can prove reading chronology. Codex r1 refuted an id sort and r3 refuted
  // store order (backfilled entries are appended after newer ones; a retry rewrites its entry in place),
  // so the second appearance of that defect changed the claim instead of patching the order again.
  // Only a READING counts on either side, so a failed attempt neither earns the label nor triggers it (r1).
  const readBefore = new Set();
  const items = mine.map((a) => {
    const repeatKey = isBoundRead(a) ? rowKey(a) : null;
    const again = repeatKey !== null && readBefore.has(repeatKey)
      ? `<span class="again">Another reading of this same row is listed above.</span> `
      : "";
    if (repeatKey !== null) readBefore.add(repeatKey);
    const v = VERDICT_PROSE[a.verdict];
    const leg = LEG_LABEL[a.leg];
    // THE VALUE IS THE THING CHECKED (orchestrator P3 ack, 2026-09-13): the page named the line and
    // the citation but not the number, so three of 1b's four audited values appeared nowhere in the
    // served HTML. It is the row's own first cell, read from the stored rowText — never retyped, never
    // recomputed — only for a bound row, and only when verifiedValue can prove it is the audited row
    // and that row still stands in the mirror.
    const value = leg === "bound row" ? verifiedValue(a) : "";
    // Named valueHtml, not `shown`: that name is the PARAMETER holding the pinned rows, and shadowing it
    // here would hand isShownRow a string (orchestrator review, 2026-10-01 round 2).
    const valueHtml = value ? ` <code style="display:inline;padding:.1rem .3rem">${esc(value)}</code>` : "";
    // A pinned audit whose identity can no longer be proved keeps its reading but loses the live line
    // link and the support claim — a reader must never be pointed at a row nobody read.
    const stale = isStale(a);
    // WHICH ROW, RELATIVE TO THE ROWS SHOWN (2026-10-01 cold walk, finding 1): c/22a showed 10.02 and its
    // verdict was about 12.63, and a reader checking 10.02 took the verdict as being about it. Said only
    // where whole-row equality can decide it: a bound row whose identity is still provable. A stale row
    // gets neither phrase (we cannot say what it is today), nor does a reference entry (not a row).
    // "another row", never "an earlier/older row": nothing here proves where that row is listed.
    const relation = leg === "bound row" && value
      ? `<span class="rel">${isShownRow(a, shown) ? "The row shown above:" : "Another row, not one shown above:"}</span> `
      : "";
    // "citing" pairs the value with the key; where the row credits its bound to someone else and names
    // the key only in its comment (26a, 35a), say so instead (review R2, 2026-10-01 round 2).
    const where = value ? citeLocation(a, a.citedRef) : "credit";
    const cites = where === "credit" ? "citing" : where === "comment" ? "whose comment cites" : "audited against";
    const what = leg ? `${esc(leg)}${valueHtml}${leg === "bound row" && !stale ? rowLink(a) : ""} ${cites} ` : "";
    const note = a.sourceRead ? ` (${esc(a.sourceRead)})` : "";
    // A heading source (A-65) links its line, found now, and names the heading in plain words.
    const srcLine = a.sourceHeading !== undefined ? headingLine(a.sourceFile, a.sourceHeading) : null;
    const srcHref = srcLine ? mirrorLineHref(a.sourceFile, srcLine) : safeUrl(a.source);
    const atHeading = srcLine ? `, at the heading &ldquo;${esc(a.sourceHeadingReader)}&rdquo;` : "";
    const verdictText = stale
      ? (READ_VERDICTS.has(a.verdict) ? "this row was checked against material for its cited source on an earlier version of the table, and the row at that line has since changed or cannot be matched, so this verdict says nothing about the row there now" : "a check of this row was attempted on an earlier version of the table and the cited source could not be read; the row at that line has since changed or cannot be matched, so nothing is said about the row there now")
      : a.verdict === "UNREACHABLE" ? unreachableText(a, v)
        // Which claim was checked (A-63): named where it was named before the reading, said to be
        // unnamed where it was not. UNREACHABLE never reaches this branch (it read nothing).
        : READ_VERDICTS.has(a.verdict) && a.claimReader
          ? `the claim we checked: ${a.claimReader}. ${a.claimResult || CLAIM_RESULT[a.verdict]}` +
            (a.claimNotCovered ? `. This verdict does not cover ${a.claimNotCovered}` : "")
          : !READ_VERDICTS.has(a.verdict) ? v.text
          // A reference-entry check is not a row (87a, found reading every rendered verdict line).
            : leg === "reference entry" ? `${v.text.replace(/ in this row$/, " in this entry")}. ${UNNAMED_CLAIM("entry")}`
              : `${v.text}. ${UNNAMED_CLAIM("row")}`;
    // A-74: what the paper prints about its own citation, beside what the table's entry gives. It says
    // "not the bound" because the verdict before it is about the bound and this sentence never moves it.
    const refNote = referenceNoteShown(a)
      ? `<span class="refnote">About the reference itself, not the bound: ${esc(a.referenceNote)}.</span> `
      : "";
    return `<li>${relation}${again}${what}<code style="display:inline;padding:.1rem .3rem">[${esc(a.citedRef)}]</code> &mdash; ` +
      `${esc(verdictText)}. <a href="${esc(srcHref)}">${esc(v.link)}</a>${atHeading}${note}. ` +
      `${refNote}<span class="sel">Selected: ${esc(selectionNote(a))}.</span></li>`;
  }).join("");

  const countRows = (rows) => new Set(rows.map(rowKey)).size;
  /**
   * PARTITION BY ROW, THEN BY SELECTION — never the other way round (adversarial review, 2026-09-13).
   * Counting each selection's rows independently let ONE row audited twice, once by position and once
   * on suspicion, enter both groups: the page printed "1 bound row(s) here" split into "1 drawn by
   * position, 1 chosen because…", which both inflates the work and contradicts itself. A distinct row
   * counts as systematic if ANY of its readings was drawn by position — that is a true statement about
   * how the ladder reached it — and the two groups therefore always sum to the deduplicated count.
   */
  const splitRows = (rows) => {
    const byRow = new Map();
    for (const a of rows.filter(isBoundRead)) {
      byRow.set(rowKey(a), (byRow.get(rowKey(a)) || false) || isSystematic(a));
    }
    const systematic = [...byRow.values()].filter(Boolean).length;
    return { total: byRow.size, systematic, suspicion: byRow.size - systematic };
  };
  const here = splitRows(mine);
  const boundHere = here.total;
  const sysHere = here.systematic;
  const susHere = here.suspicion;
  /**
   * THE LEDGER-WIDE SENTENCE DESCRIBES THE DRAW, so it counts every drawn row whether or not its
   * source could be read (adversarial review, 2026-09-21). It had counted read rows only and called
   * them "drawn by position", which dropped every unreachable draw from the sampling history. By row:
   * drawn = any reading drawn by position; read = any reading that read the source. A row the ladder
   * reached stays a draw even if a suspicion read later settled it. (splitRows, the page-local count,
   * differs on purpose: it classifies only rows that were READ, so a row whose systematic attempt
   * could not reach the source and which a suspicion read later settled counts as suspicion there and
   * as a drawn-and-read row here.)
   *
   * BUT ONLY DRAWS THAT STILL MATCH THE CURRENT TABLE ARE COUNTED (A-47, Codex r1 on cfca170,
   * 2026-12-07): `!isStale` drops every draw whose identity cannot be proved against today's mirror:
   * identityVerified needs the stored row text, its hash, and inMirror (the row still standing at its
   * recorded line, recomputed on every render by loadAudits). On 2026-12-07 that left
   * 92 of 102 distinct draws, and the sentence said "92 row(s) have been drawn by position", which
   * read as the whole sampling history. It now says the count is of draws that still match, which is
   * what the filter measures; the historical draws stay in the store and are not counted here.
   */
  const readKeys = new Set(all.filter(isBoundRead).map(rowKey));
  const drawnKeys = new Set(all.filter((a) => a.leg === "value-vs-source" && !isStale(a) && isSystematic(a)).map(rowKey));
  const drawnAll = drawnKeys.size;
  const drawnRead = [...drawnKeys].filter((k) => readKeys.has(k)).length;
  const drawnUnread = drawnAll - drawnRead;
  const susAll = [...readKeys].filter((k) => !drawnKeys.has(k)).length;
  const unreachedHere = new Set(mine.filter((a) => a.leg === "value-vs-source" && !READ_VERDICTS.has(a.verdict) && !isStale(a)).map(rowKey)).size;
  const otherHere = new Set(mine.filter((a) => a.leg !== "value-vs-source").map(rowKey)).size;

  const cited = store?.corpus?.citedRows;
  const citedOk = Number.isSafeInteger(cited) && cited >= 0;
  const when = typeof store?.corpus?.measuredAt === "string" ? store.corpus.measuredAt : null;

  const parts = [];
  if (boundHere > 0) {
    const split = `${boundHere} bound row(s) here have been checked against material for their cited source (${sysHere} drawn by position, ${susHere} chosen because something already looked wrong).`;
    parts.push(citedOk
      ? `${split} Across this whole ledger ${drawnAll} row(s) drawn by position still match the current table, against ${esc(String(cited))} rows that ${when ? `named a source when the corpus was counted on ${esc(when)}` : "named a source when the corpus was last counted"}: ${drawnRead} were checked against material for their cited sources and for ${drawnUnread} the cited source could not be read at all. ${susAll} more that still match were chosen for suspicion and checked; they are counted apart, because a set selected for suspicion carries no rate.`
      : `${split} Across this whole ledger ${drawnAll} row(s) drawn by position still match the current table (${drawnRead} were checked against material for their cited sources and for ${drawnUnread} the cited source could not be read at all) and ${susAll} more that still match were chosen for suspicion and checked. The size of the corpus they came from is not recorded, so this is a count and not a proportion.`);
  }
  // NAMED, NOT COUNTED (2026-09-29, round 3): "1 further bound row(s) here were attempted" did not say
  // which row, and with nothing read there was nothing for "further" to be further than.
  const tried = attemptedRows(mine);
  if (tried.length > 0) {
    const named = tried.map((a) => {
      const value = verifiedValue(a);
      const shownNote = isShownRow(a, shown) ? ", one of the last-listed rows shown above" : "";
      return `the bound row${value ? ` <code style="display:inline;padding:.1rem .3rem">${esc(value)}</code>` : ""} citing ${refsOf(a).map((r) => `[${esc(r)}]`).join(", ")}${rowLink(a)}${shownNote}`;
    }).join("; ");
    parts.push(`${boundHere > 0 ? "Also attempted" : "Attempted"}, and the source could NOT be read: ${named}. ${tried.length === 1 ? "That row is" : "Those rows are"} not counted as read.`);
  }
  if (boundHere === 0 && tried.length > 0 && otherHere === 0 && countRows(mine.filter(isStale)) === 0) {
    parts.push("No bound row of this constant has been read against its source, including the last-listed rows shown above.");
  }
  if (otherHere > 0) {
    const n = `${otherHere} reference entr${otherHere === 1 ? "y" : "ies"}`;
    const verb = otherHere === 1 ? "was" : "were";
    parts.push(boundHere > 0
      ? `${n} here ${verb} also checked; those are not bound rows and are not counted against that figure.`
      : countRows(mine.filter(isStale)) > 0 ? `${n} here ${verb} checked. That is a citation check, not a bound row, and no bound row of this constant has been verified against the current table.` : `${n} here ${verb} checked. That is a citation check, not a bound row, so no bound row of this constant has been read against its source yet.`);
  }
  const staleHere = countRows(mine.filter(isStale));
  if (staleHere > 0) {
    parts.push(`${staleHere} audited bound row(s) here no longer match the current table at the line they were checked against; those verdicts describe an earlier version and are not counted.`);
  }
  parts.push("A row not listed here has NOT been checked.");

  // THE HEADING SAYS WHAT HAPPENED (2026-09-29, round 3). It read "Read against its cited source" above
  // a bullet saying the source could not be read at all. When no audit of this constant reached its
  // source, it says it was tried and not opened, with the latest attempt's date.
  // THREE cases, not two (review R3): a block holding both readings and failed attempts is headed as
  // both, so neither a citation-only reading nor an attempt is presented as the other.
  const anyRead = mine.some((a) => READ_VERDICTS.has(a.verdict));
  const anyTried = mine.some((a) => a.verdict === "UNREACHABLE");
  const triedDates = mine.filter((a) => a.verdict === "UNREACHABLE").map((a) => attemptDate(a.fetchedAt)).filter(Boolean).sort();
  const heading = !anyTried
    ? "Checked against material for its cited source"
    : anyRead
      ? "Checked or tried against material for its cited source"
      : `Tried, could not open its cited source${triedDates.length ? ` (${triedDates[triedDates.length - 1]})` : ""}`;
  return `<dt>${esc(heading)}</dt><dd><ul class="audit">${items}</ul><span class="when">${parts.join(" ")}</span></dd>`;
}

/** The one sentence every page owes, because a pinned row is a listing position and not a record. */
export const DISCLAIMER =
  "These are the LAST-LISTED rows of this constant's bounds table upstream — a listing position, not a statement that either bound is the strongest or most recent known. Upstream keeps superseded and inferior rows because the tables are histories. Read the source file before citing.";

// `hist` is upstream's history for this file at the mirrored sha (render-site historyUrl, F-2
// rotation 9). whenHtml links only labels that record an observed change and passes esc() through,
// so every other label renders exactly as before.
function side(label, row, changed, kind, hist = null, file = null, root = ROOT) {
  if (!row) return `<dt>${esc(label)} bound</dt><dd class="none">not pinned</dd>`;
  const refs = file ? citedHtml(file, row, root) : "";
  const when = changed ? `<span class="when">${whenHtml(changed, kind, hist, esc)}</span>` : `<span class="when">date unknown</span>`;
  // The EXACT pinned row stays one tap away whenever the display differs from it (Codex review r5,
  // 2026-10-12): docs/evangelism-bar.md promises "the exact pinned string so you can check it
  // yourself", and this page is where a reader goes to check. Absent when the two are equal.
  const shown = displayCell(row);
  const exact = shown === row ? "" : `<details class="pin"><summary>exact pinned row</summary><code>${esc(row)}</code></details>`;
  return `<dt>${esc(label)} bound, last-listed row</dt><dd><code>${esc(shown)}</code>${exact}${refs}${when}</dd>`;
}

/**
 * A-106 (2026-11-16): A FEED PER CONSTANT, so a reader is TOLD that a row moved instead of having to
 * come back and look. docs/evangelism-bar.md's friend sentence is "a thing that ... tells you when a
 * number you cited moved"; on that file's own loop (weeks to months between visits) the page told
 * nobody, and the October movements were announced to no one.
 *
 * WHAT AN ENTRY SAYS: the SIDE and the DATE, and nothing about the row. An entry is one event from
 * lookup.mjs pinEvents(): the bound cell of one side's pinned last-listed row differs from that pin's
 * previous version on this ledger's main line. The entry says that, says it does not say what changed
 * or whether the bound moved, and sends the reader to the page. It carries NO ROW AND NO VALUE.
 * Codex r1 on 214aba7 (class verdict YES) is why: the first design quoted the row pinned that day,
 * and (a) upstream's own comment inside a row can say "First improvement on [GHR2007]'s $4/3$"
 * (3a), so an entry carried an improvement claim in upstream's words, and (b) a feed with several
 * entries for one side lists former and current values together (47a: 3.879 and 4), which is the
 * from-to pair this file's header refuses (Brun's constant, 2026-09-01) delivered as a list. Dropping
 * only the "before" row did not reach either. An entry with no value cannot make either claim.
 *
 * Each entry links this ledger's own commit for the re-pin. Nothing else on the site links our commit
 * pages, so a view of one in GitHub's popular-paths read (`gh api repos/u00dxk2/bounds-ledger/traffic/
 * popular/paths`) is a possible sign that a feed was read. It is not proof: anyone can browse commits.
 *
 * The page still loads nothing at runtime: a link to a feed is not an asset the page fetches.
 */
export const FEED_SIDE = { U: "upper", L: "lower" };

// XML text, escaped TOTALLY, a carriage return included (&#13;), since an XML parser rewrites a raw CR
// to a newline. Characters XML 1.0 cannot carry are REFUSED, never dropped or replaced: the C0 controls
// other than tab, LF and CR, the noncharacters U+FFFE and U+FFFF, and a lone surrogate, which UTF-8
// encoding would silently replace with U+FFFD (Codex r1 on 214aba7). The two noncharacters are tested
// by code point because an editor can write the escape as the literal character.
export function xmlText(s) {
  const str = String(s == null ? "" : s);
  const bad = /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(str) || !str.isWellFormed() ||
    [...str].some((ch) => ch.codePointAt(0) === 0xfffe || ch.codePointAt(0) === 0xffff);
  if (bad) throw new Error("render-constant-pages: feed text carries a character XML 1.0 cannot hold; refusing rather than altering it");
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;").replace(/\r/g, "&#13;");
}

const feedUrl = (id) => `${SITE}c/${id}.xml`;
export const ALL_FEED = "changes.xml";
const commitUrl = (sha) => `${REPO}/commit/${sha}`;

// ONE wording for both event kinds: "value" and "expression" each mean the pinned bound cell differs
// from its previous version, and the finer split ("same numbers") overstated what changeKind compares
// (Codex r1: it compares numeral tokens as a multiset, so a sign or an order can differ).
export const ENTRY_REFUSAL = "This feed does not say what the bound cell holds now, what changed in it, or whether the bound moved.";
// NO TITLE IN A FEED (Codex r2 on 664202c, class verdict YES a second time): plainTitle() passes any
// title without markup unchanged, so a title such as "A bound improved from 4 to 3 (new record)" would
// have reached the feed. Every string in a feed is now fixed text written here, the constant's id, a
// date, or a URL this file builds; the selftest compares each entry with that template exactly. The
// page the entry links carries the name.
function feedEntryText(r, e) {
  const side = FEED_SIDE[String(e.pin).split(":")[2]] || "a";
  return [
    `This ledger's pinned copy of the ${side}-bound row of constant ${r.id}, as this ledger's extractor reads it from teorth/optimizationproblems, changed in its bound cell in a commit dated ${e.date}.`,
    // A-108 round 0 (2026-11-27): "Upstream keeps" asserted a habit the code cannot show; "can keep" is
    // what Brun's 47a row shows. The date caveat now also names the two things a version-to-version walk
    // cannot see: several upstream edits between two of our versions arrive as ONE entry, and an edit
    // made and undone between them leaves none.
    `${ENTRY_REFUSAL} Upstream's tables can keep superseded and weaker rows. A pin selects a row by its listing position, and that position alone says nothing about the bound's strength.`,
    `Read this constant's page and its source file before citing: ${SITE}c/${r.id}.html`,
    `The date is the one on this ledger's commit; upstream's own change can be earlier, several upstream edits can fall between two of this ledger's versions and arrive as one entry, and an edit made and undone between them leaves no entry. That commit: ${commitUrl(e.sha)}`,
  ].join("\n\n");
}

function feedEntryTitle(r, e) {
  const side = FEED_SIDE[String(e.pin).split(":")[2]] || "a";
  return `${r.id} ${side} bound: pinned bound cell changed ${e.date}`;
}

function feedEntry(r, e) {
  return `<entry>
<id>${xmlText(`${feedUrl(r.id)}#${e.pin}@${e.sha}`)}</id>
<title>${xmlText(feedEntryTitle(r, e))}</title>
<updated>${xmlText(`${e.date}T00:00:00Z`)}</updated>
<link rel="alternate" type="text/html" href="${xmlText(`${SITE}c/${r.id}.html`)}"/>
<link rel="related" href="${xmlText(commitUrl(e.sha))}"/>
<content type="text">${xmlText(feedEntryText(r, e))}</content>
</entry>`;
}

// Newest first BY POSITION ON THE MAIN LINE (`seq`), not by date (Codex r1: two commits on one day
// came out oldest first); a tie (two sides in one commit) is ordered by pin id, so the file is stable.
const newestFirst = (a, b) => (a.seq === b.seq ? a.pin.localeCompare(b.pin) : b.seq - a.seq);
export function eventsFor(id, events) {
  const out = [];
  for (const s of ["U", "L"]) for (const e of (events && events.get(`pin:${id}:${s}`)) || []) out.push(e);
  return out.sort(newestFirst);
}

function feedDoc({ id, title, self, alt, updated, entries }) {
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<id>${xmlText(self)}</id>
<title>${xmlText(title)}</title>
<subtitle>${xmlText(FEED_SUBTITLE)}</subtitle>
<updated>${xmlText(`${updated}T00:00:00Z`)}</updated>
<author><name>Bounds Ledger</name></author>
<link rel="self" type="application/atom+xml" href="${xmlText(self)}"/>
<link rel="alternate" type="text/html" href="${xmlText(alt)}"/>
${entries.join("\n")}${entries.length ? "\n" : ""}</feed>
`;
}

// `updated` for a feed with no entry: the later of the page's own two side dates (each a "tracked
// since" or text-edit date), so the file is deterministic and its date is one the page also shows.
// A-108: the feed functions refuse an id that breaks the constant-id rule themselves, so a caller that
// skips main()'s whole-render check (a test, a future script) still cannot write upstream text into a
// feed's URLs, ids or fixed sentences.
function refuseBadFeedId(id) {
  if (!isConstantId(id)) throw new Error(constantIdRefusal("render-constant-pages feed", { index: 0, id }));
}

export function feedXml(r, events) {
  refuseBadFeedId(r.id);
  const list = eventsFor(r.id, events);
  // Codex r4 (I1 follow-up): a zero-entry feed is dated by the page's own side dates, which come from the
  // page's date read, not from the checked history walk, so EVERY side date is held to the real-day rule
  // before one is picked (the 2026-12-01 read of 063afbc..0fe74d5, findings 3 and 4: checking only the
  // sort's winner let a malformed date that lost the sort through unrefused, and checking it when the
  // feed HAS entries refused a feed that never uses it). A feed with entries is dated by its newest entry.
  let updated;
  if (list.length) updated = list[0].date;
  else {
    const sides = [r.upperChanged, r.lowerChanged].filter(Boolean);
    const badSide = sides.find((d) => !realDay(d));
    if (badSide !== undefined) throw new Error(`render-constant-pages feed: refusing — constant ${r.id}'s page date ${JSON.stringify(badSide)} is not a real YYYY-MM-DD day with a four-digit year`);
    updated = sides.sort().pop() || "2026-07-24";
  }
  return feedDoc({
    self: feedUrl(r.id),
    title: `Bounds Ledger: constant ${r.id}, ${FEED_TITLE_TAIL_ONE}`,
    alt: `${SITE}c/${r.id}.html`,
    updated,
    entries: list.map((e) => feedEntry(r, e)),
  });
}

export function allFeedXml(rows, events) {
  for (const r of rows) refuseBadFeedId(r.id);
  const all = rows.flatMap((r) => eventsFor(r.id, events).map((e) => ({ r, e })));
  all.sort((a, b) => (a.e.seq === b.e.seq ? (a.r.id === b.r.id ? a.e.pin.localeCompare(b.e.pin) : a.r.id.localeCompare(b.r.id, "en", { numeric: true })) : b.e.seq - a.e.seq));
  return feedDoc({
    self: `${SITE}${ALL_FEED}`,
    title: ALL_FEED_TITLE,
    alt: SITE,
    updated: all.length ? all[0].e.date : "2026-07-24",
    entries: all.map(({ r, e }) => feedEntry(r, e)),
  });
}

// main()'s whole feed step, in one place a test can call without building the real rows (the 2026-12-01
// read of 063afbc..0fe74d5, finding 3): the history walk AND the feed composition run inside one try, so
// any refusal from either, including a feed's own page-date refusal, comes back as the fixed RESULT line,
// never an uncaught throw. The pages are already composed in memory when this runs, so the line says only
// that nothing was written.
export function composeFeeds(rows, versions) {
  try {
    const events = pinEvents(versions);
    const feeds = new Map(rows.map((r) => [`${r.id}.xml`, feedXml(r, events)]));
    return { events, feeds, allFeed: allFeedXml(rows, events) };
  } catch (e) {
    return { refusal: `RESULT: FAIL — ${e.message}; nothing was written. ${RESNAP_STOPPED}` };
  }
}

// Scoped to what the history walk can see (Codex r1: "each time" overpromised; a renamed pin, or a
// pin absent from one version, yields no entry).
// THE ALLOWLIST (orchestrator ruling on consult e26365dd, 2026-11-16): every string in a feed is fixed
// text written here, an id matched as [0-9]+[a-z], an ISO date, or a URL this renderer builds. This
// replaces exactly those four kinds of part with placeholders; what is left must equal the fixed
// template byte for byte (selftest). Anything else that reaches a feed, a title, a row, a value, a
// comment, survives into the skeleton and fails the comparison. The URL shapes are matched EXACTLY
// (this site's pages, feeds and entry ids, and this repo's commit pages), never "any URL".
export function feedSkeleton(doc) {
  const id = "[0-9]+[a-z]";
  return String(doc)
    .replace(new RegExp(`https://u00dxk2\\.github\\.io/bounds-ledger/c/${id}\\.xml#pin:${id}:[UL]@[0-9a-f]{40}`, "g"), "<URL>")
    .replace(new RegExp(`https://u00dxk2\\.github\\.io/bounds-ledger/c/${id}\\.(?:html|xml)`, "g"), "<URL>")
    .replace(/https:\/\/u00dxk2\.github\.io\/bounds-ledger\/(?:changes\.xml)?(?![\w./#-])/g, "<URL>")
    .replace(/https:\/\/github\.com\/u00dxk2\/bounds-ledger\/commit\/[0-9a-f]{40}/g, "<URL>")
    .replace(/(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)/g, "<DATE>")
    .replace(new RegExp(`\\b${id}\\b`, "g"), "<ID>");
}

// Codex r2 (LOW): "names the side and the date only" undersold what an entry names, and "this page says
// the rest" oversold the page, which shows the current rows, not each past edit.
// A-108 round 0 (2026-11-27): the subtitle now names the three version shapes that yield no entry, and
// the all-constants title names the constants on the main list (the hand claims and the Ramsey area
// have no feed), where it said "every constant on this site".
// A-116 (2026-12-02): "changes to its pinned bound rows" was REFUTED-AS-WRITTEN for the index head link on
// 2026-11-28 (a citation edit changes a pinned row and makes no entry); every title now says what an entry
// records, the bound CELL, in the words the index's reviewed link title already uses (render-site.mjs).
export const FEED_TITLE_TAIL_ONE = "recorded changes to its pinned bound cells";
export const ALL_FEED_TITLE = "Bounds Ledger: the constants on this site's main list, recorded changes to their pinned bound cells";
export const feedLinkTitle = (id) => `${id}: ${FEED_TITLE_TAIL_ONE}`;
export const FEED_SUBTITLE = "One entry for each change this ledger saw in the bound cell of a pinned row, as this ledger's extractor reads it, comparing each pinned version with the one before it on this ledger's main line. A pin's first appearance, an edit that leaves the bound cell byte for byte the same, and a version in which the pin is missing produce no entry. An entry identifies the constant, the side and the date of this ledger's commit, without quoting the bound cell, and never says what the bound is or whether it moved: a pin selects a row by its listing position in upstream's table, and that position alone says nothing about the bound's strength. The constant's page shows the current pinned rows; the linked commit shows the recorded edit.";

function watchLine(r) {
  return `<p class="watch"><a href="${esc(feedUrl(r.id))}">Watch this constant</a> in an Atom feed. The feed's own description says what produces an entry and what an entry does not say; no entry quotes a bound cell, and this page shows the current rows. <a href="${esc(`${SITE}${ALL_FEED}`)}">One feed for all the constants on this site's main list</a>.</p>`;
}

/**
 * `pageCitation()` IS GONE (A-40, 2026-09-03) and its absence is the ship.
 *
 * It existed for two days as a `.replace()` that swapped the shared citation's table anchor for
 * this page's own URL, on the reasoning that "the table's shape is out of scope for this change".
 * That reasoning left the site handing out TWO addresses for one constant — the table's cite block
 * gave `#c-<id>` while this page declared `c/<id>.html` canonical in a `<link rel=canonical>` two
 * lines from the same citation. A ledger whose product is citation accuracy cannot publish a
 * second-best address for its own records, so `citation()` now emits the canonical page URL itself
 * and both surfaces quote the same block, byte for byte. One object, one address.
 */

// `newer` is A-82's store of constructions we checked ourselves (ledger/newer-results.json); null renders
// none, which is how newer-results.mjs's guard proves the block is the ONLY difference it makes.
// `pulls` is A-83's listing of open upstream pull requests (ledger/open-pull-requests.json), the same way.
// The <meta name="description"> content of a rendered page, or "" when the tag is absent (an absent tag
// then fails pageMismatch's opening-sentence check rather than passing).
export function renderedDescription(html) {
  const m = String(html).match(/<meta name="description" content="([^"]*)">/);
  // Undo esc(), so the text judged is the text a reader is shown.
  return m ? unesc(m[1]) : "";
}

// A-126: one line, on EVERY constant page, saying what upstream's asterisk means in upstream's own
// words. It never says that a particular star on the page is the mark (shape and why: the header of
// scripts/lib/star-definition.mjs). A mirrored README that no longer contains upstream's defining
// sentence makes loadStarDefinition() throw, and the render refuses. Read on every call, never cached:
// a cached definition let a second render in one process skip the check (Codex r3).
export function starLine(r, sha, def = loadStarDefinition()) {
  return `<p class="star">${starSentenceHtml(def, sha, esc)}</p>\n`;
}

// `mirroredOn` is the mirror's MT date (mirrorDate of the manifest's fetchedAt); main() always passes it.
export function renderPage(r, sha, audits = loadAudits(), newer = loadNewerStore(), pulls = loadPullsStore(), mirroredOn = null, starDef = loadStarDefinition()) {
  const upstream = `${REPO}/blob/main/ledger/teorth-optimizationproblems/constants/${encodeURIComponent(r.id)}.md`;
  const description = pageDescription(r, mirroredOn);
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(pageTitle(r))}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(`${SITE}c/${r.id}.html`)}">
${ogMeta(pageTitle(r), description, `${SITE}c/${r.id}.html`)}
<link rel="alternate" type="application/atom+xml" title="${esc(feedLinkTitle(r.id))}" href="${esc(feedUrl(r.id))}">
<style>${STYLE}</style>
<a class="back" href="${esc(`${SITE}#c-${r.id}`)}">&larr; all constants</a>
<h1>${esc(plainTitle(r.title))}</h1>
<div class="id">${esc(r.id)}</div>
${reportLinks(r)}
<dl>
${side("Upper", r.upper, r.upperChanged, r.upperKind, historyUrl(r.url, sha), `${MIRROR_PREFIX}${r.id}.md`)}
${side("Lower", r.lower, r.lowerChanged, r.lowerKind, historyUrl(r.url, sha), `${MIRROR_PREFIX}${r.id}.md`)}
${auditBlock(r.id, audits, [r.upper, r.lower])}${noteBlock(r.oai)}${newerBlock(newerFor(r.id, newer))}${searchLine(newer, r.id)}${pullsBlock(r.id, pulls)}
</dl>
${starLine(r, sha, starDef)}<div class="actions">
<a href="${esc(upstream)}">the mirrored file</a> &middot;
<a href="${esc(readable(r.url) || upstream)}">upstream source</a> &middot;
<a href="${esc(flagUrl(r, sha))}">looks wrong?</a>
</div>
${watchLine(r)}
<div class="cite"><strong>Cite this row</strong><code>${esc(citation(r, sha))}</code></div>
<footer><p>${esc(DISCLAIMER)}</p>
<p>Mirrored from <code style="display:inline;padding:.1rem .3rem">teorth/optimizationproblems@${esc(String(sha).slice(0, 7))}</code>${mirroredOn ? ` on ${esc(mirroredOn)}` : ""} — a snapshot at that commit, not a live read.</p>
<p>${esc(FRESHNESS)} The latest check and its verdict: <a href="${esc(RUNS)}">run history</a>.</p>
<p>For AI agents and other programs: <a href="${esc(SITE)}llms.txt">llms.txt</a> describes this site, and <a href="${esc(SITE)}constants.json">constants.json</a> lists each constant in the main index, with its last-listed rows as text.</p></footer>
<script>
${copyCiteScript("div.cite")}
${staleListScript()}
</script>
</html>`;
}

// The footer's exact rendered text for the fixture below (sha abc1234def). Updated DELIBERATELY
// when the footer changes; an added sentence cannot slip in unreviewed.
const FOOTER_PIN = "These are the LAST-LISTED rows of this constant&#39;s bounds table upstream — a listing position, not a statement that either bound is the strongest or most recent known. Upstream keeps superseded and inferior rows because the tables are histories. Read the source file before citing. Mirrored from teorth/optimizationproblems@abc1234 — a snapshot at that commit, not a live read. This row is re-checked against upstream every day by a scheduled job, so an old date above does not mean nobody has looked. The dates and values above change only after an upstream change has been verified and published here, so an old date does not prove nothing has moved upstream either. The latest check and its verdict: run history. For AI agents and other programs: llms.txt describes this site, and constants.json lists each constant in the main index, with its last-listed rows as text.";

async function selftest() {
  const claims = [
    { id: "pin:9z:U", statement: "Last-listed upper-bound table row for Test Constant (9z.md)", url: "https://example.invalid/9z.md", expect: "| 2.5 |" },
    { id: "pin:9z:L", statement: "Last-listed lower-bound table row for Test Constant (9z.md)", url: "https://example.invalid/9z.md", expect: "| 1.5 |" },
  ];
  const [row] = buildRows(claims, { withDates: false, reports: [] });
  const html = renderPage(row, "abc1234def");

  // Positive control BEFORE any absence is asserted.
  assert.ok(html.length > 800, "positive control: the page must render before anything is asserted absent");
  assert.match(html, /Test Constant/);
  assert.match(html, /\| 2\.5 \|/);

  // A-126: the asterisk line. MEANING FIRST: every page quotes upstream's own defining clause and links
  // upstream's README at the mirrored commit; the line never calls the mark "unverified" (upstream keeps
  // the mark on rows an outsider replayed, so that word would claim more than the mark means), never
  // points at "the table below", and never says that a particular star on the page is the mark (64a's
  // theta^* is a symbol, not the mark: Codex r2, 2026-12-11).
  {
    const def = loadStarDefinition();
    assert.equal(def.clause, "for which the level of available verification is currently at minimal levels", `positive control: the defining clause must be the one pinned: ${def.clause}`);
    // Written out literally, never via starHref(): an expectation computed by the code under test moves
    // with it, and this assertion then cannot fail (red-arm M7a of 2026-12-11 passed for exactly that reason).
    const href = "https://github.com/teorth/optimizationproblems/blob/abc1234def/README.md";
    for (const [what, page] of [["an unstarred page (its stylesheet still has a bare *)", html],
      ["a page whose only star is a symbol (64a's shape)", renderPage({ ...row, upper: "| $2\\theta^\\* = 0.6289663519\\ldots$ | [R] | x |" }, "abc1234def")],
      ["a page with a starred row with no leading pipe (22c's shape)", renderPage({ ...row, upper: "$32.7429351547$* | [R] | x |" }, "abc1234def")]]) {
      const lines = page.match(/<p class="star">[\s\S]*?<\/p>/g) || [];
      assert.equal(lines.length, 1, `${what} carries the asterisk line exactly once`);
      const line = lines[0];
      assert.ok(line.includes(`&ldquo;${esc(def.clause)}&rdquo;`), `${what}: the line must quote upstream's defining clause: ${line.slice(0, 160)}`);
      assert.ok(!/unverified|not yet (independently )?checked|table below|on this page|this bound/i.test(line), `${what}: the line must not call the mark unverified, point at "the table below", or claim a particular star: ${line}`);
      assert.ok(line.includes(`<a href="${href}">`), `${what}: the line must link upstream's README at the mirrored commit: ${line}`);
    }
    // The clause is pinned in code; the README is only CHECKED for upstream's exact sentence. Anything
    // that drops or rewords it refuses; anything that leaves it intact does not.
    const sentence = "Bounds for which the level of available verification is currently at minimal levels will be marked with an asterisk in the table below.";
    assert.throws(() => checkStarDefinition("no such sentence here"), /refusing — the mirrored README no longer contains/);
    assert.throws(() => checkStarDefinition(sentence.replace("minimal", "maximal")), /no longer contains/);
    assert.throws(() => checkStarDefinition("No bounds will be marked with an asterisk."), /no longer contains/);
    assert.throws(() => checkStarDefinition(sentence.replace("in the table below.", "in archived tables only. The current table uses a dagger.")), /no longer contains/, "a changed ending refuses (Codex r3)");
    assert.doesNotThrow(() => checkStarDefinition(`intro\n\n${sentence}\n\nChangelog: a bound was marked with an asterisk in May.`), "a moved line or a second mention of the word does not refuse");
  }
  assert.match(html, /\| 1\.5 \|/);
  assert.match(html, /abc1234/, "the page must name the upstream sha it is a snapshot of");
  assert.match(html, /canonical/, "each page needs a canonical URL or duplicates compete in search");

  // FRESHNESS (2026-09-22). Meaning first: the page says it is re-checked, says an old date is not
  // neglect, and hands the reader the live read. Scoped to the FOOTER, where it is rendered, and
  // proven non-empty before anything is asserted inside it.
  const footer = (html.match(/<footer>.*?<\/footer>/s) || [""])[0];
  assert.ok(footer.length > 100, "positive control: the footer must exist before anything is asserted inside it");
  assert.ok(footer.includes("re-checked against upstream every day"), "a constant page must say it is re-checked, not only that it is a snapshot");
  assert.ok(footer.includes("does not mean nobody has looked"), "a constant page must say an old date is not neglect");
  assert.match(footer, /href="https:\/\/github\.com\/u00dxk2\/bounds-ledger\/actions\/workflows\/reverify\.yml"/, "a constant page must link the live read of the last check");
  // THE WHOLE FOOTER IS PINNED (adversarial review, 2026-09-22), for two reasons it found.
  // (a) `footer.includes(esc(FRESHNESS))` was a TAUTOLOGY — the footer is built FROM esc(FRESHNESS),
  //     so it compared the output with its own input and survived every rewrite of that constant.
  // (b) A literal guard on one steadiness phrasing was evaded by appending a fresh one ("An old date
  //     above means this bound has been steady."), selftest still green. Enumerating forbidden words
  //     cannot work here — the text legitimately says "does not prove nothing has moved" — so this
  //     pins the EXACT emitted text instead, and any added or reworded sentence fails until someone
  //     updates the pin deliberately.
  const footerText = footer.replace(/<[^>]+>/g, "").replace(/&mdash;/g, "--").replace(/&rsquo;/g, "'").replace(/\s+/g, " ").trim();
  assert.equal(footerText, FOOTER_PIN);

  // It must NEVER assert a record. This is the table's refusal, carried to the page.
  assert.ok(html.includes("listing position"), "the page must say its pins are a listing position");
  for (const forbidden of [/\brecord\b(?!ed)/i, /strongest known/i, /best known bound/i]) {
    const body = html.replace(DISCLAIMER, "");
    assert.ok(!forbidden.test(body), `a constant page must not claim a record — matched ${forbidden}`);
  }

  // PLAIN-TEXT TITLES (2026-11-05). Meaning first: a LaTeX title reaches <title>, the description and
  // the heading with no `$` or backslash left, and the title never claims a record. Then the refusal:
  // a construct the rule does not cover throws instead of publishing. Exact conversions last.
  {
    const texRow = { ...row, id: "9t", title: "Sphere packing density in $\\mathbf{R}^4$" };
    const texHtml = renderPage(texRow, "abc1234def");
    const head = (texHtml.match(/<title>.*?<\/title>\s*<meta name="description" content="[^"]*">/s) || [""])[0];
    const h1 = (texHtml.match(/<h1>.*?<\/h1>/s) || [""])[0];
    assert.ok(head.includes("Sphere packing density") && h1.includes("Sphere packing density"), "positive control: the title, description and heading must render before anything is asserted absent in them");
    assert.ok(!/[$\\]/.test(head + h1), `a LaTeX title must not reach the title, description or heading raw: ${head} ${h1}`);
    assert.ok(!/\brecord\b|best known|strongest/i.test(head), `the search title and description must not claim a record: ${head}`);
    // The refusal: ANY markup character in a title with no reviewed plain form refuses, whatever the
    // shape (each of these slipped, or would have slipped, the old converter: Codex r1 and r2).
    for (const bad of ["Constant on $\\Sigma_3$", "Constant in R^4", "Constant $x_$", "Constant on $X^{\\frac12}", "C^*-algebra constant", "{0,1}-valued constant"]) {
      assert.throws(() => plainTitle(bad), /no reviewed plain form/, `a title with markup and no reviewed plain form must refuse: ${bad}`);
    }
    assert.equal(plainTitle("Matrix multiplication exponent"), "Matrix multiplication exponent", "a title with no markup passes through unchanged");
    // The reviewed table itself: every key carries markup (else it is dead), and every value is free of
    // it except the two deliberate forms, `_Z²` and `^∞`.
    assert.ok(PLAIN_TITLES.size >= 22, "positive control: the reviewed table must be populated before its values are judged");
    for (const [tex, plain] of PLAIN_TITLES) {
      assert.ok(MARKUP.test(tex), `a reviewed key with no markup is dead: ${tex}`);
      assert.ok(!MARKUP.test(plain.replace("μ_Z²", "μZ²").replace("L^∞", "L∞")), `a reviewed plain form still carries markup: ${plain}`);
    }
    // The description carries only the clauses two claims passes found true on every page.
    const desc = (head.match(/content="([^"]*)"/) || [])[1] || "";
    assert.ok(desc.length > 50, "positive control: the description must exist before its clauses are judged");
    assert.ok(!/last changed|source to cite|any change|re-checked|daily/i.test(desc), `the description must not promise what the page cannot show: ${desc}`);
    const sm = sitemapXml(["9z", "10a", "2a"]);
    assert.ok(sm.includes(`<loc>${SITE}</loc>`) && sm.includes(`<loc>${SITE}c/9z.html</loc>`), "the sitemap must list the index and every page");
    assert.ok(sm.indexOf("c/2a.html") < sm.indexOf("c/9z.html") && sm.indexOf("c/9z.html") < sm.indexOf("c/10a.html"), "the sitemap lists pages in numeric order, so a regenerated file diffs cleanly");
    // The two Ramsey-area pages are indexable pages of this site too (2026-11-21, search day): left
    // out, they were reachable by link only. No <lastmod>: no page here has a change date that is the
    // page's own, so none is claimed (the sitemaps protocol makes it optional).
    for (const p of ["ramsey.html", "copying.html"]) assert.ok(sm.includes(`<loc>${SITE}${p}</loc>`), `the sitemap must list ${p}`);
    assert.ok(!/<lastmod\b/i.test(sm), "the sitemap must claim no lastmod");
  }

  // A-106: THE FEEDS. Fixture histories only, never git: CI's check job is a depth-1 clone.
  // Order follows this repo's KP-78 rule: the guards that carry MEANING first, exact equalities last.
  {
    const v = (sha, date, pins) => ({ sha, date, claims: Object.entries(pins).map(([id, expect]) => ({ id, expect })) });
    // Rows carry distinctive values and, in c, an upstream-style comment that claims an improvement over
    // the former value (Codex r1's 3a case), so any leak of a row, a value or that wording is visible.
    const U0 = "| 3.917 | [A] | x |";
    const U1 = "| 3.903 <b> & \"q\" 'a'\r | [C] | First improvement on [A]'s 3.917 |";
    const history = [
      v("a".repeat(40), "2026-07-24", { "pin:9z:U": U0, "pin:9z:L": "| 1.25 | [B] |" }),
      v("b".repeat(40), "2026-08-02", { "pin:9z:U": "| 3.917 | [A] | x edited |", "pin:9z:L": "| 1.25 | [B] |" }), // text only: no event
      v("c".repeat(40), "2026-09-10", { "pin:9z:U": U1, "pin:9z:L": "| 1.25 | [B] |", "pin:9y:U": "| 7 |" }),       // value; 9y first seen: no event
      v("d".repeat(40), "2026-10-01", { "pin:9z:U": U1, "pin:9z:L": "| -1.25 | [B] |" }),                          // same numerals, sign added: expression
      v("e".repeat(40), "2026-10-05", { "pin:9z:U": U1, "pin:9z:L": "| -1.25 | [B] |", "pin:9y:U": "| 8 |" }),     // 9y absent at d: a gap, no event
      v("f".repeat(40), "2026-10-20", { "pin:9z:U": "| 3.88 | [D] |", "pin:9z:L": "| -1.25 | [B] |" }),          // two value events on ONE day
      v("0".repeat(40), "2026-10-20", { "pin:9z:U": "| 3.87 | [E] |", "pin:9z:L": "| -1.25 | [B] |" }),          // (the later one has the lower sha)
    ];
    const events = pinEvents(history);
    const zRow = { ...row, upperChanged: "2026-10-20", lowerChanged: "2026-10-01" };
    const feed = feedXml(zRow, events);
    const entries = feed.match(/<entry>[\s\S]*?<\/entry>/g) || [];
    // Positive control before any absence is asserted.
    assert.ok(feed.startsWith('<?xml version="1.0" encoding="utf-8"?>') && feed.includes('<feed xmlns="http://www.w3.org/2005/Atom">'), "positive control: the feed must render as an Atom document");
    assert.equal(entries.length, 4, "one entry per value or bound-cell change; a text-only edit, a first appearance and a gap are not events");
    // MEANING FIRST (Codex r1 on 214aba7, class verdict YES). No value, no row and no upstream comment
    // anywhere in the feed, across ALL its entries, so neither an improvement in upstream's words nor a
    // former-and-current list of values can reach a reader. Each entry says what it does not say.
    for (const leak of ["3.917", "3.903", "3.88", "3.87", "1.25", "| [", "improvement"]) {
      assert.ok(!feed.includes(leak), `a feed must carry no row, value or row comment; found ${JSON.stringify(leak)}`);
    }
    for (const en of entries) {
      assert.ok(en.includes(ENTRY_REFUSAL), "every entry must say it does not say what changed or whether the bound moved");
      assert.ok(!/improv|\brecord\b(?!ed)|best known|strongest known|new bound|\bbeat/i.test(en), `an entry must not claim an improvement or a record: ${en}`);
      assert.ok(en.includes(`${REPO}/commit/`), "each entry links this ledger's commit for the re-pin (the read a reader's use can show up in)");
    }
    // THE ALLOWLIST, BYTE FOR BYTE (orchestrator ruling on consult e26365dd, after Codex r2 on 664202c
    // found the same class a second time through constant titles): replace the four permitted kinds of
    // part (fixed text aside: ids, ISO dates, URLs this renderer builds) and what remains of EVERY feed,
    // per-constant and all-constants, built with a planted hostile title through the real renderer,
    // must equal this template. A title, row, value or comment reaching a feed survives into the
    // skeleton and fails here. It replaced a title denylist and a per-entry template check, both
    // subsumed, so that this guard is the first a title mutation reaches (KP-78: assertion order).
    // A-116 (2026-12-02), MEANING FIRST, before the byte-for-byte pins below (KP-78: assertion order).
    // Every reader-facing title and the watch line, through the real page and feed functions, must not
    // say "changes to its/their pinned bound rows" (refuted 2026-11-28: a citation edit changes a pinned
    // row and makes no entry) or give an entry's date without saying whose ("on what date"); and the
    // watch line must send the reader to the feed's own reviewed description instead of restating it.
    {
      const surfaces = {
        "per-constant feed": feedXml(zRow, events),
        "zero-entry feed": feedXml({ ...row, id: "9w", upperChanged: "2026-07-24", lowerChanged: null }, events),
        "all-constants feed": allFeedXml([zRow], events),
        "constant page": renderPage(zRow, "abc1234def"),
      };
      for (const [name, text] of Object.entries(surfaces)) {
        // Positive control on the surface the guards judge (Codex r1 on a3993a3: the page's own <title>
        // used to satisfy this with its feed link deleted): a feed's <title>, the page's watch line AND
        // its head feed link.
        assert.ok(name === "constant page" ? text.includes('class="watch"') && text.includes('type="application/atom+xml" title=') : /<feed [\s\S]*<title>/.test(text), `positive control: the ${name} renders the surface judged here`);
        assert.ok(!/pinned bound rows/.test(text), `the ${name} must not say "pinned bound rows" (A-116: a citation edit changes a row and makes no entry)`);
        assert.ok(!/on what date/.test(text), `the ${name} must not say "on what date" without whose date (A-116)`);
        // Codex r1 on a3993a3, REFUTED-AS-WRITTEN: "the changes this ledger records" read as complete, and
        // a pin that is missing from one version and returns with a different cell produces no entry.
        assert.ok(!/the changes this ledger records/.test(text), `the ${name} must not present the feed as every recorded change`);
      }
      const watch = (surfaces["constant page"].match(/<p class="watch">[\s\S]*?<\/p>/) || [""])[0];
      assert.ok(watch.includes("The feed&#39;s own description says what produces an entry") || watch.includes("The feed's own description says what produces an entry"), `the watch line must point at the feed's own description: ${watch}`);
    }
    {
      const HOSTILE = "A bound improved from 4 to 3 (new record)";
      const SK_HEAD = (title) => `<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n<id><URL></id>\n<title>${title}</title>\n<subtitle>One entry for each change this ledger saw in the bound cell of a pinned row, as this ledger&apos;s extractor reads it, comparing each pinned version with the one before it on this ledger&apos;s main line. A pin&apos;s first appearance, an edit that leaves the bound cell byte for byte the same, and a version in which the pin is missing produce no entry. An entry identifies the constant, the side and the date of this ledger&apos;s commit, without quoting the bound cell, and never says what the bound is or whether it moved: a pin selects a row by its listing position in upstream&apos;s table, and that position alone says nothing about the bound&apos;s strength. The constant&apos;s page shows the current pinned rows; the linked commit shows the recorded edit.</subtitle>\n<updated><DATE>T00:00:00Z</updated>\n<author><name>Bounds Ledger</name></author>\n<link rel="self" type="application/atom+xml" href="<URL>"/>\n<link rel="alternate" type="text/html" href="<URL>"/>\n`;
      const SK_ENTRY = (side) => `<entry>\n<id><URL></id>\n<title><ID> ${side} bound: pinned bound cell changed <DATE></title>\n<updated><DATE>T00:00:00Z</updated>\n<link rel="alternate" type="text/html" href="<URL>"/>\n<link rel="related" href="<URL>"/>\n<content type="text">This ledger&apos;s pinned copy of the ${side}-bound row of constant <ID>, as this ledger&apos;s extractor reads it from teorth/optimizationproblems, changed in its bound cell in a commit dated <DATE>.\n\nThis feed does not say what the bound cell holds now, what changed in it, or whether the bound moved. Upstream&apos;s tables can keep superseded and weaker rows. A pin selects a row by its listing position, and that position alone says nothing about the bound&apos;s strength.\n\nRead this constant&apos;s page and its source file before citing: <URL>\n\nThe date is the one on this ledger&apos;s commit; upstream&apos;s own change can be earlier, several upstream edits can fall between two of this ledger&apos;s versions and arrive as one entry, and an edit made and undone between them leaves no entry. That commit: <URL></content>\n</entry>\n`;
      const sides = eventsFor("9z", events).map((e) => (e.pin.endsWith(":U") ? "upper" : "lower"));
      const body = sides.map(SK_ENTRY).join("");
      const perConstant = SK_HEAD("Bounds Ledger: constant <ID>, recorded changes to its pinned bound cells") + body + "</feed>\n";
      const allConstants = SK_HEAD("Bounds Ledger: the constants on this site&apos;s main list, recorded changes to their pinned bound cells") + body + "</feed>\n";
      assert.deepEqual(sides, ["upper", "upper", "lower", "upper"], "positive control: the fixture's four entries, newest first");
      assert.equal(feedSkeleton(feedXml({ ...zRow, title: HOSTILE }, events)), perConstant, "a per-constant feed must be the fixed template plus ids, dates and built URLs, nothing else (planted title)");
      assert.equal(feedSkeleton(allFeedXml([{ ...zRow, title: HOSTILE }], events)), allConstants, "the all-constants feed must be the fixed template plus ids, dates and built URLs, nothing else (planted title)");
      assert.equal(feedSkeleton(feedXml({ ...row, id: "9w", title: HOSTILE, upperChanged: "2026-07-24", lowerChanged: null }, events)), SK_HEAD("Bounds Ledger: constant <ID>, recorded changes to its pinned bound cells") + "</feed>\n", "a zero-entry feed is the bare template");
    }
    // A-108 Codex r1 (LOW): the template check above replaces ids, dates and URLs with placeholders, so it
    // cannot see WHICH id, date or commit filled them. Checked directly here: every page/feed URL in 9z's
    // feed names 9z, and every date and every commit sha in it comes from this fixture's own history.
    {
      const urlIds = [...feed.matchAll(/bounds-ledger\/c\/([^./#"<\s]+)\.(?:html|xml)/g)].map((m) => m[1]);
      assert.ok(urlIds.length > 0 && urlIds.every((i) => i === "9z"), `every page or feed URL in 9z's feed must name 9z: ${[...new Set(urlIds)].join(",")}`);
      const histDates = new Set(history.map((v) => v.date));
      const feedDates = [...feed.matchAll(/(?<!\d)(\d{4}-\d{2}-\d{2})(?!\d)/g)].map((m) => m[1]);
      assert.ok(feedDates.length > 0 && feedDates.every((d) => histDates.has(d)), `every date in a feed must be a commit date from its history: ${[...new Set(feedDates)].join(",")}`);
      const histShas = new Set(history.map((v) => v.sha));
      const feedShas = [...feed.matchAll(/(?<![0-9a-f])([0-9a-f]{40})(?![0-9a-f])/g)].map((m) => m[1]);
      assert.ok(feedShas.length > 0 && feedShas.every((s) => histShas.has(s)), "every commit sha in a feed must be one from its history");
    }
    // A-108 Codex r3 (I5, I1): a version holding one pin id twice, and a commit date that is not a real
    // YYYY-MM-DD with a four-digit year (git prints 10000-01-01 for a far-future author stamp), each
    // REFUSE the history walk, never pick one copy or pass the date through.
    assert.throws(() => pinEvents([history[0], v("1".repeat(40), "2026-11-01", { "pin:9z:U": U0 })].concat([{ sha: "2".repeat(40), date: "2026-11-02", claims: [{ id: "pin:9z:U", expect: U0 }, { id: "pin:9z:U", expect: "| 3 |" }] }])),
      /pinEvents: refusing — version 2{40} holds "pin:9z:U" 2 times/, "a duplicate pin in one version must refuse the walk");
    // Codex r4: a duplicate whose second copy has no expect still refuses (counted before expect is read),
    // and a case-variant pin id in a historic version refuses rather than reading as a first appearance.
    assert.throws(() => pinEvents([history[0], { sha: "4".repeat(40), date: "2026-11-03", claims: [{ id: "pin:9z:U", expect: U0 }, { id: "pin:9z:U" }] }]),
      /pinEvents: refusing — version 4{40} holds "pin:9z:U" 2 times/, "a duplicate with a missing expect must still refuse the walk");
    assert.throws(() => pinEvents([history[0], { sha: "5".repeat(40), date: "2026-11-04", claims: [{ id: "PIN:9z:U", expect: U0 }] }]),
      /pinEvents: refusing — version 5{40} holds the pin id "PIN:9z:U"/, "a case-variant pin id in history must refuse the walk");
    assert.throws(() => feedXml({ ...row, id: "9w", upperChanged: "10000-01-01", lowerChanged: null }, events),
      /page date "10000-01-01" is not a real YYYY-MM-DD day/, "a zero-entry feed's fallback date must pass the real-day rule");
    // The 2026-12-01 read of 063afbc..0fe74d5, finding 4: EVERY side date of a zero-entry feed is checked,
    // not only the sort's winner. "2026-02-30" sorts below "2026-08-14" and used to be dropped unrefused.
    assert.throws(() => feedXml({ ...row, id: "9w", upperChanged: "2026-02-30", lowerChanged: "2026-08-14" }, events),
      /page date "2026-02-30" is not a real YYYY-MM-DD day/, "a malformed side date that loses the sort must still refuse a zero-entry feed");
    // ...finding 3: a feed WITH entries is dated by its newest entry and never reads the side dates, so a
    // malformed side date must not refuse it.
    {
      const withEntries = feedXml({ ...zRow, upperChanged: "10000-01-01", lowerChanged: "2026-02-30" }, events);
      assert.ok(withEntries.includes("<updated>2026-10-20T00:00:00Z</updated>\n<author>") && (withEntries.match(/<entry>/g) || []).length === 4, "a feed with entries renders, dated by its newest entry, whatever its page's side dates say");
    }
    // ...and through composeFeeds(), main()'s whole feed step: a feed's own refusal comes back as the fixed
    // RESULT line, never an uncaught throw, and the line does not claim nothing was composed (the pages
    // already were). Positive control first: the same rows with a real date compose four entries.
    {
      const okRun = composeFeeds([zRow, { ...row, id: "9w", upperChanged: "2026-07-24", lowerChanged: null }], history);
      assert.ok(!okRun.refusal && okRun.feeds.size === 2 && (okRun.allFeed.match(/<entry>/g) || []).length === 4, `positive control: composeFeeds composes both feeds and the all-constants feed: ${okRun.refusal}`);
      let threw = null;
      let badRun = null;
      try { badRun = composeFeeds([zRow, { ...row, id: "9w", upperChanged: "2026-02-30", lowerChanged: null }], history); }
      catch (e) { threw = e; }
      assert.equal(threw, null, `composeFeeds must not throw on a feed refusal: ${threw && threw.message}`);
      const line = badRun && badRun.refusal;
      assert.ok(line && line.startsWith("RESULT: FAIL — render-constant-pages feed: refusing — constant 9w's page date \"2026-02-30\""), `a feed refusal must come back as its RESULT line: ${line}`);
      assert.ok(line.includes("; nothing was written.") && !line.includes("composed"), `the feed refusal must say only that nothing was written: ${line}`);
      const histRun = composeFeeds([zRow], [history[0], { sha: "3".repeat(40), date: "2026-1-01", claims: history[0].claims }]);
      assert.ok(histRun.refusal && histRun.refusal.startsWith("RESULT: FAIL — pinEvents: refusing") && histRun.refusal.includes("; nothing was written."), `a history refusal still comes back as its RESULT line: ${histRun.refusal}`);
    }
    for (const badDate of ["10000-01-01", "2026-02-30", "2026-1-01", "", undefined]) {
      assert.throws(() => pinEvents([history[0], { sha: "3".repeat(40), date: badDate, claims: history[0].claims }]),
        /pinEvents: refusing — version 3{40} has the date/, `a commit date that is not a real four-digit-year day must refuse the walk: ${JSON.stringify(badDate)}`);
    }
    // ORDER: newest first by position on the main line, so two commits on one day come out newest first.
    const shas = entries.map((en) => ((en.match(/@([0-9a-f]{40})<\/id>/) || [])[1] || "").slice(0, 1));
    assert.deepEqual(shas, ["0", "f", "d", "c"], `entries must be newest first by main-line position, not by date and sha: ${shas.join(",")}`);
    // ESCAPING and REFUSAL, on xmlText itself: every reserved character, a carriage return kept as
    // &#13;, a non-BMP character kept, and each character XML 1.0 cannot hold refused, never altered.
    // The refused characters are built from code points: an editor can write an escape as the character.
    assert.equal(xmlText("< & > \" ' \r"), "&lt; &amp; &gt; &quot; &apos; &#13;");
    assert.equal(xmlText(String.fromCodePoint(0x1d400)), String.fromCodePoint(0x1d400), "a well-formed non-BMP character passes unchanged");
    for (const cp of [0x01, 0x0b, 0xd800, 0xdc00, 0xfffe, 0xffff]) {
      assert.throws(() => xmlText(`a${String.fromCharCode(cp)}b`), /XML 1\.0 cannot hold/, `U+${cp.toString(16)} must refuse, never be dropped or replaced`);
    }
    const textOnly = feed.replace(/<\?xml[^>]*\?>/, "").replace(/<\/?[A-Za-z][^<>]*>/g, "");
    assert.ok(!/[<>]/.test(textOnly), "no raw < or > may survive in the feed's text");
    assert.ok(!/&(?!(amp|lt|gt|quot|apos|#13);)/.test(feed), "every & in the feed must begin an entity");
    // A constant with no event still gets a valid feed, with no entry and a date the page shows.
    const empty = feedXml({ ...row, id: "9w", upperChanged: "2026-07-24", lowerChanged: "2026-08-14" }, events);
    assert.ok(empty.includes("<feed ") && !empty.includes("<entry>") && empty.includes("<updated>2026-08-14T00:00:00Z</updated>"), "a constant that never moved gets a valid zero-entry feed dated by its own page");
    // A-108: THE INPUT BOUNDARY. An id is the stem of an upstream file name; one that breaks the
    // constant-id rule is REFUSED by the feed functions themselves, never escaped into the feed.
    for (const badId of ["9z</id><title>A bound improved", "Bad", "9Z", "9zz", "../9z", "9z\n"]) {
      assert.throws(() => feedXml({ ...zRow, id: badId }, events), /not one to three digits followed by one lowercase letter/, `feedXml must refuse the id ${JSON.stringify(badId)}`);
      assert.throws(() => allFeedXml([zRow, { ...row, id: badId }], events), /not one to three digits followed by one lowercase letter/, `allFeedXml must refuse the id ${JSON.stringify(badId)}`);
    }
    // ...and the whole render refuses before composing anything, through main() itself (check mode, so
    // a removed guard cannot write files here). The assertion is on the refusal's OWN line, so a check-mode
    // failure for any other reason (a stale page) cannot pass for it.
    {
      const logged = [];
      const realLog = console.log;
      const realExit = process.exitCode;
      console.log = (...a) => logged.push(a.join(" "));
      try { main({ check: true, buildRowsFn: () => [{ ...row, id: "9z" }, { ...row, id: "Bad" }] }); }
      finally { console.log = realLog; }
      const exitSeen = process.exitCode;
      process.exitCode = realExit;
      assert.ok(logged.some((l) => l.startsWith("RESULT: FAIL — render-constant-pages: refusing — item 1 has constant id \"Bad\"")), `main() must refuse a bad row id by position before composing anything; logged: ${logged.join(" | ")}`);
      assert.equal(exitSeen, 1, "the refusal exits 1");
    }
    // A-108 (Codex r2): the folder check both renderers run before composing. On a temporary folder,
    // both answers: a good folder passes; a bad name, a comment and an unreadable folder each refuse.
    {
      const mRoot = mkdtempSync(join(tmpdir(), "a108-mirror-"));
      try {
        writeFileSync(join(mRoot, "1a.md"), "# One\n\n## Known upper bounds\n\n| B | R |\n| - | - |\n| 1 | [A] |\n\n## Certificate\n\n```text\nok after the region\n```\n");
        assert.equal(mirrorFolderRefusal(mRoot), null, "positive control: a well-formed folder (a fence only after the bounds region) passes");
        writeFileSync(join(mRoot, "Bad.md"), "# Bad\n");
        assert.match(String(mirrorFolderRefusal(mRoot)), /mirror file "Bad\.md" does not have a constant-id name/, "a planted bad file name is refused");
        rmSync(join(mRoot, "Bad.md"));
        writeFileSync(join(mRoot, "2b.md"), "# Two\n\n## Known upper bounds\n\n| B | R |\n| - | - |\n| 2 | [A] <!-- [New record](https://example.invalid) --> |\n");
        assert.match(String(mirrorFolderRefusal(mRoot)), /mirror file 2b\.md: line 7 holds an HTML comment marker/, "a comment (here hiding a link) is refused by file and line");
      } finally { rmSync(mRoot, { recursive: true, force: true }); }
      assert.match(String(mirrorFolderRefusal(join(mRoot, "gone"))), /could not be read/, "an unreadable folder is a refusal, never a pass");
    }
    // The page links its own feed, in the head and in words, and the all-constants feed.
    const zHtml = renderPage(zRow, "abc1234def");
    assert.ok(zHtml.includes(`<link rel="alternate" type="application/atom+xml" title="9z: recorded changes to its pinned bound cells" href="${SITE}c/9z.xml">`), "the page head must point feed readers at this constant's feed");
    assert.ok(zHtml.includes(`<a href="${SITE}c/9z.xml">Watch this constant</a>`) && zHtml.includes(`href="${SITE}${ALL_FEED}"`), "the page must link its feed in words, and the all-constants feed");
    // The agent files (journey walk 2026-12-18: no page linked them). Meaning first, the pin last.
    const zFoot = (zHtml.match(/<footer>[\s\S]*?<\/footer>/) || [""])[0];
    assert.ok(zFoot.includes(`<a href="${SITE}llms.txt">llms.txt</a>`), "the constant page footer must link llms.txt");
    assert.ok(zFoot.includes(`<a href="${SITE}constants.json">constants.json</a>`), "the constant page footer must link constants.json");
    assert.ok(zFoot.includes(`<p>For AI agents and other programs: <a href="${SITE}llms.txt">llms.txt</a> describes this site, and <a href="${SITE}constants.json">constants.json</a> lists each constant in the main index, with its last-listed rows as text.</p>`), "the agent-files line is pinned exactly");
    const all = allFeedXml([zRow, { ...row, id: "9y", title: "Other" }], events);
    assert.equal((all.match(/<entry>/g) || []).length, 4, "the all-constants feed carries every constant's entries (9y has none: its only change straddles a gap)");
    // EXACT emitted forms last.
    assert.ok(entries[0].includes("<title>9z upper bound: pinned bound cell changed 2026-10-20</title>") && entries[2].includes("<title>9z lower bound: pinned bound cell changed 2026-10-01</title>"), `exact titles: ${entries.map((e) => (e.match(/<title>.*<\/title>/) || [""])[0]).join(" | ")}`);
    assert.ok(feed.includes(`<subtitle>${xmlText(FEED_SUBTITLE)}</subtitle>`) && feed.includes("<updated>2026-10-20T00:00:00Z</updated>\n<author>"), "the feed carries its scoped subtitle, and its updated date is its newest entry's");
  }

  // The cite block names THIS PAGE, not the table anchor — the whole point of the page. Both
  // polarities: the page URL is present AND the anchor form is proven absent, because a citation
  // carrying both would still send readers to the table.
  // Scoped to the CITE BLOCK, not the whole page: the "all constants" back-link at the top uses
  // the table anchor on purpose, so a page-wide absence assertion fails on a correct page. The
  // first draft of this test did exactly that and caught itself.
  const citeBlock = html.match(/<div class="cite">.*?<\/div>/s)[0];
  assert.match(citeBlock, /bounds-ledger\/c\/9z\.html/, "the page's cite block must cite the page, not the table row");
  assert.ok(!citeBlock.includes(`${SITE}#c-9z`), "the table anchor must not survive in the page's citation");
  assert.match(html, new RegExp(`href="${SITE}#c-9z"`), "positive control: the back-link DOES use the anchor, so the absence above is about the cite block alone");
  // A-40: the SHARED citation now carries the canonical page URL, so this page quotes it unmodified
  // and the table quotes the same bytes. Asserted here as well as in render-site's own suite, on
  // purpose: this file is where the divergence was introduced, so this is where a reintroduction
  // would be silent. If someone re-adds a local substitution, the equality below fails.
  assert.ok(
    citeBlock.includes(esc(citation(row, "abc1234def"))),
    "the page must quote the shared citation unchanged — one object, one address, on both surfaces",
  );
  assert.ok(citation(row, "abc1234def").includes(`${SITE}c/9z.html`),
    "the shared citation itself must carry the canonical page URL, not a form this file patches afterwards");

  // A-70 ON THE CONSTANT PAGES (2026-10-10): a thumb-sized row of links on a phone, and one tap to take
  // the citation away. Meaning first, the exact-text equality last, so each mutation names what broke.
  // (1) Touch targets: the 44px floor lives ONLY in the phone block, so the desktop page is unchanged.
  const css = (html.match(/<style>([\s\S]*?)<\/style>/) || [, ""])[1];
  assert.ok(css.length > 500, "positive control: the page must carry its stylesheet before rules are asserted in it");
  const phone = (css.match(/@media\(max-width:60rem\)\{([\s\S]*?)\n\}/) || [, null])[1];
  assert.ok(phone, "the constant page must carry a phone block, at the index's own card breakpoint");
  assert.match(phone, /\.actions a\{[^}]*min-height:44px/, "on a phone each action link must be at least 44px tall");
  assert.match(phone, /\.actions a\{[^}]*display:inline-block/, "…as an inline-block, or an inline link ignores min-height");
  assert.match(phone, /\.copy\{[^}]*min-height:44px/, "on a phone the copy button must be at least 44px tall");
  const desk = css.replace(/@media\(max-width:60rem\)\{[\s\S]*?\n\}/, "");
  assert.ok(desk.includes(".actions{"), "positive control: the desktop rules are still there once the phone block is cut");
  assert.ok(!/\.actions a\{/.test(desk), "the touch sizing must not reach the desktop page's links");
  // (2) No button in the markup, and nothing loaded from another host.
  assert.ok(!/<button/i.test(html), "the copy button must be inserted by the script, never written into the markup");
  assert.ok(!/<script[^>]*\bsrc=/i.test(html) && !/<link[^>]*rel="stylesheet"/i.test(html),
    "a constant page must load no script or stylesheet from anywhere, its own copy script included");
  const pageScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(pageScripts.length, 1, "a constant page carries exactly one script: the copy button");
  // Sibling of the index's fix (review r1 on d5012e9): every opening tag is bare, so no `<script
  // type="module">` or second `<style>` can sit beside the ones judged here.
  assert.deepEqual(html.match(/<script\b[^>]*>/gi) || [], ["<script>"], "a constant page's only script tag is a bare <script>");
  assert.deepEqual(html.match(/<style\b[^>]*>/gi) || [], ["<style>"], "a constant page carries exactly one bare stylesheet");
  const copyScript = pageScripts[0];
  assert.ok(copyScript.includes("clipboard"), "positive control: the one script is the copy script");
  // Fetch nothing at runtime, by ANY route (Codex r1 on a0de5cc: a fetch() inside the one inline script
  // passed the tag checks above). The script, the stylesheet and the markup are each held to it; the only
  // <link> a page may carry is its canonical address, and anchors are navigation, not loads.
  // A FLOOR, not a proof: these are the request routes a script here could plausibly reach for.
  assert.ok(!/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts|Image|Audio|Worker|SharedWorker)\b|\bimport\s*\(|\.src\s*=/.test(copyScript),
    "the copy script must make no network request by any listed route");
  assert.ok(!/url\(/i.test(css) && !/@import/i.test(css), "the stylesheet must load nothing (no url(), no @import)");
  assert.ok(!/<(img|iframe|object|embed|video|audio|source|picture)\b/i.test(html), "a constant page must embed nothing that loads");
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
  // A-108 widened this by exactly one: rel="alternate" to the page's OWN feed, which a browser does not
  // fetch (it is a pointer for feed readers, like an anchor). Any other rel, or a feed for another page,
  // still fails here.
  assert.ok(links.length === 2 && /rel="canonical"/.test(links[0]) &&
    links[1] === `<link rel="alternate" type="application/atom+xml" title="${feedLinkTitle(row.id)}" href="${SITE}c/${row.id}.xml">`,
    `a constant page carries exactly two <link>s: its canonical address and its own feed; got ${links.join(" ")}`);
  // LINK PREVIEWS REPEAT THE PAGE, they add no claim (2026-11-21). og:title, og:description and og:url
  // must equal the page's own <title>, description and canonical, byte for byte, so a preview can never
  // say more than the page. One shared check (ogMismatch): every field present, then equal.
  { const bad = ogMismatch(html); assert.equal(bad, null, `a constant page's link-preview tags: ${bad}`); }

  // THE MIRROR DATE IN THE DESCRIPTION, AND NO VALUES (2026-11-26, after Codex r1 and r2). Meaning first,
  // the exact string last.
  {
    const D = "2026-11-25";
    const dated = renderPage(row, "abc1234def", undefined, null, null, D);
    const desc = renderedDescription(dated);
    assert.ok(desc.length > 40 && desc.includes(D), `positive control: the rendered description must exist and carry the date before anything is asserted: ${desc}`);
    // (1) The page check, red-armed on each failure shape BEFORE it is trusted on the real ledger.
    assert.equal(pageMismatch(row, dated, D), null, `the fixture page must pass the page check: ${pageMismatch(row, dated, D)}`);
    assert.match(String(pageMismatch(row, dated, "2026-11-24")), /does not open with/, "a description carrying a different date from the manifest's must be refused");
    const noFooterDate = dated.replace(` on ${D} — a snapshot`, " — a snapshot");
    assert.ok(noFooterDate !== dated, "red-arm setup: the footer's date must be removable");
    assert.match(String(pageMismatch(row, noFooterDate, D)), /footer's mirror sentence does not state/, "a description dated where the page body is not must be refused");
    const dateElsewhere = noFooterDate.replace("</footer>", `<p>Last checked on ${D} UTC.</p></footer>`);
    assert.match(String(pageMismatch(row, dateElsewhere, D)), /footer's mirror sentence does not state/, "the date elsewhere in the footer must not stand in for the mirror sentence");
    const ogOnly = dated.replace(/(<meta property="og:description" content=")/, "$1Upper 2.5. ");
    assert.ok(ogOnly !== dated, "red-arm setup: og:description alone must be alterable");
    assert.match(String(pageMismatch(row, ogOnly, D)), /link-preview tags/, "an og:description that differs from the description must be refused on every page, not only the fixture");
    const withValue = dated.replaceAll(`mirrored ${D}. Read`, `mirrored ${D}. Upper 2.5. Read`);
    assert.ok(withValue !== dated, "red-arm setup: a value must be insertable into both description tags");
    assert.match(String(pageMismatch(row, withValue, D)), /carries a number/, "a value re-added to the description must be refused");
    assert.match(String(pageMismatch(row, dated.replace("</title>", `</title>\n<meta name="description" content="x">`), D)), /2 description/, "a second description tag must be refused");
    assert.match(String(pageMismatch(row, dated.replace(/<meta property="og:description"[^>]*>/, ""), D)), /0 og:description/, "a missing og:description must be refused");
    assert.match(String(pageMismatch(row, dated.replace(/<meta name="description"[^>]*>/, ""), D)), /0 description/, "a missing description must be refused");
    // (2) It says what the page says, nothing more.
    assert.ok(desc.includes(". Read the rows and any notes on the page before citing. "), "the description must send the reader to the rows and their notes");
    assert.ok(!/\bas of\b/.test(desc), "the date is when the mirror was taken, never 'as of'");
    assert.ok(!/\b(upper|lower)\b/i.test(desc.split(". ")[0]), "the description names no bound value");
    assert.ok(desc.startsWith("Last-listed"), "the description must keep the words last-listed");
    assert.ok(!/best known|record|strongest/i.test(desc), "the description must never call a last-listed row the best known or a record");
    assert.equal(ogMismatch(dated), null, "og:description must still equal the page description");
    assert.ok(desc.indexOf(D) + D.length <= 150, "the date sits inside the first 150 characters");
    const undated = renderedDescription(renderPage(row, "abc1234def", undefined, null, null, null));
    assert.ok(undated.startsWith("Last-listed rows. Read the rows") && !/\d{4}-\d{2}-\d{2}/.test(undated), `with no date the description carries none: ${undated}`);
    // (3) The date itself.
    assert.equal(mirrorDate("2026-11-25T19:51:51.966Z"), "2026-11-25", "the mirror date is the MT calendar day");
    assert.equal(mirrorDate("2026-11-26T03:00:00.000Z"), "2026-11-25", "an evening-MT fetch stays on its MT day, not the UTC one");
    assert.equal(mirrorDate("2026-11-25"), null, "a date with no time is refused, never read as UTC midnight");
    assert.equal(mirrorDate("2026-02-30T19:00:00.000Z"), null, "a date V8 would roll over into March is refused");
    assert.equal(mirrorDate("not a date"), null);
    // (4) The whole committed ledger, not a fixture alone: every real page passes the page check,
    // including titles that carry digits (the title is the only place a digit may sit).
    const realClaims = JSON.parse(readFileSync(join(ROOT, "ledger", "claims.json"), "utf8"));
    const realRows = buildRows(realClaims, { withDates: false });
    assert.ok(realRows.length > 100, `positive control: the real ledger must load (${realRows.length} rows)`);
    for (const rr of realRows) {
      const bad = pageMismatch(rr, renderPage(rr, "abc1234def", undefined, null, null, D), D);
      assert.equal(bad, null, `real page ${rr.id}: ${bad}`);
    }
    // (5) The exact sentence, last.
    assert.equal(desc, `Last-listed rows, mirrored ${D}. Read the rows and any notes on the page before citing. Test Constant in teorth/optimizationproblems, with a link to the upstream source file and a citation you can copy.`);
  }
  // (3) THE WIRING (memory: test the wiring, not the helper). The selector is read OUT of the page's own
  // script and must match an element the page actually renders, holding the citation's <code>. A script
  // left querying 'details.cite' (the index's markup) would insert nothing here and fail this line.
  const sel = (copyScript.match(/querySelectorAll\('([a-z]+)\.([a-z-]+)'\)/) || []);
  assert.ok(sel.length === 3, "the copy script must name its cite blocks by tag and class");
  const wired = html.match(new RegExp(`<${sel[1]} class="${sel[2]}">([\\s\\S]*?)</${sel[1]}>`));
  assert.ok(wired && /<code>[\s\S]+<\/code>/.test(wired[1]), `the page must render a ${sel[1]}.${sel[2]} block holding the citation's <code>, which is what the script queries`);
  // (4) The script, EXECUTED against a two-block stub DOM. Each block carries a heading as well as the
  // code, so a script that copied the whole block would carry "Cite this row" and fail.
  const CITE_FIXTURE = "Bounds Ledger — Classical zero-free region constant (8a)\nupper bound: $4.896$ (tracked since 2026-07-24 — no movement seen yet)\n" +
    "Mirrored from teorth/optimizationproblems@2c1968c. These are the last-listed rows of that constant's bounds table — a listing position.\n" +
    "https://u00dxk2.github.io/bounds-ledger/c/8a.html";
  const runCopy = (clipboard) => {
    const node = (tag) => ({ tag, attrs: {}, textContent: "", setAttribute(k, v) { this.attrs[k] = v; },
      addEventListener(ev, fn) { this["on" + ev] = fn; } });
    const block = (text) => {
      const heading = { textContent: "Cite this row" }, code = { textContent: text }, kids = [];
      const div = { textContent: heading.textContent + text,
        querySelector: (q) => (q === "code" ? code : null),
        insertBefore: (n, ref) => { assert.equal(ref, code, "the button must sit inside the block, just above the citation"); kids.push(n); } };
      return { code, kids, div };
    };
    const first = block(CITE_FIXTURE), second = block("Bounds Ledger — Second constant (2a)\nupper bound: 2");
    const selection = { ranges: [], removeAllRanges() { this.ranges = []; }, addRange(r) { this.ranges.push(r); } };
    const doc = { querySelectorAll: (q) => (q === `${sel[1]}.${sel[2]}` ? [first.div, second.div] : []),
      createElement: (t) => node(t), createRange: () => ({ selectNodeContents(n) { this.node = n; } }) };
    new Function("document", "navigator", "window", copyScript)(doc, { clipboard }, { getSelection: () => selection });
    return { code: first.code, selection, button: first.kids.find((k) => k.tag === "button"),
      status: first.kids.find((k) => k.tag === "span"), secondButton: second.kids.find((k) => k.tag === "button"),
      secondStatus: second.kids.find((k) => k.tag === "span") };
  };
  const writes = [];
  const ok = runCopy({ writeText: (t) => { writes.push(t); return Promise.resolve(); } });
  assert.ok(ok.button && ok.status, "the script must give a cite block a button and a status line");
  assert.ok(ok.secondButton && ok.secondStatus, "…and every cite block, not only the first (Codex r1 NIT)");
  assert.equal(ok.button.type, "button", "it must be type=button, never a form submit");
  // The class carries the 44px phone rule, and the text is the button's accessible name (Codex r1).
  assert.equal(ok.button.className, "copy", "the button must carry the class the 44px phone rule targets");
  assert.equal(ok.button.textContent, "Copy citation", "the button must say what it does: that text is its accessible name");
  assert.equal(ok.status.attrs.role, "status", "the confirmation must be announced to a screen reader");
  // The SECOND block's own button copies the SECOND block's citation, not the first's.
  ok.secondButton.onclick();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(writes[0], "Bounds Ledger — Second constant (2a)\nupper bound: 2", "a block's button must copy that block's own citation");
  assert.equal(ok.secondStatus.textContent, "Copied", "…and say so on that block's own status line");
  const copiedBefore = writes.length;
  ok.button.onclick();
  await new Promise((r) => setTimeout(r, 0));
  const copied = writes[copiedBefore] ?? null;
  assert.ok(copied !== null && !copied.includes("Cite this row") && !copied.includes("Copy citation"),
    "the copied text must be the citation alone, never the block's heading or the button's label");
  assert.equal(ok.status.textContent, "Copied", "a successful copy must say so");
  const refused = runCopy({ writeText: () => Promise.reject(new Error("denied")) });
  refused.button.onclick();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(refused.selection.ranges[0]?.node, refused.code, "a refused copy must select the citation so the reader's own Copy works");
  assert.notEqual(refused.status.textContent, "Copied", "a refused copy must never claim it copied");
  const absent = runCopy(undefined);
  assert.doesNotThrow(() => absent.button.onclick(), "a browser with no clipboard API must not throw out of the click handler");
  assert.equal(absent.selection.ranges[0]?.node, absent.code, "with no clipboard API the citation must still be selected");
  assert.notEqual(absent.status.textContent, "Copied", "…and the line must not claim a copy");
  // Equality LAST: the clipboard receives the citation's exact text, multi-line and non-ASCII intact.
  assert.equal(copied, CITE_FIXTURE, "the copied text must equal the citation's own text, exactly");
  assert.equal(ok.code.textContent, CITE_FIXTURE, "the script must never alter the citation it copies");

  // A-90 (2026-11-04) THE WIRING on a real rendered page: a page carrying an open-pull-requests block runs
  // its OWN one script, and that script shows the block's stale sentence once the reader's clock is more
  // than seven days past the read. The stub answers only the selector, attribute and class the PAGE's
  // markup carries (read out of the html), so a script/markup mismatch shows nothing and fails here.
  const ageStore = { readAt: "2026-10-28T19:54:15Z", pulls: [{ number: 7, createdOn: "2026-10-27", constants: ["9z"], byThisLedger: false }] };
  const agedHtml = renderPage(row, "abc1234def", undefined, undefined, ageStore);
  const agedScripts = [...agedHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(agedScripts.length, 1, "a page with a pull-request block still carries exactly one script");
  const agedDd = agedHtml.match(/<dd ([a-z-]+)="([^"]+)"><ul class="oai">/);
  assert.ok(agedDd, "positive control: the page must render the pull-request block with its read instant");
  const staleClass = (agedHtml.match(/<span class="([a-z]+)" hidden>/) || [])[1];
  assert.ok(staleClass, "positive control: the page must carry the hidden stale sentence");
  const runPageAge = (nowIso) => {
    const span = { hidden: true };
    const dd = { getAttribute: (k) => (k === agedDd[1] ? agedDd[2] : null), querySelector: (q) => (q === `.${staleClass}` ? span : null) };
    const doc = { querySelectorAll: (q) => (q === `dd[${agedDd[1]}]` ? [dd] : []), createElement: () => ({ setAttribute() {}, addEventListener() {} }) };
    new Function("document", "navigator", "window", "Date", agedScripts[0])(doc, {}, {}, { parse: Date.parse, now: () => Date.parse(nowIso) });
    return span.hidden === false;
  };
  assert.ok(runPageAge("2026-11-05T00:00:00Z"), "the page's own script must show the stale sentence once the list is more than seven days old");
  assert.ok(!runPageAge("2026-10-30T00:00:00Z"), "…and must leave it hidden while the list is fresh");
  // The UA's [hidden]{display:none} loses to any author display rule, so the stale class may set display
  // only under :not([hidden]); `.when{display:block}` would have shown the sentence to every reader.
  assert.ok(new RegExp(`\\.${staleClass}:not\\(\\[hidden\\]\\)\\{`).test(css), "the stale sentence's style must apply only when it is shown");
  assert.ok(!new RegExp(`\\.${staleClass}\\{`).test(css) && !new RegExp(`class="[^"]*\\bwhen\\b[^"]*" hidden`).test(agedHtml), "no unscoped display rule may reach the hidden stale sentence");

  // A missing side reads as "not pinned" rather than vanishing.
  const [oneSided] = buildRows([claims[0]], { withDates: false, reports: [] });
  const oneHtml = renderPage(oneSided, "abc1234def");
  assert.match(oneHtml, /not pinned/, "a constant with one pinned side must say the other is not pinned");

  // Escaping: a hostile title reaches the page as text, and the id is URL-encoded into hrefs
  // before attribute-escaping — the same ordering the table's own selftest pins.
  const hostile = [{ id: "pin:9z:U", statement: 'Last-listed upper-bound table row for Tea & "q" <b>x</b> (9z.md)', url: "https://example.invalid/9z.md", expect: "| 1 |" }];
  const [hostileRow] = buildRows(hostile, { withDates: false, reports: [] });
  const hostileHtml = renderPage(hostileRow, "abc1234def");
  assert.ok(hostileHtml.length > 800, "positive control: the hostile page must render before any absence is asserted");
  assert.ok(!/<b>x<\/b>/.test(hostileHtml), "a constant name carrying markup reached the page unescaped");

  // Negative control on the escaping assertion: the RAW title does contain the markup, so the
  // check above is testing the renderer rather than passing on an input that never had it.
  assert.match(hostile[0].statement, /<b>x<\/b>/);

  // ---- A-47 audit block. ASSERTION ORDER IS DELIBERATE (2026-09-06): the guards carrying the
  // MEANING come first, any exact string pin last, so a mutation names the property it broke.
  //
  // EVERY CASE BELOW EXISTS BECAUSE AN ADVERSARIAL REVIEW BROKE THE FIRST VERSION (2026-09-10).
  // It demonstrated three mutations that passed the whole suite — a hardcoded denominator, the
  // source anchor replaced by a span, and "Verified best known bound" inside the block — plus
  // hostile store values reaching executable HTML. The worst was structural: the no-record
  // prohibition ran ONLY on the unaudited fixture, so the guard could not see the surface the
  // audit block had just added. That is this lane's founding defect in a new place.
  const pinId = (text) => ({ rowText: text, rowTextSha256: crypto.createHash("sha256").update(text.trim(), "utf8").digest("hex").slice(0, 16), inMirror: true });
  const store = {
    audits: [
      { id: "T-1", constant: "9z", citedRef: "REF1", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/p1", sourceRead: "read in the abstract", selection: "systematic", ...pinId("| $5.555555$ | [REF1] | x |") },
      { id: "T-2", constant: "9z", citedRef: "REF2", leg: "citation-well-formed", verdict: "UNRESOLVED", source: "https://example.invalid/p2", sourceRead: "read in the body", selection: "systematic" },
      { id: "T-3", constant: "OTHER", citedRef: "REF3", leg: "value-vs-source", verdict: "DEFECTIVE", source: "https://example.invalid/p3", sourceRead: "read in the abstract", selection: "systematic", ...pinId("| $6.555555$ | [REF3] | x |") },
    ],
    // Deliberately NOT the live figure (read from the store below): a fixture equal to it cannot tell a rendered
    // denominator from a hardcoded one.
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  };
  const audited = renderPage(row, "abc1234def", store);

  assert.ok(audited.length > 800, "positive control: the audited page must render before anything is asserted about it");

  // (a) THE PROHIBITION APPLIES TO THE AUDITED PAGE. This is the assertion whose absence the
  //     review called out: the block is new surface, and the no-record rule must reach it.
  for (const forbidden of [/\brecord\b(?!ed)/i, /strongest known/i, /best known bound/i]) {
    assert.ok(!forbidden.test(audited.replace(DISCLAIMER, "")),
      `the AUDITED page must not claim a record either — matched ${forbidden}`);
  }
  // ...and an unknown verdict is DROPPED, never printed, which is how a store row could smuggle
  //     such a claim onto the page in the first place.
  const smuggle = renderPage(row, "abc1234def", {
    audits: [{ id: "T-X", constant: "9z", citedRef: "REF9", leg: "value-vs-source", verdict: "VERIFIED BEST KNOWN BOUND", source: "https://example.invalid/x" }],
    corpus: { citedRows: 999 },
  });
  assert.ok(!/best known bound/i.test(smuggle), "an unrecognised verdict must never reach the page verbatim");
  assert.ok(!smuggle.includes("Checked against material for its cited source"), "a store of only unusable rows must render no block at all");
  assert.ok(!smuggle.includes('<ul class="audit">'), "no block under either heading");

  // (b) MEANING: the verdict is stated in words, and the link text matches the verdict — "the
  //     source we read" beside UNREACHABLE would contradict itself.
  // Review round 3 (C2): a read verdict must not say the CITED source was read or reached (22a and 32a
  // reached only a preprint), nor that it supports the whole row (15a and 26a checked one claim).
  // MEANING FIRST, the exact wording pins after it.
  // Round 4 (B3): the HEADING and the COUNT said the same thing on 22a and 32a ("Read against its cited
  // source", "have been read against their cited source") where only a preprint was read.
  // Round 5 (R5-3a/b): the CLASS, closed from an enumeration of every rendered sentence about reading a
  // source, not one surface per round: the ledger-wide count and the suspicion clause said "were read".
  for (const claim of [/the cited source was read/, /the cited source was reached/, /supports this row/,
    /<dt>Read against its cited source/, /<dt>Read or tried against its cited source/, /read against their cited source/,
    /sources of \d+ were read/, /for suspicion and read/]) {
    assert.ok(!claim.test(audited), `a read verdict must claim only what its verdict guarantees — matched ${claim}`);
  }
  //   T-2 is a reference-entry check, which is not a row (87a's page said "in this row" for one).
  assert.ok(!/reference entry citing <code[^>]*>\[REF2\]<\/code> &mdash; [^<]*in this row/.test(audited), "a reference-entry verdict must not call the entry a row");
  assert.ok(audited.includes("could not settle the claim we checked in this entry"), "positive control: the reference-entry verdict rendered, about the entry");
  assert.ok(audited.includes("what we read supports the claim we checked in this row"), "a SOUND row must say what was done");
  assert.ok(audited.includes("what we read could not settle the claim we checked in this entry"), "UNRESOLVED must read as its own outcome (the fixture's UNRESOLVED is T-2, a reference entry)");
  const unreach = renderPage(row, "abc1234def", { audits: [{ id: "T-U", constant: "9z", citedRef: "R", leg: "value-vs-source", verdict: "UNREACHABLE", source: "https://example.invalid/u", ...pinId("| $7.555555$ | [R] | x |") }], corpus: { citedRows: 999 } });
  assert.ok(!/>source link</.test(unreach), "an UNREACHABLE row must not offer the read verdicts' link text");
  assert.ok(unreach.includes("the source we could not read"), "positive control: UNREACHABLE has its own link text");
  // 2026-10-01 round 2: the stored `source` is not always the copy that was read (22a linked the
  // publisher that refused us under "the source we reached"), so no read verdict's link may say it was.
  for (const claim of [/>the source we read</, />the source we reached</]) {
    assert.ok(!claim.test(audited), `a read verdict's link must not claim which copy was read — matched ${claim}`);
  }

  // (b2) WHICH CLAIM WAS CHECKED (A-63 round 1, 2026-10-05). MEANING FIRST: every READ verdict either
  //      names its claim before the source link or says the page does not name it; an UNREACHABLE line
  //      says neither, because nothing was read. The exact pin comes last.
  const claimStore = {
    audits: [
      { id: "T-C1", constant: "9z", citedRef: "RC1", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/c1", sourceRead: "read in the body", selection: "systematic",
        claimReader: "that RC1 proves the bound 5.555555", claimNotCovered: "later work by others", ...pinId("| $5.555555$ | [RC1] | x |") },
      { id: "T-C2", constant: "9z", citedRef: "RC2", leg: "value-vs-source", verdict: "DEFECTIVE", source: "https://example.invalid/c2", selection: "systematic",
        claimReader: "that RC2 states 6.1", ...pinId("| $6.1$ | [RC2] | x |") },
      { id: "T-C3", constant: "9z", citedRef: "RC3", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/c3", selection: "systematic",
        claimReader: "whether RC3 credits Quux", claimResult: "What we read credits Quux by name", ...pinId("| $6.2$ | [RC3] | x |") },
      { id: "T-C4", constant: "9z", citedRef: "RC4", leg: "value-vs-source", verdict: "UNRESOLVED", source: "https://example.invalid/c4", selection: "systematic", ...pinId("| $6.3$ | [RC4] | x |") },
      { id: "T-C5", constant: "9z", citedRef: "RC5", leg: "citation-well-formed", verdict: "SOUND", source: "https://example.invalid/c5", selection: "systematic" },
      { id: "T-C6", constant: "9z", citedRef: "RC6", leg: "value-vs-source", verdict: "UNREACHABLE", source: "https://example.invalid/c6", selection: "systematic", ...pinId("| $6.4$ | [RC6] | x |") },
      { id: "T-C7", constant: "9z", citedRef: "RC7", leg: "value-vs-source", verdict: "UNRESOLVED", source: "https://example.invalid/c7", selection: "systematic",
        claimReader: "that RC7 reports 6.5 in bits", claimResult: "Only a preprint was reached, and it prints 6.5 in nats", claimNotCovered: "the published edition", ...pinId("| $6.5$ | [RC7] | x |") },
      { id: "T-C8", constant: "9z", citedRef: "RC8", leg: "citation-well-formed", verdict: "SOUND", source: "https://example.invalid/c8", selection: "systematic",
        claimReader: "that the RC8 entry names the right journal" },
    ],
    corpus: { citedRows: 999 },
  };
  const claimLis = [...renderPage(row, "abc1234def", claimStore).matchAll(/<li>[\s\S]*?<\/li>/g)].map((m) => m[0]).filter((l) => /\[RC\d\]/.test(l));
  const claimLi = (n) => claimLis.filter((l) => l.includes(`[RC${n}]`));
  const fixture = (n) => claimStore.audits[n - 1];
  const N = claimStore.audits.length;
  // Each fixture's OWN distinctive texts. Review r2 (finding 3): presence on one line proved nothing
  // about attachment, so every line is checked for its own texts AND for every other fixture's.
  const ownTexts = (a) => [a.claimReader, a.claimResult, a.claimNotCovered].filter(Boolean);
  for (let n = 1; n <= N; n++) {
    assert.equal(claimLi(n).length, 1, `positive control: fixture RC${n} must render as exactly one line before anything is asserted about it`);
  }
  for (let n = 1; n <= N; n++) {
    const a = fixture(n), l = claimLi(n)[0];
    // The verdict comes from the FIXTURE, never from the rendered wording (review r2, finding 3).
    const read = a.verdict !== "UNREACHABLE";
    const named = l.includes("the claim we checked: ");
    const unnamed = l.includes("does not yet say which part of the");
    assert.ok(read ? named === !!a.claimReader && unnamed === !a.claimReader : !named && !unnamed,
      `RC${n} (${a.verdict}, claimReader ${a.claimReader ? "present" : "absent"}) must name its claim exactly when it carries one, say it is unnamed exactly when it does not, and an UNREACHABLE line neither`);
    if (a.claimReader) assert.ok(l.includes(`the claim we checked: ${esc(a.claimReader)}`), `an entry carrying claimReader must name that claim on the page (RC${n})`);
    for (const t of ownTexts(a)) assert.ok(l.includes(esc(t)), `RC${n} must carry its own text "${t}"`);
    for (let m = 1; m <= N; m++) {
      if (m === n) continue;
      for (const t of ownTexts(fixture(m))) assert.ok(!l.includes(esc(t)), `RC${n} must not carry RC${m}'s text "${t}"`);
    }
    if (named) {
      assert.ok(!/the claim we checked in this/.test(l), "a line that names its claim must not also carry the vague phrase");
      assert.ok(l.indexOf("the claim we checked: ") < l.indexOf(">source link<"), "the claim must be named BEFORE the source link (manager review, 2026-10-05)");
      // The result: the entry's own claimResult, or the default for ITS verdict, and never another verdict's.
      const results = Object.entries(CLAIM_RESULT);
      if (a.claimResult) for (const [, r] of results) assert.ok(!l.includes(`${r}.`), `RC${n}'s own claimResult must replace the default result, not sit beside it`);
      else for (const [v, r] of results) assert.equal(l.includes(`${r}.`), v === a.verdict, `RC${n} (${a.verdict}) must take its own verdict's result and no other`);
      assert.equal(l.includes("This verdict does not cover"), !!a.claimNotCovered, `RC${n}: the does-not-cover clause renders exactly when claimNotCovered is present`);
    }
  }
  assert.ok(claimLi(4)[0].includes("could not settle the claim we checked in this row. This page does not yet say which part of the row that reading checked. <a"), "an unnamed claim keeps the generic verdict, says the page does not name it, and nothing follows before the link");
  assert.ok(claimLi(5)[0].includes("in this entry. This page does not yet say which part of the entry that reading checked. <a"), "a reference entry is an entry in the unnamed sentence too");
  const hostileClaim = renderPage(row, "abc1234def", { audits: [{ ...claimStore.audits[0], claimReader: "<img src=x onerror=alert(1)>", claimResult: "<i>z</i>", claimNotCovered: "<b>y</b>" }], corpus: { citedRows: 999 } });
  for (const shown of ["the claim we checked: &lt;img", "&lt;i&gt;z&lt;/i&gt;", "does not cover &lt;b&gt;y&lt;/b&gt;"]) {
    assert.ok(hostileClaim.includes(shown), `positive control: the hostile field rendered, escaped (${shown})`);
  }
  assert.ok(!/<img src=x|<i>z<\/i>|<b>y<\/b>/.test(hostileClaim), "a hostile claimReader, claimResult or claimNotCovered reached the page as markup");
  // TeX-style markup in any claim field is refused and NAMED as markup, one field and one form at a
  // time, so a red-arm says which form it caught (A-63 round-one defects). Before the exact pins.
  for (const field of ["claimReader", "claimResult", "claimNotCovered"]) {
    for (const [form, text] of [["^{", "that X is at most C^{d}"], ["_{", "that X_{n} is small"], ["a backslash command", "that X is at most \\sqrt{d}"]]) {
      const entry = { ...claimStore.audits[3], claimReader: "that X", [field]: text };
      assert.ok(!usableAudit(entry), `a ${field} carrying ${form} must be refused, not rendered`);
      const dropped = droppedAudits({ audits: [entry] });
      assert.ok(dropped.length === 1 && /TeX-style markup/.test(dropped[0].why), `a ${field} carrying ${form} must be NAMED as TeX-style markup by the render-side refusal: ${JSON.stringify(dropped)}`);
    }
  }
  for (const plain of ["that bs(f) ≤ deg(f)^2 / (√10 − 2)", "that C_32 is at most 3.45", "that n raised to the power 1 + c/log log n is the order"]) {
    assert.ok(usableAudit({ ...claimStore.audits[3], claimReader: plain }), `positive control: plain-text notation passes the markup refusal (${plain})`);
  }
  for (const [bad, why] of [[{ claimReader: 5 }, "a non-string claimReader"], [{ claimReader: " " }, "an empty claimReader"],
    [{ claimResult: "What we read supports it" }, "a claimResult with no claimReader"], [{ claimNotCovered: "x" }, "a claimNotCovered with no claimReader"],
    [{ claimReader: "that X", claimResult: "  " }, "a blank claimResult"], [{ claimReader: "that X", claimNotCovered: " " }, "a blank claimNotCovered"],
    [{ claimReader: "that X." }, "a claimReader ending in a full stop"], [{ claimReader: "that X", claimResult: "It does;" }, "a claimResult ending in punctuation"],
    [{ claimReader: "that X", leg: undefined }, "a claim on an entry with no leg"], [{ claimReader: "that X", leg: "something-else" }, "a claim on an entry with an unknown leg"]]) {
    const entry = { ...claimStore.audits[3], ...bad };
    assert.ok(!usableAudit(entry), `${why} must be refused, not rendered`);
    const dropped = droppedAudits({ audits: [entry] });
    assert.ok(dropped.length === 1 && dropped[0].at === "T-C4" && /claim/.test(dropped[0].why), `${why} must be NAMED, with its own entry and a claim reason, by the render-side refusal (A-53): ${JSON.stringify(dropped)}`);
  }
  // A-73 (2026-10-07): a non-string `settles` is refused and NAMED, so a malformed declaration can
  // neither crash a render nor vanish in silence.
  assert.ok(usableAudit({ ...claimStore.audits[3], settles: "A-47-0002" }), "positive control: a string settles passes");
  const badSettles = { ...claimStore.audits[3], settles: 2 };
  assert.ok(!usableAudit(badSettles), "a non-string settles must be refused, not rendered");
  const droppedSettles = droppedAudits({ audits: [badSettles] });
  assert.ok(droppedSettles.length === 1 && /settles is not a string/.test(droppedSettles[0].why),
    `a non-string settles must be NAMED by the render-side refusal: ${JSON.stringify(droppedSettles)}`);

  // (b2u) AN UNREACHABLE ENTRY SAYS WHAT IT LEFT OPEN (A-102, 2026-11-13). MEANING FIRST, the exact
  //       pin LAST, so each mutation names the property it broke (CLAUDE.md, KP-78 assertion order).
  const unreachStore = {
    audits: [
      { id: "T-UR1", constant: "9z", citedRef: "RU1", leg: "value-vs-source", verdict: "UNREACHABLE", source: "https://example.invalid/ur1", selection: "systematic", fetchedAt: "2026-11-12",
        claimReader: "that RU1 gives the bound 7.25", claimResult: "Not settled: no passage was reached", claimNotCovered: "every part of the claim",
        settleReader: "pages 14 to 15 of the RU1 issue", ...pinId("| $7.25$ | [RU1] | x |") },
      { id: "T-UR2", constant: "9z", citedRef: "RU2", leg: "value-vs-source", verdict: "UNREACHABLE", source: "https://example.invalid/ur2", selection: "systematic",
        settleReader: "the RU2 article in an ordinary browser", ...pinId("| $7.5$ | [RU2] | x |") },
      { id: "T-UR3", constant: "9z", citedRef: "RU3", leg: "value-vs-source", verdict: "UNREACHABLE", source: "https://example.invalid/ur3", selection: "systematic",
        claimReader: "that RU3 gives 7.75", ...pinId("| $7.75$ | [RU3] | x |") },
    ],
    corpus: { citedRows: 999 },
  };
  const urLis = [...renderPage(row, "abc1234def", unreachStore).matchAll(/<li>[\s\S]*?<\/li>/g)].map((m) => m[0]);
  const urLi = (n) => urLis.filter((l) => l.includes(`[RU${n}]`));
  for (let n = 1; n <= 3; n++) assert.equal(urLi(n).length, 1, `positive control: UNREACHABLE fixture RU${n} renders as exactly one line`);
  const [ur1, ur2, ur3] = [urLi(1)[0], urLi(2)[0], urLi(3)[0]];
  // Nothing was checked, so the read verdicts' phrase must never appear (manager review, 2026-11-13).
  // Case-insensitive: the red-arm on 2026-11-13 showed a sentence-initial "The claim we checked" slipped
  // past a case-sensitive includes() and was caught only by the exact-wording assertion after it.
  for (const l of [ur1, ur2, ur3]) assert.ok(!/the claim we checked/i.test(l), `an UNREACHABLE line must never say "the claim we checked": ${l}`);
  // The stored claim and its result reach the page; the reading that would settle it follows them.
  assert.ok(ur1.includes(`The claim we meant to check: ${esc(unreachStore.audits[0].claimReader)}. ${esc(unreachStore.audits[0].claimResult)}.`), "an UNREACHABLE entry with claimReader must name the claim it meant to check, then its own result");
  assert.ok(ur1.includes(`What would settle it: ${esc(unreachStore.audits[0].settleReader)}.`), "an UNREACHABLE entry with settleReader must say what would settle it");
  assert.ok(ur1.indexOf("The claim we meant to check") < ur1.indexOf("What would settle it") && ur1.indexOf("What would settle it") < ur1.indexOf("the source we could not read"), "claim, then settle line, then the source link");
  assert.ok(!ur1.includes(esc(unreachStore.audits[0].claimNotCovered)), "claimNotCovered is not rendered on UNREACHABLE (with nothing read, every part is uncovered)");
  // A settle line needs no claim, and a claim with no stored result takes the UNREACHABLE default.
  assert.ok(ur2.includes(`What would settle it: ${esc(unreachStore.audits[1].settleReader)}.`) && !ur2.includes("meant to check"), "settleReader renders without a claim, and no claim sentence is invented");
  assert.ok(ur3.includes(`The claim we meant to check: that RU3 gives 7.75. ${UNREACHABLE_RESULT}.`) && !ur3.includes("What would settle it"), "a claim with no claimResult takes the UNREACHABLE default, and no settle line is invented");
  // A hostile settleReader is escaped, with a positive control that it rendered at all.
  const hostileSettle = renderPage(row, "abc1234def", { audits: [{ ...unreachStore.audits[1], settleReader: "<img src=x onerror=alert(1)>" }], corpus: { citedRows: 999 } });
  assert.ok(hostileSettle.includes("What would settle it: &lt;img"), "positive control: the hostile settleReader rendered, escaped");
  assert.ok(!hostileSettle.includes("<img src=x"), "a hostile settleReader reached the page as markup");
  // Malformed settleReader values are refused and NAMED; a positive control first.
  assert.ok(usableAudit(unreachStore.audits[1]), "positive control: a well-formed settleReader on UNREACHABLE passes");
  for (const [bad, why] of [[{ settleReader: 5 }, "a non-string settleReader"], [{ settleReader: "  " }, "a blank settleReader"],
    [{ settleReader: "the issue." }, "a settleReader ending in a full stop"], [{ settleReader: "pages \\sqrt{2}" }, "a settleReader carrying TeX"],
    [{ settleReader: "the issue!" }, "a settleReader ending in !"], [{ settleReader: "the issue?" }, "a settleReader ending in ?"], [{ settleReader: "the issue…" }, "a settleReader ending in an ellipsis"],
    [{ verdict: "UNRESOLVED" }, "a settleReader on an entry whose source was read"]]) {
    const entry = { ...unreachStore.audits[1], ...bad };
    assert.ok(!usableAudit(entry), `${why} must be refused, not rendered`);
    const dropped = droppedAudits({ audits: [entry] });
    assert.ok(dropped.length === 1 && dropped[0].at === "T-UR2" && /settleReader malformed/.test(dropped[0].why), `${why} must be NAMED as settleReader malformed: ${JSON.stringify(dropped)}`);
  }
  // A SOURCE IS ONE URL (Codex review r1): prose or a second URL in `source` is refused and NAMED,
  // never emitted as one malformed href. Positive control: a clean URL passes.
  assert.ok(usableAudit({ ...unreachStore.audits[1], source: "https://example.invalid/clean" }), "positive control: a single-URL source passes");
  for (const src of ["https://example.invalid/a (the entry's link); also read at https://example.invalid/b", "https://example.invalid/a b"]) {
    const entry = { ...unreachStore.audits[1], source: src };
    assert.ok(!usableAudit(entry), `a source carrying whitespace must be refused, not rendered: ${src}`);
    const dropped = droppedAudits({ audits: [entry] });
    assert.ok(dropped.length === 1 && /source carries whitespace/.test(dropped[0].why), `a source carrying whitespace must be NAMED as such: ${JSON.stringify(dropped)}`);
  }
  // Exact pin last.
  assert.ok(ur1.includes("the cited source could not be read at all (tried 2026-11-12). The claim we meant to check: that RU1 gives the bound 7.25. Not settled: no passage was reached. What would settle it: pages 14 to 15 of the RU1 issue. <a"), `exact UNREACHABLE line: ${ur1}`);

  // (b3) WHAT THE PAPER PRINTS ABOUT ITS OWN CITATION (A-74, 2026-10-10). MEANING FIRST: a sentence is
  //      printed only when its quoted text stands on its OWN reference line; it is withheld when that text
  //      survives only elsewhere in the file (cross-family review r1) or the key has no line; each note's
  //      own text appears on its own entry's line and no other; it is escaped; and every malformed shape
  //      is refused by name. The exact pin is LAST. These run on a stand-in for 43a's page, because the
  //      check reads the constant's own mirror file.
  const REAL_FILE = `${MIRROR_PREFIX}43a.md`;
  const realLines = readFileSync(join(ROOT, REAL_FILE), "utf8").split(/\r?\n/);
  const REAL_TEXT = "Remarks on steiner minimal trees";
  const OTHER_TEXT = "A new bound for the steiner ratio";
  // Positive controls: each fixture's premise holds in the real file before anything is asserted.
  assert.ok(referenceEntryLine(REAL_FILE, "GH1976")?.includes(REAL_TEXT), "positive control: GH1976's own line carries its entry text");
  assert.ok(referenceEntryLine(REAL_FILE, "DH1983")?.includes(OTHER_TEXT), "positive control: DH1983's own line carries its entry text");
  assert.ok(referenceEntryLine(REAL_FILE, "CH1978") !== null && !referenceEntryLine(REAL_FILE, "CH1978").includes(REAL_TEXT) && realLines.some((l) => l.includes(REAL_TEXT)),
    "positive control: GH1976's text is in the file but NOT on CH1978's line, so the elsewhere fixture tests what it says");
  assert.equal(referenceEntryLine(REAL_FILE, "NOKEY1"), null, "positive control: a key with no bold line in the file finds no line");
  assert.equal(referenceEntryLine(REAL_FILE, "GH1976".slice(0, 4)), null, "a key that is only a PREFIX of a real key (GH19) must find no line");
  // Uniqueness (review r2, finding 1): no real mirror file repeats a key, so a temporary mirror does,
  // with the quote on the FIRST of the two lines, where a first-match regression would find it.
  const dupRoot = mkdtempSync(join(tmpdir(), "refnote-dup-"));
  try {
    mkdirSync(join(dupRoot, MIRROR_PREFIX), { recursive: true });
    writeFileSync(join(dupRoot, MIRROR_PREFIX, "91z.md"), `## References\n\n- **[DUP1]** Quoted title.\n- **[DUP1]** Another title.\n- **[ONE1]** Quoted title.\n`);
    assert.ok(referenceEntryLine(`${MIRROR_PREFIX}91z.md`, "ONE1", dupRoot)?.includes("Quoted title"), "positive control: the temporary mirror is read, and a single key there finds its line");
    assert.equal(referenceEntryLine(`${MIRROR_PREFIX}91z.md`, "DUP1", dupRoot), null, "a key carried by TWO lines must find no line, even when the first of them holds the quote");
    // PLAIN entry lines (2026-10-14 evening): most of the mirror writes a reference as `- [Key] …`, not
    // `- **[Key]** …`. An entry is a line in the ONE References section; the same key in a table cell, in
    // a sentence, or opening a comment bullet ABOVE that section (3a.md's "- [K2026] generalizes …", review
    // r1 on c5a5dd2) is a citation of it, not the entry. MEANING FIRST: the section rule, then the shapes.
    writeFileSync(join(dupRoot, MIRROR_PREFIX, "92z.md"), [
      "## Bounds",
      "| $x \\le 1$ | [PLN1] | a table row citing it |",
      "## Additional comments",
      "- [PLN1] also generalizes [PLN2] in a comment bullet.",
      "- [CMT1] opens a comment bullet and has no entry anywhere.",
      "* [CMT2] opens a STAR comment bullet and has no entry anywhere.",
      "- Progress came via [PLN1] and [PLN2].",
      "- Compare the list form - [PLN1] used mid-line.",
      "## References",
      "- [PLN1] Ann Author, Jean Name, *Quoted title*, J. **1** (2022).",
      "- [PDUP] First, *One*.",
      "- [PDUP] Second, *Two*.",
      "- [PLN11] Other Author, *Longer key*.",
      "- [SOLO11] Only a longer key, *Solo*.",
      " - [IND1] One-space indented entry, *Indented*.",
      "- [IDUP] Unindented, *A*.",
      "  - [IDUP] Indented duplicate, *B*.",
      "- [MIX1] Plain form.",
      "- **[MIX1]** Bold form.",
      "* [STAR1] Star-bulleted entry, *Star form*.",
      "- [DOT1]. Key then a full stop, *Dot form*.",
      "- [LNK1](https://example.org) a link label, not an entry.",
      "* [SDUP] Star first, *One*.",
      "- [SDUP] Dash second, *Two*.",
      "## Contribution notes",
      "* [LATE1] A star entry under a later heading is outside the section.",
      "## Later section",
      "- [AFTER1] A bullet after the References section ends.",
      "",
    ].join("\n"));
    const PLAIN = `${MIRROR_PREFIX}92z.md`;
    assert.equal(referenceEntryLine(PLAIN, "CMT1", dupRoot), null, "a comment bullet OUTSIDE the References section that opens with a key must never be returned as its entry");
    assert.equal(referenceEntryLine(PLAIN, "AFTER1", dupRoot), null, "a bullet after the References section has ended is not an entry");
    assert.ok(referenceEntryLine(PLAIN, "PLN1", dupRoot)?.startsWith("- [PLN1] Ann Author, Jean Name"), "a plain `- [Key] ` entry line must be found, and it must be the entry, not the table row, the sentence or the comment bullet citing it");
    assert.equal(referenceEntryLine(PLAIN, "PDUP", dupRoot), null, "a key carried by TWO plain entry lines must find no line");
    assert.equal(referenceEntryLine(PLAIN, "IDUP", dupRoot), null, "an entry plus an INDENTED duplicate is two entries, so no line");
    assert.ok(referenceEntryLine(PLAIN, "IND1", dupRoot)?.includes("Indented"), "an indented plain entry line inside the section is found");
    assert.equal(referenceEntryLine(PLAIN, "PLN2", dupRoot), null, "a key cited only in comments has no entry line");
    assert.equal(referenceEntryLine(PLAIN, "MIX1", dupRoot), null, "a key with one plain and one bold entry line is two lines, so no line");
    assert.equal(referenceEntryLine(PLAIN, "SOLO1", dupRoot), null, "a key that is only a PREFIX of exactly one longer key (SOLO1 of SOLO11) must find no line");
    assert.ok(referenceEntryLine(PLAIN, "PLN11", dupRoot)?.includes("Longer key"), "positive control: a longer key sharing a prefix finds its own line");
    // A-121 part 1 (2026-12-07): the plain entry is one rule, a list marker `-` or `*` then the key as the
    // bullet's first token (plainEntryKey), so 19a/22c/25a's `* [K] …` and 22b's `- [K]. …` are found.
    // MEANING FIRST: a star entry is found; a star bullet in the comments or under a later heading is not
    // an entry; one key written once with each marker is two entries; a link label is never an entry.
    assert.ok(referenceEntryLine(PLAIN, "STAR1", dupRoot)?.includes("Star form"), "a `* [Key] ` entry line inside the References section must be found (22c's [PP2014], 19a's [E1956])");
    assert.ok(referenceEntryLine(PLAIN, "DOT1", dupRoot)?.includes("Dot form"), "a `- [Key]. ` entry line (22b's [KlotzGPT2026]) must be found");
    assert.equal(referenceEntryLine(PLAIN, "CMT2", dupRoot), null, "a STAR comment bullet OUTSIDE the References section that opens with a key is never its entry");
    assert.equal(referenceEntryLine(PLAIN, "LATE1", dupRoot), null, "a star bullet under a later heading (21a's and 89c's Contribution notes) is outside the section, so no line");
    assert.equal(referenceEntryLine(PLAIN, "SDUP", dupRoot), null, "a key with one star and one dash entry line is two entries, so no line");
    assert.equal(referenceEntryLine(PLAIN, "LNK1", dupRoot), null, "a bullet opening with a markdown link label `[Key](url)` is not an entry");
    assert.equal(plainEntryKey("* [K1] text"), "K1", "pin: star form");
    assert.equal(plainEntryKey("  - [K2]. text"), "K2", "pin: indented dash form with a full stop");
    assert.equal(plainEntryKey("- [K3]"), "K3", "pin: a key that ends the line");
    assert.equal(plainEntryKey("- [K4](https://x)"), null, "pin: link label refused");
    assert.equal(plainEntryKey("- [K5][1]"), null, "pin: reference-style link refused");
    assert.equal(plainEntryKey("- **[K6]** bold"), null, "pin: the bold form is the caller's, not this rule's");
    assert.equal(plainEntryKey("*[K7] no space"), null, "pin: a marker with no space is not a bullet");
    // A-99 (2026-11-07): what a bound row cites, and where the reader can go from it. MEANING FIRST —
    // every cited key is listed (no first-key-only credit), each link is called upstream's, never "the
    // paper", and the three no-link cases say so in words — then the parsing shapes, then one exact pin.
    writeFileSync(join(dupRoot, MIRROR_PREFIX, "93z.md"), [
      "## Bounds",
      "| $x \\le 2$ | [AB1], [[CD2](#CD2)] | two works cited |",
      "## References",
      "- [AB1] A. Author, *Title*. [arXiv:2011.13266](https://arxiv.org/abs/2011.13266), DOI: [10.1/x](https://doi.org/10.1/x).",
      "- [CD2] C. Dee, *Code*. Available at https://github.com/cd/repo. Also https://github.com/cd/repo",
      "- [NL3] N. Link, *No link*. J. **3** (2000). DOI: 10.1007/BF0.",
      "- [JS4] J. S., [click](javascript:alert(1)) and [$x$](https://example.org/tex).",
      "",
    ].join("\n"));
    const CITE = `${MIRROR_PREFIX}93z.md`;
    const twoCited = citedHtml(CITE, "| $x \\le 2$ | [AB1], [[CD2](#CD2)] | two works cited |", dupRoot);
    assert.ok(twoCited.includes(">[AB1]</a>") && twoCited.includes(">[CD2]</a>"), "a cell citing two works must list BOTH keys, never credit the bound to the first");
    assert.ok(twoCited.startsWith(`<span class="refs">Cited in this row: `), "the line must say these are what the row cites, not which work proves the bound");
    assert.ok(!/paper/i.test(twoCited), "a link must never be called the paper: an entry can link code, an index or a preprint");
    assert.ok(twoCited.includes("whose entry in upstream&#39;s reference list links to"), "each web link must be attributed to upstream's entry");
    assert.ok(twoCited.includes(`href="${mirrorLineHref(CITE, 4)}">[AB1]</a>`), "a key must link to its own entry line in the mirrored file (line 4 here)");
    assert.ok(citedHtml(CITE, "| 1 | [NL3] | x |", dupRoot).includes("gives no web link"), "an entry whose DOI has no URL must say it gives no web link");
    const noEntry = citedHtml(CITE, "| 1 | [ZZ9] | x |", dupRoot);
    assert.ok(noEntry.includes("[ZZ9], which we could not match to exactly one entry") && !noEntry.includes("<a "), "a key we cannot match must say it is OUR matching that failed, unlinked (Codex r1 finding 1)");
    assert.ok(!/has no (single )?entry/.test(noEntry), "never claim upstream lacks an entry: the rule reads only the References section's bullet forms");
    assert.equal(citedHtml(CITE, "| 1 | Trivial | x |", dupRoot), `<span class="refs">We read no reference key in this row&#39;s reference column.</span>`, "a cell with no key says what WE read, and only about the reference column (Codex r1 finding 3)");
    // A-121: a row with no leading pipe (22c.md's shape) cites from its SECOND column, not its third.
    assert.deepEqual(citedKeys("$32.7429345$ | [PP2014] | Numerical trefoil [NOTAKEY]"), ["PP2014"], "a row with no leading pipe must read its reference column, not its comment column (A-121)");
    assert.deepEqual(citedKeys("| a | [certificate](https://example.org/c.json) | n |"), [], "a markdown link label is not a key (16a, Codex r1 finding 2)");
    assert.deepEqual(citedKeys("| a | [[CD2](#CD2)], [certificate](https://x.org/c) | n |"), ["CD2"], "the anchor form [[K](#K)] stays a key beside a real link label");
    assert.deepEqual(entryLinks("DOI: [10.1016/S0012-365X(02)00833-6](https://doi.org/10.1016/S0012-365X(02)00833-6)"), [{ label: "10.1016/S0012-365X(02)00833-6", href: "https://doi.org/10.1016/S0012-365X(02)00833-6" }], "a URL with balanced parentheses is kept whole (28a HR2003, Codex r1 finding 4)");
    assert.deepEqual(entryLinks("Available at https://doi.org/10.1016/S0(00)1-6."), [{ label: "https://doi.org/10.1016/S0(00)1-6", href: "https://doi.org/10.1016/S0(00)1-6" }], "a bare URL with balanced parentheses is kept whole and loses its trailing period");
    // Parsing shapes.
    assert.deepEqual(citedKeys("| a | <a href=\"#BDM2007\">[BDM2007]</a> <a href=\"#Leh1933\">[Leh1933]</a> | n |"), ["BDM2007", "Leh1933"], "the HTML-anchor form yields its keys");
    assert.deepEqual(citedKeys("| a | [arXiv:2011.13266](https://x) [K1] | n |"), ["K1"], "a markdown link label is not a key");
    assert.deepEqual(citedKeys("| $\\|f\\|$ | [K1] | n |"), ["K1"], "an escaped pipe in the value cell must not shift the reference column");
    assert.deepEqual(citedKeys("| a | [K1], [K1] | n |"), ["K1"], "a key cited twice is listed once");
    assert.deepEqual(entryLinks(referenceEntry(CITE, "CD2", dupRoot).text), [{ label: "https://github.com/cd/repo", href: "https://github.com/cd/repo" }], "a bare URL loses its trailing period, and a repeated href is shown once");
    assert.deepEqual(entryLinks(referenceEntry(CITE, "JS4", dupRoot).text), [{ label: "https://example.org/tex", href: "https://example.org/tex" }], "a non-http link is dropped, and a label carrying TeX shows its href instead");
    assert.ok(citedHtml(CITE, "| 1 | [JS4] | x |", dupRoot).indexOf("javascript:") < 0, "no javascript: href may reach the page");
    assert.deepEqual(entryLinks("[PDF at commit `adc7f124`](https://x.org/a.pdf)"), [{ label: "PDF at commit adc7f124", href: "https://x.org/a.pdf" }], "markdown backticks in a label are dropped, so the page shows no stray code marks");
    // Exact pin LAST.
    assert.equal(citedHtml(CITE, "| 1 | [AB1] | x |", dupRoot), `<span class="refs">Cited in this row: <a href="${mirrorLineHref(CITE, 4)}">[AB1]</a>, whose entry in upstream&#39;s reference list links to <a href="https://arxiv.org/abs/2011.13266">arXiv:2011.13266</a>, <a href="https://doi.org/10.1/x">10.1/x</a>.</span>`, "exact emitted line for one linked key");
    writeFileSync(join(dupRoot, MIRROR_PREFIX, "94z.md"), "- [NH1] An entry in a file with no References heading.\n");
    writeFileSync(join(dupRoot, MIRROR_PREFIX, "95z.md"), "## References\n- [TH1] First.\n## References\n- [TH2] Second.\n");
    assert.equal(referenceEntryLine(`${MIRROR_PREFIX}94z.md`, "NH1", dupRoot), null, "a file with no References heading finds no line");
    assert.equal(referenceEntryLine(`${MIRROR_PREFIX}95z.md`, "TH1", dupRoot), null, "a file with two References headings finds no line");
  } finally { rmSync(dupRoot, { recursive: true, force: true }); }
  // The real case that motivated it: 20c's KL2022 entry is a plain line.
  assert.ok(referenceEntryLine(`${MIRROR_PREFIX}20c.md`, "KL2022")?.includes("Jean Lehec"), "20c's plain KL2022 entry line must be found, carrying the mirror's author text");
  const row43 = { ...row, id: "43a" };
  const rnBase = { ...claimStore.audits[0], constant: "43a", rowFile: REAL_FILE };
  const rnShown = { ...rnBase, id: "T-RN1", citedRef: "GH1976", referenceNoteEntryText: REAL_TEXT,
    referenceNote: `The paper prints the title as Alpha; the table's reference entry gives it as ${REAL_TEXT}` };
  const rnOther = { ...rnBase, id: "T-RN3", citedRef: "DH1983", referenceNoteEntryText: OTHER_TEXT,
    referenceNote: `The paper prints the title as Gamma; the table's reference entry gives it as ${OTHER_TEXT}` };
  const rnElsewhere = { ...rnBase, id: "T-RN2", citedRef: "CH1978", referenceNoteEntryText: REAL_TEXT,
    referenceNote: `The paper prints the title as Beta; the table's reference entry gives it as ${REAL_TEXT}` };
  const rnNoKey = { ...rnBase, id: "T-RN4", citedRef: "NOKEY1", referenceNoteEntryText: "steiner",
    referenceNote: "The paper prints the title as Delta; the table's reference entry gives it as steiner" };
  const rnAll = [rnShown, rnOther, rnElsewhere, rnNoKey];
  for (const a of rnAll) assert.ok(usableAudit(a), `positive control: ${a.id} is a well-formed entry`);
  const rnLis = [...renderPage(row43, "abc1234def", { audits: [...claimStore.audits.map((a) => ({ ...a, constant: "43a" })), ...rnAll], corpus: { citedRows: 999 } })
    .matchAll(/<li>[\s\S]*?<\/li>/g)].map((m) => m[0]);
  const rnLine = (ref) => rnLis.filter((l) => l.includes(`[${ref}]`));
  for (const a of rnAll) assert.equal(rnLine(a.citedRef).length, 1, `positive control: ${a.id} renders as exactly one line`);
  for (const a of [rnShown, rnOther]) assert.ok(rnLine(a.citedRef)[0].includes(esc(a.referenceNote)), `${a.id}: a note whose text stands on its own reference line must be printed on its own entry's line`);
  // WITHHELD before any count: with withholding weakened, these notes print and a count would trip first,
  // naming the wrong property (red-arm M1, 2026-10-10).
  assert.ok(!rnLine("CH1978")[0].includes("About the reference itself") && !rnLis.some((l) => l.includes("Beta")),
    "a note whose quoted text survives ELSEWHERE in the file but not on its own reference line must be WITHHELD, because 'the entry gives' would not be true of that entry");
  assert.ok(!rnLine("NOKEY1")[0].includes("About the reference itself") && !rnLis.some((l) => l.includes("Delta")),
    "a note whose key has no reference line in the file must be WITHHELD");
  // Attachment: each printed note's own text is on its own line and on NO other line (review r1, finding 2).
  for (const a of [rnShown, rnOther]) {
    const own = esc(a.referenceNote);
    assert.equal(rnLis.filter((l) => l.includes(own)).length, 1, `${a.id}'s note must appear on exactly one line`);
    assert.ok(rnLine(a.citedRef)[0].includes(own), `${a.id}'s note must be on ITS line, not another entry's`);
  }
  assert.equal(rnLis.filter((l) => l.includes("About the reference itself")).length, 2, "exactly the two printed notes carry the label");
  assert.ok(rnLine("GH1976")[0].indexOf("About the reference itself") > rnLine("GH1976")[0].indexOf(">source link<"), "the reference note follows the verdict and its source link, so it is never read as the verdict");
  const rnHostile = renderPage(row43, "abc1234def", { audits: [{ ...rnShown, referenceNote: `<b>x</b> ${REAL_TEXT}` }], corpus: { citedRows: 999 } });
  assert.ok(rnHostile.includes(`&lt;b&gt;x&lt;/b&gt; ${REAL_TEXT}`) && !rnHostile.includes("<b>x</b>"), "a hostile referenceNote must reach the page escaped, never as markup");
  for (const [bad, why] of [
    [{ referenceNoteEntryText: undefined }, "a referenceNote with no entry text"],
    [{ referenceNote: undefined }, "an entry text with no referenceNote"],
    [{ referenceNote: "The paper prints Alpha; the entry gives something else" }, "a sentence that does not contain the entry text"],
    [{ verdict: "UNREACHABLE" }, "a reference note on an entry whose source was not read"],
    [{ rowFile: `${MIRROR_PREFIX}54a.md` }, "a reference note whose rowFile is another constant's file"],
    [{ rowFile: `${MIRROR_PREFIX}no-such-file.md`, constant: "no-such-file" }, "a reference note with no mirror file to check"],
    [{ rowFile: undefined }, "a reference note with no rowFile"],
    [{ referenceNote: `${rnShown.referenceNote}.` }, "a referenceNote ending in a full stop"],
    [{ referenceNote: `${rnShown.referenceNote} at most C^{d}` }, "a referenceNote carrying TeX-style markup"],
    [{ referenceNote: "  ", referenceNoteEntryText: "  " }, "a blank referenceNote and entry text"],
    // Review r2, finding 2: the entry text alone blank, inside an otherwise valid sentence, so only the
    // entry-text guard can refuse it.
    [{ referenceNoteEntryText: "" }, "an empty entry text beside a valid sentence"],
    [{ referenceNote: `The paper prints the title as Alpha;  the table's reference entry gives it as ${REAL_TEXT}`, referenceNoteEntryText: "  " }, "a whitespace-only entry text contained in a valid sentence"],
  ]) {
    const entry = { ...rnShown, ...bad };
    assert.ok(!usableAudit(entry), `${why} must be refused, not rendered`);
    const dropped = droppedAudits({ audits: [entry] });
    assert.ok(dropped.length === 1 && dropped[0].at === "T-RN1" && /referenceNote/.test(dropped[0].why),
      `${why} must be NAMED, with its own entry and the referenceNote reason, by the render-side refusal: ${JSON.stringify(dropped)}`);
  }
  // Exact pin, LAST, so a mutation names the property above that it broke before this reports a diff.
  assert.ok(rnLine("GH1976")[0].includes(`<span class="refnote">About the reference itself, not the bound: ${esc(rnShown.referenceNote)}.</span> <span class="sel">`),
    "the reference note's exact shape");
  // A-65 (2026-10-08): a source that is a HEADING in the mirror. The line is found at render time from
  // the stored heading text, against the real mirror file, so no line number is written here either.
  // THE STORED ENTRIES THEMSELVES are checked here (review r1, finding 2): a store edit that breaks a
  // heading fails this selftest as well as --check, and a legitimate re-point keeps it green, because the
  // fixtures below are taken from the store rather than typed.
  const realHeadings = JSON.parse(readFileSync(DEFAULT_AUDIT_STORE, "utf8")).audits.filter((a) => a && a.sourceHeading !== undefined);
  assert.ok(realHeadings.length >= 1, "positive control: the store holds at least one heading source (A-47-0023, 10c)");
  for (const a of realHeadings) {
    assert.ok(usableAudit(a), `stored heading source ${a.id} must pass: its heading must be exactly one line of ${a.sourceFile}`);
    const n = headingLine(a.sourceFile, a.sourceHeading);
    assert.equal(readFileSync(join(ROOT, a.sourceFile), "utf8").split(/\r?\n/)[n - 1].trim(), a.sourceHeading.trim(), `the line found for ${a.id} IS its heading`);
  }
  const real = realHeadings[0];
  const H_FILE = real.sourceFile;
  const H_TEXT = real.sourceHeading;
  const hLine = headingLine(H_FILE, H_TEXT);
  const hEntry = { ...claimStore.audits[3], sourceFile: H_FILE, sourceHeading: H_TEXT, sourceHeadingReader: real.sourceHeadingReader, sourceRead: "recomputed" };
  assert.ok(usableAudit(hEntry), "positive control: a complete heading source passes");
  // The path read must be the path published (review r1, finding 1): aliases that Windows would read as
  // the same file are refused, with the real file and heading proven to pass just above.
  for (const alias of [H_FILE.replace(/\/([^/]+)\.md$/, (_, stem) => `/${stem.toUpperCase()}.md`), H_FILE.replace(/\/([^/]+)$/, "/.\\$1"), H_FILE.replace(/\/([^/]+)$/, "/./$1")]) {
    assert.notEqual(alias, H_FILE, `the alias fixture must differ from the real path (${alias})`);
    assert.equal(headingLine(alias, H_TEXT), null, `a path alias must not be read: ${alias}`);
    assert.equal(mirrorHas(alias, real.rowLine, real.rowText), false, `mirrorHas must not read a path alias either: ${alias}`);
  }
  assert.equal(mirrorHas(real.rowFile, real.rowLine, real.rowText), true, "positive control: mirrorHas still reads the canonical row path");
  // A stored source carries no fragment, on any host (reviews r1 to r3). The spellings below are the ones
  // the earlier matcher forms missed or nearly missed; the rule refuses them without recognising any.
  const lineLinked = { ...claimStore.audits[3], source: `${REPO}/blob/main/${H_FILE}#L281` };
  assert.ok(!usableAudit(lineLinked), "a stored #L line link must be refused");
  const droppedLine = droppedAudits({ audits: [lineLinked] });
  assert.ok(droppedLine.length === 1 && /source carries a fragment/.test(droppedLine[0].why), `a stored fragment must be NAMED: ${JSON.stringify(droppedLine)}`);
  for (const variant of [`${REPO}/blob/main/${H_FILE}?plain=1#L281`, `https://GITHUB.COM/u00dxk2/bounds-ledger/blob/main/${H_FILE}#L281`,
    `https://github.com/%75%30%30dxk2/bounds-ledger/blob/main/${H_FILE}?plain=1#L281`, `https://www.github.com/u00dxk2/bounds-ledger/blob/main/${H_FILE}#L281`,
    "https://example.invalid/paper#L5", "https://example.invalid/paper.pdf#page=3", "https://example.invalid/paper#"]) {
    assert.ok(!usableAudit({ ...claimStore.audits[3], source: variant }), `a stored source with a fragment must be refused, whatever the host: ${variant}`);
  }
  assert.ok(usableAudit({ ...claimStore.audits[3], source: `${REPO}/blob/main/${H_FILE}` }), "positive control: a link into this repository with no fragment passes");
  assert.ok(usableAudit({ ...claimStore.audits[3], source: "https://example.invalid/paper?x=1" }), "positive control: a query string is not a fragment");
  const hHtml = auditBlock(hEntry.constant, { audits: [hEntry] });
  assert.ok(hHtml.includes(`10c.md?plain=1#L${hLine}">`), "the source link must land on the heading's line in the code view");
  assert.ok(hHtml.includes(`, at the heading &ldquo;${esc(real.sourceHeadingReader)}&rdquo;`), "the heading must be named in plain words beside the link");
  assert.ok(!hHtml.includes(esc(safeUrl(hEntry.source))), "a heading source must not also link the stored source URL");
  for (const [bad, why] of [[{ sourceHeading: "## Certificate for the $9/\\sqrt{17}$ lower bound" }, "a heading absent from the mirror"],
    [{ sourceHeadingReader: undefined }, "a heading with no reader text"], [{ sourceHeading: undefined }, "reader text with no heading"],
    [{ sourceFile: "ledger/teorth-optimizationproblems/constants/10b.md" }, "a heading looked for in the wrong file"],
    [{ sourceHeadingReader: "Certificate for the $7/\\sqrt{17}$ lower bound" }, "reader text carrying TeX"],
    [{ sourceHeadingReader: "Certificate for the $7$ bound" }, "reader text carrying a dollar sign"], [{ sourceHeadingReader: " " }, "blank reader text"]]) {
    const entry = { ...hEntry, ...bad };
    assert.ok(!usableAudit(entry), `${why} must be refused, not rendered`);
    const dropped = droppedAudits({ audits: [entry] });
    assert.ok(dropped.length === 1 && /sourceHeading/.test(dropped[0].why), `${why} must be NAMED by the render-side refusal: ${JSON.stringify(dropped)}`);
  }
  const hRoot = mkdtempSync(join(tmpdir(), "a65-"));
  try {
    mkdirSync(join(hRoot, MIRROR_PREFIX), { recursive: true });
    writeFileSync(join(hRoot, MIRROR_PREFIX, "96z.md"), "# X\r\n\r\n## Certificate A\r\n\r\ntext\r\n## Certificate A\r\n## Certificate B\r\n");
    const xf = `${MIRROR_PREFIX}96z.md`;
    assert.equal(headingLine(xf, "## Certificate B", hRoot), 7, "positive control: a unique heading is found at its line, CRLF or not");
    assert.equal(headingLine(xf, "## Certificate A", hRoot), null, "a heading that appears twice must not be linked to either line");
    assert.equal(headingLine(xf, "## Certificate C", hRoot), null, "an absent heading has no line");
    assert.equal(headingLine(xf, "text", hRoot), null, "a line that is not a heading is not a heading source");
    // Confinement, with the heading PRESENT outside the mirror, so the prefix rule is the only thing
    // that can refuse it (review r1, finding 3: README lacked the heading, so the old case passed anyway).
    mkdirSync(join(hRoot, "other"), { recursive: true });
    writeFileSync(join(hRoot, "other", "y.md"), "## Certificate B\n");
    writeFileSync(join(hRoot, "ledger", "teorth-optimizationproblems", "y.md"), "## Certificate B\n");
    assert.equal(headingLine("other/y.md", "## Certificate B", hRoot), null, "a file outside the mirror is never read, even when it holds the heading");
    assert.equal(headingLine(`${MIRROR_PREFIX}../y.md`, "## Certificate B", hRoot), null, "a path climbing out of the mirror is never read, even when its target holds the heading");
  } finally { rmSync(hRoot, { recursive: true, force: true }); }
  for (const n of [1, 3, 4, 5, 7, 8]) assert.ok(usableAudit(fixture(n)), `positive control: well-formed fixture RC${n} passes`);
  // Exact pins, LAST.
  assert.ok(hHtml.includes(`<a href="https://github.com/u00dxk2/bounds-ledger/blob/main/${H_FILE}?plain=1#L${hLine}">source link</a>, at the heading &ldquo;${esc(real.sourceHeadingReader)}&rdquo; (recomputed). `),
    "exact pin on the heading-source sentence");
  assert.ok(claimLi(1)[0].includes("&mdash; the claim we checked: that RC1 proves the bound 5.555555. What we read supports it. This verdict does not cover later work by others. <a href=\"https://example.invalid/c1\">source link</a> (read in the body)."),
    "exact pin on the named-claim sentence");
  assert.ok(claimLi(7)[0].includes("&mdash; the claim we checked: that RC7 reports 6.5 in bits. Only a preprint was reached, and it prints 6.5 in nats. This verdict does not cover the published edition. <a href=\"https://example.invalid/c7\">source link</a>."),
    "exact pin on a named UNRESOLVED claim with its own result and exclusion");

  // (c) MEANING: the source is a real anchor pointing at the stored URL — a span containing the
  //     text would satisfy a substring check while giving the reader nothing to click.
  assert.match(audited, /<a href="https:\/\/example\.invalid\/p1">source link<\/a>/,
    "each audited row must link its source as an anchor whose href IS that source");

  // (c2) WHICH ROW EACH VERDICT JUDGES, relative to the rows shown (2026-10-01 cold walk, finding 1).
  //      The fixture pins "| 2.5 |" and "| 1.5 |", so T-1's row is NOT shown. MEANING first.
  const rel = (h) => [...h.matchAll(/<span class="rel">([^<]*)<\/span>/g)].map((m) => m[1]);
  assert.deepEqual(rel(audited), ["Another row, not one shown above:"],
    "a verdict on a row the reader is not looking at must say so, and only the bound row gets a phrase (T-2 is a reference entry)");
  //      The SHOWN case, with the audited row pinned as the upper bound. This is the case that proves
  //      the pinned rows reach isShownRow: pass it anything else and this fails.
  const shownClaims = [{ ...claims[0], expect: "| $5.555555$ | [REF1] | x |" }, claims[1]];
  const [shownRow] = buildRows(shownClaims, { withDates: false, reports: [] });
  const shownPage = renderPage(shownRow, "abc1234def", store);
  assert.deepEqual(rel(shownPage), ["The row shown above:"], "a verdict on the row shown must say it is that row");
  //      The same, when the audited row is the LOWER pin (review gap: only the upper match was tested).
  const lowerClaims = [claims[0], { ...claims[1], expect: "| $5.555555$ | [REF1] | x |" }];
  const [lowerRow] = buildRows(lowerClaims, { withDates: false, reports: [] });
  assert.deepEqual(rel(renderPage(lowerRow, "abc1234def", store)), ["The row shown above:"], "a verdict on the shown LOWER row must say it is that row");
  //      DEFECTIVE's link must not claim which copy was read either (review gap: the fixture lacked it).
  const defPage = renderPage(row, "abc1234def", { audits: [{ ...store.audits[0], verdict: "DEFECTIVE" }], corpus: { citedRows: 999 } });
  assert.ok(defPage.includes("does NOT support the claim we checked"), "positive control: the DEFECTIVE verdict rendered");
  assert.ok(!/>the source we read</.test(defPage), "a DEFECTIVE verdict's link must not claim which copy was read");
  //      Review R2: a row crediting its bound to someone else, citing the key only in its comment, must not
  //      read "bound row <value> citing [KEY]".
  const commentPage = renderPage(row, "abc1234def", { audits: [{ ...store.audits[0], citedRef: "DMP2019", ...pinId("| $\\infty$ | Trivial | best estimate [DMP2019] |") }], corpus: { citedRows: 999 } });
  assert.ok(commentPage.includes("whose comment cites"), "a comment-cited key must be said to be cited in the comment");
  //      Review round 2: a key in BOTH the credit cell and the comment is credited, so "citing", never
  //      "whose comment cites"; a key found in neither (here only inside the VALUE cell) is placed nowhere.
  const bothPage = renderPage(row, "abc1234def", { audits: [{ ...store.audits[0], ...pinId("| $5.555555$ | [REF1] | see also [REF1] |") }], corpus: { citedRows: 999 } });
  assert.ok(bothPage.includes("Another row") && !bothPage.includes("whose comment cites"), "a credited key also named in the comment is still credited");
  assert.match(bothPage, /<\/code> citing <code/, "positive control: the credited form says citing");
  const nowherePage = renderPage(row, "abc1234def", { audits: [{ ...store.audits[0], ...pinId("| $[REF1]$ | Trivial | x |") }], corpus: { citedRows: 999 } });
  assert.ok(nowherePage.includes("audited against") && !/<\/code> citing <code/.test(nowherePage) && !nowherePage.includes("whose comment cites"),
    "a key the row places nowhere gets the claim-free form, neither credited nor comment-cited");
  assert.ok(!/<\/code>[^<]*<a [^>]*>line [^<]*<\/a> citing /.test(commentPage) && !/<\/code> citing <code/.test(commentPage), "and the value must not be said to be credited to it");
  //      A STALE row gets no phrase: we cannot prove what the row at that line is today.
  const stalePage = renderPage(row, "abc1234def", { audits: [{ ...store.audits[0], inMirror: false }], corpus: { citedRows: 999 } });
  assert.ok(stalePage.includes("earlier version of the table"), "positive control: the stale verdict rendered");
  assert.ok(!/was read against its cited source/.test(stalePage), "a stale read verdict must not say the cited source itself was read (R5-3b)");
  assert.deepEqual(rel(stalePage), [], "a stale verdict must not be placed relative to the rows shown");

  // (c3) "upstream source" opens the RENDERED GitHub page, never raw markdown (cold walk, finding 2):
  //      on a phone the raw file rendered at about 4px and its paper links could not be tapped.
  const rawClaims = claims.map((c) => ({ ...c, url: "https://raw.githubusercontent.com/teorth/optimizationproblems/main/constants/9z.md" }));
  const [rawRow] = buildRows(rawClaims, { withDates: false, reports: [] });
  const rawPage = renderPage(rawRow, "abc1234def");
  assert.match(rawPage, /<a href="https:\/\/github\.com\/teorth\/optimizationproblems\/blob\/main\/constants\/9z\.md">upstream source<\/a>/,
    "upstream source must link the rendered GitHub page");
  assert.ok(!rawPage.includes("raw.githubusercontent.com"), "no raw.githubusercontent.com link may survive on a constant page");

  // (c4) F-2 rotation 9 (2026-10-12): an observed-change label links upstream's history of the file
  //      at the mirrored sha, through renderPage so the CALL SITE is what is tested. Meaning first,
  //      exact markup last. The label is esc()'d on this page, so a link built inside whenLabel()
  //      would print as literal text: the `&lt;a` guard is that half.
  const histSha = "e70b4a45ae3a6218785088591e26521c20cfd49f";
  const histRow = { ...rawRow, upperChanged: "2026-09-26", upperKind: "expression", lowerChanged: "2026-07-24", lowerKind: "first" };
  const histPage = renderPage(histRow, histSha);
  const histHref = `https://github.com/teorth/optimizationproblems/commits/${histSha}/constants/9z.md`;
  assert.ok(histPage.includes("bound cell edited 2026-09-26"), "positive control: the observed-change label must render");
  assert.ok(histPage.includes(`<a href="${histHref}"`), "an observed-change label must link upstream's history of the file at the mirrored sha");
  assert.ok(!histPage.includes("&lt;a"), "no link markup may print as literal text anywhere on the page");
  const histCite = (histPage.match(/<div class="cite"><strong>Cite this row<\/strong><code>([\s\S]*?)<\/code>/) || [])[1];
  assert.ok(histCite && histCite.includes("bound cell edited 2026-09-26") && !histCite.includes("<a") && !histCite.includes("&lt;a"),
    "the cite block must carry the dated label as plain text, with no link markup in it");
  assert.ok(histPage.includes('<span class="when">tracked since 2026-07-24 — no movement seen yet</span>'),
    "a first-pin label records no observed change and must stay unlinked and unchanged");
  assert.ok(!renderPage({ ...row, upperChanged: "2026-09-26", upperKind: "value" }, histSha).includes("/commits/"),
    "a URL that is not upstream's raw constants path must get no history link");
  // (c5) F-2 rotation 10 (2026-10-12): a shown bound cell reads an upstream citation anchor as its
  //      link text, display only; any other anchor shape stays verbatim. Meaning first, exact last.
  const anchorRow = { ...rawRow,
    upper: '| $10^{143}$ | <a href="#Bru2002">[Bru2002]</a> | x |',
    lower: '| $1$ | <a href="https://example.invalid/r">[Ext]</a> |' };
  const anchorPage = renderPage(anchorRow, histSha);
  const ddCells = [...anchorPage.matchAll(/<dd><code>([\s\S]*?)<\/code>/g)].map((m) => m[1]);
  assert.equal(ddCells.length, 2, "positive control: both shown bound cells must render");
  assert.ok(!ddCells[0].includes("&lt;a href") && ddCells[0].includes("[Bru2002]"),
    "a shown bound cell must read the anchor's link text, not its markup");
  assert.ok(ddCells[1].includes("&lt;a href=&quot;https://example.invalid/r&quot;&gt;[Ext]&lt;/a&gt;"),
    "an anchor of any other shape must stay verbatim");
  // Codex review r5 (b): the exact pinned row must stay reachable wherever the display differs.
  assert.ok(anchorPage.includes(`<details class="pin"><summary>exact pinned row</summary><code>${esc(anchorRow.upper)}</code></details>`),
    "a cell whose display differs from its pin must offer the exact pinned row");
  assert.equal((anchorPage.match(/<details class="pin">/g) || []).length, 1,
    "only a cell whose display differs carries the exact-row block (the verbatim lower cell must not)");
  // Codex review r5 (d): a MATCHING anchor on the LOWER side too.
  const lowAnchor = renderPage({ ...rawRow, lower: '| $1$ | <a href="#Low1">[Low1]</a> |' }, histSha);
  const lowCells = [...lowAnchor.matchAll(/<dd><code>([\s\S]*?)<\/code>/g)].map((m) => m[1]);
  assert.ok(lowCells.length === 2 && lowCells[1].includes("[Low1]") && !lowCells[1].includes("&lt;a href"),
    "a LOWER-bound cell must read a matching anchor as its link text too");
  // Codex review r6 (c): the LOWER cell's exact-row block, asserted inside its own <dd>.
  const lowDd = [...lowAnchor.matchAll(/<dd>[\s\S]*?<\/dd>/g)].map((m) => m[0]).filter((d) => d.includes("[Low1]"));
  assert.ok(lowDd.length === 1 && lowDd[0].includes(`<details class="pin"><summary>exact pinned row</summary><code>${esc('| $1$ | <a href="#Low1">[Low1]</a> |')}</code></details>`),
    "a LOWER-bound cell whose display differs must carry its own exact pinned row");
  assert.ok(anchorPage.includes(`<code>${esc(citation(anchorRow, histSha))}</code>`), "the cite block must be unchanged, byte for byte");
  assert.equal(ddCells[0], esc("| $10^{143}$ | [Bru2002] | x |"), "exact shown cell");

  // Codex review r1 finding 4: every observed kind, on the LOWER side too.
  for (const [k, word] of [["value", "value changed"], ["text", "text edited"], ["expression", "bound cell edited"]]) {
    const lowPage = renderPage({ ...histRow, upperKind: "first", upperChanged: "2026-07-24", lowerKind: k, lowerChanged: "2026-09-26" }, histSha);
    assert.ok(lowPage.includes(`${word} 2026-09-26`), `positive control: the lower ${k} label must render`);
    assert.ok(lowPage.includes(`<span class="when"><a href="${histHref}" title="upstream's history of this file, at the commit this ledger mirrors">${word} 2026-09-26`),
      `a LOWER-bound ${k} label must link upstream's history too`);
  }
  assert.ok(histPage.includes(`<span class="when"><a href="${histHref}" title="upstream's history of this file, at the commit this ledger mirrors">bound cell edited 2026-09-26</a></span>`),
    "exact markup of the linked label");

  // (d) MEANING: only http(s) is rendered. `javascript:` survives attribute escaping.
  const hostileUrl = renderPage(row, "abc1234def", { audits: [{ id: "T-J", constant: "9z", citedRef: "R", leg: "value-vs-source", verdict: "SOUND", source: "javascript:alert(1)" }], corpus: { citedRows: 999 } });
  assert.ok(!/javascript:/i.test(hostileUrl), "a javascript: source must never reach the published page");
  assert.ok(!hostileUrl.includes("Checked against material for its cited source"), "a row whose only source is unusable is dropped, not rendered link-less");
  assert.ok(!hostileUrl.includes('<ul class="audit">'), "no block under either heading");

  // (e) MEANING: hostile store text is escaped rather than interpolated as markup.
  const hostileStore = renderPage(row, "abc1234def", {
    audits: [{ id: "T-H", constant: "9z", citedRef: '<img src=x onerror=alert(1)>', leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/h", sourceRead: '<b>note</b>' }],
    corpus: { citedRows: 999 },
  });
  assert.ok(hostileStore.includes("Checked against material for its cited source"), "positive control: the hostile-store page DID render a block, so the absences below are real");
  assert.ok(!/<img src=x/.test(hostileStore), "a hostile citedRef reached the page as markup");
  assert.ok(!/<b>note<\/b>/.test(hostileStore), "a hostile sourceRead reached the page as markup");

  // (f) MEANING: a malformed entry must not take all 115 pages down with it.
  const withNull = renderPage(row, "abc1234def", { audits: [null, store.audits[0]], corpus: { citedRows: 999 } });
  assert.ok(withNull.includes("Checked against material for its cited source"), "a null entry beside a good one must not abort rendering");

  // (f2) A-53 (b), 2026-10-01: the renderer above stays robust, and the GENERATORS refuse instead.
  //      Meaning first, the count last, so each mutation names the property it broke.
  const goodEntry = store.audits[0];
  const staleEntry = { ...goodEntry, id: "T-ST", inMirror: false };
  const toDrop = { audits: [
    null,
    { ...goodEntry, id: "T-RP", source: "ledger/teorth-optimizationproblems/constants/10c.md#L281" },
    { ...goodEntry, id: "T-UV", verdict: "VERIFIED" },
    staleEntry,
    goodEntry,
  ] };
  const dropped = droppedAudits(toDrop);
  assert.ok(isStale(staleEntry) && !dropped.some((d) => d.at === "T-ST"),
    "a STALE entry renders as historical and must never trip the refusal — upstream drift would stop every render");
  assert.ok(!dropped.some((d) => d.at === goodEntry.id), "SILENT: a usable entry is never named");
  assert.ok(dropped.some((d) => d.at === "T-RP" && d.why === "source is not an http(s) URL"),
    "FIRES: the 2026-09-16 instance — a repository path as source — is named with its reason");
  assert.ok(dropped.some((d) => d.at === "T-UV" && /verdict is outside/.test(d.why)), "FIRES: an unknown verdict is named");
  assert.ok(dropped.some((d) => d.at === "audits[0]" && d.why === "not an object"), "FIRES: a null entry is named by position");
  assert.equal(dropped.length, 3, "exactly the three unusable entries, no more");
  const refusalDir = join(ROOT, "tmp", `a53-selftest-${process.pid}`);
  mkdirSync(refusalDir, { recursive: true });
  try {
    writeFileSync(join(refusalDir, "bad.json"), "{ not json");
    writeFileSync(join(refusalDir, "good.json"), JSON.stringify({ audits: [goodEntry, staleEntry] }));
    writeFileSync(join(refusalDir, "drops.json"), JSON.stringify({ audits: [goodEntry, { ...goodEntry, id: "T-RP", source: "ledger/96z.md" }] }));
    assert.ok(/did not parse/.test((auditStoreRefusal(join(refusalDir, "bad.json")) || [""])[0]),
      "an unparseable store refuses: every entry in it would vanish from every page");
    assert.ok(/^T-RP: source is not an http\(s\) URL$/.test((auditStoreRefusal(join(refusalDir, "drops.json")) || [""])[0]),
      "a store file holding a droppable entry refuses and names it");
    assert.equal(auditStoreRefusal(join(refusalDir, "good.json")), null, "SILENT: good and stale entries alone do not refuse");
    assert.ok(/absent/.test((auditStoreRefusal(join(refusalDir, "absent.json")) || [""])[0]),
      "an ABSENT store refuses: it would drop every entry from every page, and depth-audit.mjs refuses it too");
    writeFileSync(join(refusalDir, "nopage.json"), JSON.stringify({ audits: [goodEntry, { ...goodEntry, id: "T-PG", constant: "zz9" }] }));
    const noPage = auditStoreRefusal(join(refusalDir, "nopage.json"), new Set([goodEntry.constant]));
    assert.ok(noPage && noPage.includes('T-PG: constant "zz9" names no page'), "FIRES: a usable entry whose constant has no page is refused, not silently dropped");
    assert.ok(!noPage.some((l) => l.startsWith(`${goodEntry.id}:`)), "SILENT: an entry whose constant has a page is not named");
    // THE WIRING, not only the helper: main() itself must refuse a droppable store and write nothing.
    // Deleting its refuseDroppedAudits call makes this fail (it would compare pages and PASS).
    const before = process.exitCode;
    const errs = [];
    const origErr = console.error;
    console.error = (...a) => errs.push(a.join(" "));
    try { main({ check: true, storePath: join(refusalDir, "drops.json") }); } finally { console.error = origErr; }
    // The NAMING comes first: exit code 1 alone is also what a stale page produces, so it cannot tell
    // the refusal from staleness (red-armed 2026-10-01: with the call deleted and the pages stale, the
    // exit-code check still passed and only this one failed).
    assert.ok(errs.some((l) => l.includes("T-RP: source is not an http(s) URL")), "main() must refuse a droppable store and name the entry it refused");
    assert.equal(process.exitCode, 1, "…and exit 1");
    process.exitCode = before;
  } finally {
    rmSync(refusalDir, { recursive: true, force: true });
  }

  // (g) MEANING, and the one that keeps this honest: it must never read as coverage. The
  //     denominator is RENDERED FROM THE STORE (999 here, not the live corpus figure) and the not-checked
  //     disclaimer is present.
  assert.ok(audited.includes("999"), "the denominator must come from the store, not be hardcoded on the page");
  const liveCited = JSON.parse(readFileSync(join(ROOT, "continuity", "depth-audit.json"), "utf8")).meta?.corpus?.citedRows;
  assert.ok(Number.isSafeInteger(liveCited) && liveCited > 0 && liveCited !== 999, "positive control: the live cited-row figure is readable from the store and differs from the fixture");
  assert.ok(!audited.includes(String(liveCited)), "a fixture denominator of 999 must not render the LIVE figure — that would prove the number is baked in");
  assert.ok(audited.includes("2026-01-02"), "the denominator must carry the date it was measured, or it goes stale in silence");
  assert.ok(audited.includes("has NOT been checked"), "the block must say plainly that unlisted rows are unchecked");

  // (h) MEANING: populations are not conflated. The corpus figure counts cited BOUND ROWS, so a reference-entry
  //     check must be reported separately rather than folded into that ratio.
  assert.ok(/1 bound row\(s\) here/.test(audited), "bound rows are counted on their own against the bound-row denominator");
  assert.ok(/1 reference entry here was also checked/.test(audited), "a reference-entry check must be named as a different population");
  assert.ok(/ledger 2 row\(s\) drawn by position still match the current table/.test(audited), "the ledger-wide figure counts bound rows only (2 of the 3 fixtures), never every audit row");

  // (h2) THE EXTREME CASE, and the fixture above could not show it: a constant with a reference
  //      check and NO bound rows. The first version said "also checked ... not counted against
  //      that figure" while stating no figure at all, because both legs were always present in
  //      the fixture. Caught by reading the real 87a page, not the test.
  const refOnly = renderPage(row, "abc1234def", {
    audits: [{ id: "T-R", constant: "9z", citedRef: "R", leg: "citation-well-formed", verdict: "UNRESOLVED", source: "https://example.invalid/r" }],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(refOnly.includes("Checked against material for its cited source"), "positive control: the reference-only page renders a block");
  assert.ok(!/also checked/.test(refOnly), "with no bound rows there is no earlier figure for 'also' to refer back to");
  assert.ok(!/that figure/.test(refOnly), "a dangling 'that figure' points at a number the sentence never stated");
  assert.ok(/no bound row of this constant has been read against its source yet/.test(refOnly),
    "a reference-only constant must say plainly that none of its bound rows have been read");

  // (h3) EVERY VERDICT IS RENDERED ON THE TARGET CONSTANT AND ITS MEANING ASSERTED. The review
  //      showed DEFECTIVE prose could be reversed to say the source SUPPORTS the row and the suite
  //      still passed, because DEFECTIVE only ever appeared on the OTHER constant and so was never
  //      read. A verdict rendered somewhere the assertions cannot see is an unchecked verdict.
  const defective = renderPage(row, "abc1234def", {
    audits: [{ id: "T-D", constant: "9z", citedRef: "RD", leg: "value-vs-source", verdict: "DEFECTIVE", source: "https://example.invalid/d", ...pinId("| $8.555555$ | [RD] | x |") }],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(defective.includes("does NOT support the claim we checked in this row"),
    "DEFECTIVE must say the source does NOT support the row — reversing it silently inverts an audit outcome");
  assert.ok(!/ supports the claim we checked/.test(defective), "DEFECTIVE must never render the SOUND sentence");

  // (h4) AN UNREACHABLE SOURCE WAS NOT READ, and the summary must not count it as read. The page
  //      previously printed "could not be read at all" beside "1 bound row(s) ... have been read".
  const unreadOnly = renderPage(row, "abc1234def", {
    audits: [{ id: "T-U2", constant: "9z", citedRef: "RU", leg: "value-vs-source", verdict: "UNREACHABLE", source: "https://example.invalid/u2", fetchedAt: "2026-09-16 at 15:51Z", ...pinId("| $9.555555$ | [RU] | x |") }],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(unreadOnly.includes('<ul class="audit">'), "positive control: the unreachable-only page renders a block");
  assert.ok(!/have been checked against material for their cited source/.test(unreadOnly),
    "a source that could not be read must not be counted as read");
  assert.ok(/Attempted, and the source could NOT be read/.test(unreadOnly),
    "an attempted-but-unreachable row must be disclosed as its own category");
  // (h4b) THE HEADING SAYS WHAT HAPPENED, AND THE ROW IS NAMED (2026-09-29, round 3). The block was
  //       headed "Read against its cited source" over a bullet saying the source could not be read at
  //       all, and it counted "1 further bound row(s)" without saying which. MEANING first, pins last.
  assert.ok(!unreadOnly.includes("<dt>Checked against material for its cited source</dt>"), "a block where nothing was read must not be headed as a reading");
  assert.ok(unreadOnly.includes("<dt>Tried, could not open its cited source (2026-09-16)</dt>"), "and is headed as an attempt, with the attempt's date");
  assert.ok(unreadOnly.includes("could not be read at all (tried 2026-09-16)"), "the attempted row's own line carries the date the index line promised");
  assert.ok(!/further bound row/.test(unreadOnly), "with nothing read there is nothing for 'further' to be further than");
  assert.ok(/the bound row <code[^>]*>\$9\.555555\$<\/code> citing \[RU\]/.test(unreadOnly), "the attempted row is named by its value and key, not counted");
  assert.ok(!/one of the last-listed rows shown above/.test(unreadOnly), "a tried row that is not a displayed pin must not be called one");
  assert.ok(unreadOnly.includes("No bound row of this constant has been read against its source, including the last-listed rows shown above."),
    "the page must say the rows shown are unread too, so the attempt cannot be read as doubt about them alone");
  // ...and when the tried row IS a displayed pin (0 of 7 live on 2026-09-29, so only a fixture can
  // reach this branch), the page says so. Whole-row equality: the fixture's pin is `| 2.5 |`.
  const shownUnread = renderPage(row, "abc1234def", {
    audits: [{ id: "T-U3", constant: "9z", citedRef: "RU", leg: "value-vs-source", verdict: "UNREACHABLE", source: "https://example.invalid/u3", ...pinId("| 2.5 |") }],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(/one of the last-listed rows shown above/.test(shownUnread), "an attempt of a displayed row must say it is one of those shown");
  assert.ok(shownUnread.includes("<dt>Tried, could not open its cited source</dt>"), "an undated attempt gives the heading without a guessed date");
  // A page with a READING keeps the reading heading.
  assert.ok(audited.includes("<dt>Checked against material for its cited source</dt>"), "a block with a reading keeps the reading heading");
  // (h4c) Review R3 (2026-09-29): a citation-check READING beside a bound row that could only be
  //       TRIED was headed as a reading over the attempt. A block holding both is headed as both.
  const citeReadBoundTried = renderPage(row, "abc1234def", {
    audits: [
      { id: "T-C1", constant: "9z", citedRef: "RC", leg: "citation-well-formed", verdict: "SOUND", source: "https://example.invalid/c1" },
      { id: "T-C2", constant: "9z", citedRef: "RU", leg: "value-vs-source", verdict: "UNREACHABLE", source: "https://example.invalid/c2", ...pinId("| $9.555555$ | [RU] | x |") },
    ],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(!citeReadBoundTried.includes("<dt>Checked against material for its cited source</dt>"), "an attempt must not sit under a reading-only heading because a citation check was read");
  assert.ok(!citeReadBoundTried.includes("<dt>Tried, could not open"), "nor a reading under an attempt-only heading");
  assert.ok(citeReadBoundTried.includes("<dt>Checked or tried against material for its cited source</dt>"), "a block with both is headed as both");
  // (h4d) Review R2 (2026-09-29): a row that was tried AND later read is a read row. Naming it among
  //       the attempted rows printed "That row is not counted as read" beside a count that included it.
  const triedThenRead = renderPage(row, "abc1234def", {
    audits: [
      { id: "T-TR1", constant: "9z", citedRef: "RT", leg: "value-vs-source", verdict: "UNREACHABLE", source: "https://example.invalid/t1", fetchedAt: "2026-09-11", ...pinId("| $3.141592$ | [RT] | x |") },
      { id: "T-TR2", constant: "9z", citedRef: "RT", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/t2", ...pinId("| $3.141592$ | [RT] | x |") },
    ],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(/1 bound row\(s\) here have been checked/.test(triedThenRead), "positive control: the row is counted as read");
  assert.ok(!/not counted as read/.test(triedThenRead), "a row that was read must never also be named as not counted as read");

  // (h5) A REPEAT AUDIT OF THE SAME ROW IS ONE ROW. Counting entries let a recheck inflate apparent
  //      coverage without examining any new material.
  const pinned = { constant: "9z", citedRef: "RP", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/p", rowFile: "ledger/x/9z.md", rowLine: 33, rowTextSha256: "abc123", ...pinId("| $3.333333$ | [RP] | x |") };
  const repeated = renderPage(row, "abc1234def", {
    audits: [{ ...pinned, id: "T-P1" }, { ...pinned, id: "T-P2" }],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(/1 bound row\(s\) here/.test(repeated),
    "two audits of the SAME row are one row read — counting entries would inflate coverage on a recheck");
  assert.ok(!/2 bound row\(s\) here/.test(repeated), "negative control: the inflated count must not appear");

  // (h6) THE AUDITED ROW IS IDENTIFIED. On the live 10a page both bounds cite the same reference,
  //      so "supports this row" is ambiguous without the line the audit actually covered.
  assert.match(repeated, /<a href="[^"]*9z\.md\?plain=1#L33">line 33<\/a>/,
    "a pinned bound row must link the exact line it audited, in GitHub's code view (?plain=1#L<N>; a bare #L<N> lands at the top of a rendered .md), or the reader cannot tell which bound was checked");

  // (h7) HOSTILE measuredAt is escaped — it reaches the page like any other store string.
  const hostileWhen = renderPage(row, "abc1234def", {
    audits: [{ ...pinned, id: "T-W" }],
    corpus: { citedRows: 999, measuredAt: '<img src=x onerror=alert(1)>' },
  });
  assert.ok(hostileWhen.includes("Checked against material for its cited source"), "positive control: the hostile-date page renders a block");
  assert.ok(!/<img src=x/.test(hostileWhen), "a hostile measuredAt reached the page as markup");

  // (h8) A MALFORMED FIELD TYPE must not abort generation of every page.
  const malformed = renderPage(row, "abc1234def", {
    audits: [{ id: "T-M", constant: "9z", citedRef: "RM", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/m", sourceRead: { toString: null } }, { ...pinned, id: "T-OK" }],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(malformed.includes("line 33"), "a malformed entry must be dropped without taking the good one, or the page, down with it");

  // (h9) HOW THE ROW WAS CHOSEN REACHES THE READER, and the two populations are counted apart.
  //      Slice 1 was suspicion-drawn and sat inside the ledger-wide figure with nothing saying so.
  //      The MEANING guards come first; the count pins last (the 2026-09-06 assertion-order rule).
  const mixed = renderPage(row, "abc1234def", {
    audits: [
      { id: "T-S1", constant: "9z", citedRef: "RS", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/s", rowFile: "ledger/x/9z.md", rowLine: 10, rowTextSha256: "s1", selection: "systematic", ...pinId("| $1.111111$ | [RS] | x |") },
      { id: "T-S2", constant: "9z", citedRef: "RH", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/h2", rowFile: "ledger/x/9z.md", rowLine: 11, rowTextSha256: "s2", selection: "suspicion", ...pinId("| $1.222222$ | [RH] | x |") },
    ],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(mixed.includes("Checked against material for its cited source"), "positive control: the mixed-selection page renders a block");
  assert.ok(mixed.includes("drawn by its position in the list of cited rows, not because it looked wrong"), "a systematic row must say how it was drawn, in plain words that match the count sentence");
  assert.ok(!mixed.includes("drawn by position before it was read"), "the retired jargon label must not come back");
  assert.ok(mixed.includes("chosen because something already looked wrong"), "a suspicion-drawn row must say so on the page, not only in the store");
  assert.ok(/carries no rate/.test(mixed), "the page must say why a suspicion-drawn set is counted apart");
  assert.ok(/1 drawn by position, 1 chosen because/.test(mixed), "the per-page count names both populations");
  assert.ok(/ledger 1 row\(s\) drawn by position still match the current table, against 999 rows/.test(mixed),
    "the ledger-wide coverage figure counts ONLY the rows drawn by position");
  assert.ok(/1 more that still match were chosen for suspicion and checked; they are counted apart/.test(mixed), "and the suspicion-drawn rows are stated beside it, not hidden");

  // ...and ONE ROW AUDITED TWICE under different selections is ONE row, in ONE group. Found by
  // adversarial review 2026-09-13: counting each group's rows independently printed "1 bound row(s)
  // here" beside "1 drawn by position, 1 chosen because…", inflating the work and contradicting the
  // recheck invariant (h5) in the same sentence.
  const recheckPin = { constant: "9z", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/r2", rowFile: "ledger/x/9z.md", rowLine: 20, rowTextSha256: "same-row", ...pinId("| $2.222222$ | [RR] | x |") };
  const rechecked = renderPage(row, "abc1234def", {
    audits: [
      { ...recheckPin, id: "T-R1", citedRef: "RR", selection: "systematic" },
      { ...recheckPin, id: "T-R2", citedRef: "RR", selection: "suspicion" },
    ],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(/1 bound row\(s\) here/.test(rechecked), "positive control: two audits of one row are one row read");
  assert.ok(/\(1 drawn by position, 0 chosen because/.test(rechecked),
    "a row read twice under different selections lands in ONE group — a row the ladder reached stays coverage");
  assert.ok(!/1 drawn by position, 1 chosen because/.test(rechecked), "negative control: the double-counted split must not appear");
  assert.ok(/ledger 1 row\(s\) drawn by position still match the current table/.test(rechecked), "and the ledger-wide figure counts it once");
  assert.ok(/0 more that still match were chosen for suspicion/.test(rechecked), "with nothing left over in the suspicion set");
  // A row read twice says so on the reading listed SECOND only, and claims no chronology (A-47 slice 14,
  // Codex r3). The ids are deliberately out of order so an id sort would move the label.
  const againLabel = "Another reading of this same row is listed above.";
  const countAgain = (html) => html.split(againLabel).length - 1;
  const againHtml = renderPage(row, "abc1234def", {
    audits: [
      { ...recheckPin, id: "T-R9", citedRef: "RR", selection: "suspicion" },
      { ...recheckPin, id: "T-R1", citedRef: "RR", selection: "systematic" },
    ],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.strictEqual(countAgain(againHtml), 1, "a row read twice carries the another-reading label exactly once");
  const earlierEnd = againHtml.indexOf("chosen because something already looked wrong.</span></li>");
  assert.ok(earlierEnd > -1 && earlierEnd < againHtml.indexOf(againLabel),
    "the label sits on the reading stored second, below the one stored first, whatever their ids");
  // A failed attempt is not a reading on either side (Codex r1, 2026-10-06): it neither earns the label
  // nor triggers it on a reading listed after it.
  const tried = { ...recheckPin, citedRef: "RR", verdict: "UNREACHABLE", selection: "systematic" };
  const againTriedThenRead = renderPage(row, "abc1234def", {
    audits: [{ ...tried, id: "T-U1" }, { ...recheckPin, id: "T-U2", citedRef: "RR", selection: "systematic" }],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(againTriedThenRead.includes("[RR]"), "positive control: the tried-then-read page renders the row");
  assert.strictEqual(countAgain(againTriedThenRead), 0, "a reading listed after a failed attempt carries no another-reading label");
  const againReadThenTried = renderPage(row, "abc1234def", {
    audits: [{ ...recheckPin, id: "T-U3", citedRef: "RR", selection: "systematic" }, { ...tried, id: "T-U4" }],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(againReadThenTried.includes("[RR]"), "positive control: the read-then-tried page renders the row");
  assert.strictEqual(countAgain(againReadThenTried), 0, "a failed attempt listed after a reading carries no another-reading label");
  assert.ok(!mixed.includes(againLabel), "negative control: two different rows never carry the another-reading label");

  // ...and the UNLABELLED case goes to suspicion, the direction that understates coverage. An
  // entry with no `selection` must never be counted into the systematic figure by default.
  const unlabelled = renderPage(row, "abc1234def", {
    audits: [{ id: "T-N", constant: "9z", citedRef: "RN", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/n", rowFile: "ledger/x/9z.md", rowLine: 12, rowTextSha256: "n1", ...pinId("| $4.444444$ | [RN] | x |") }],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(/ledger 0 row\(s\) drawn by position still match the current table/.test(unlabelled), "an unlabelled row must NOT count as systematic coverage");
  assert.ok(/1 more that still match were chosen for suspicion/.test(unlabelled), "an unlabelled row is counted with the suspicion set");

  // ...and the ledger-wide DRAW counts every drawn row, read or not (adversarial review, 2026-09-21).
  // The sentence counted only rows whose source was read and called them "drawn by position", so
  // five draws whose sources could not be reached vanished from the sampling history it describes.
  const drawnUnread = renderPage(row, "abc1234def", {
    audits: [
      { id: "T-D1", constant: "9z", citedRef: "RD", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/d1", rowFile: "ledger/x/9z.md", rowLine: 30, selection: "systematic", ...pinId("| $5.515151$ | [RD] | x |") },
      { id: "T-D2", constant: "9z", citedRef: "RU", leg: "value-vs-source", verdict: "UNREACHABLE", source: "https://example.invalid/d2", rowFile: "ledger/x/9z.md", rowLine: 31, selection: "systematic", ...pinId("| $6.616161$ | [RU] | x |") },
    ],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(drawnUnread.includes("<dt>Checked or tried against material for its cited source</dt>"), "positive control: the drawn-but-unread fixture renders a block, headed as both");
  assert.ok(/ledger 2 row\(s\) drawn by position still match the current table/.test(drawnUnread), "a drawn row whose source could not be read is still a draw, and is counted as one");
  assert.ok(/1 were checked against material for their cited sources and for 1 the cited source could not be read at all/.test(drawnUnread), "the sentence says how many drawn rows were read and how many were not");
  // ...and it counts only draws that STILL MATCH the current table, and says so (A-47, Codex r1 on
  // cfca170, 2026-12-07). `!isStale` drops a draw whose row no longer stands at its recorded line, so
  // the sentence must not read as the whole sampling history. Both branches carry the words; the
  // meaning guards run first and the absence of the retired wording last.
  const drawnStaleAudits = [
    { id: "T-D1", constant: "9z", citedRef: "RD", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/d1", rowFile: "ledger/x/9z.md", rowLine: 30, selection: "systematic", ...pinId("| $5.515151$ | [RD] | x |") },
    { id: "T-D3", constant: "9z", citedRef: "RS", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/d3", rowFile: "ledger/x/9z.md", rowLine: 32, selection: "systematic", ...pinId("| $7.717171$ | [RS] | x |"), inMirror: false },
  ];
  const drawnStale = renderPage(row, "abc1234def", { audits: drawnStaleAudits, corpus: { citedRows: 999, measuredAt: "2026-01-02" } });
  const drawnStaleNoCorpus = renderPage(row, "abc1234def", { audits: drawnStaleAudits, corpus: null });
  assert.ok(/ledger 1 row\(s\) drawn by position still match the current table, against 999 rows/.test(drawnStale),
    "with a corpus: one fresh and one stale draw count as ONE draw that still matches the current table");
  assert.ok(/ledger 1 row\(s\) drawn by position still match the current table \(1 were checked against material for their cited sources and for 0 the cited source could not be read at all\)/.test(drawnStaleNoCorpus),
    "without a corpus: the same population, the same words");
  assert.ok(/against 999 rows that named a source when the corpus was counted on 2026-01-02:/.test(drawnStale),
    "the stored corpus size is a dated snapshot and must be stated in the past tense with its date");
  assert.ok(!/have been drawn by position/.test(drawnStale) && !/have been drawn by position/.test(drawnStaleNoCorpus),
    "the retired wording, which read as every draw ever made, must not come back in either branch");

  // ...and the prohibition runs on THIS new surface too, which is the guard that was missing when
  // the audit block itself was added (2026-09-10) and again when a second render path appeared.
  for (const forbidden of [/\brecord\b(?!ed)/i, /strongest known/i, /best known bound/i]) {
    assert.ok(!forbidden.test(mixed.replace(DISCLAIMER, "")),
      `the selection-labelled page must not claim a record either — matched ${forbidden}`);
  }

  // (h10) THE VALUE CHECKED IS ON THE PAGE. On 2026-09-13 three of 1b's four audited values appeared
  //       nowhere in the served HTML — the row was named by line and citation only. MEANING first: the
  //       number is visible for a bound row, absent for a reference entry (whose first cell is not a
  //       bound), escaped when hostile, and a malformed rowText neither crashes nor prints.
  const sha16 = (t) => crypto.createHash("sha256").update(t.trim(), "utf8").digest("hex").slice(0, 16);
  const goodText = "| $0.380876$ | [RV] | TTT-Discover |";
  const goodRow = { id: "T-V1", constant: "9z", citedRef: "RV", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/v", rowFile: "ledger/x/9z.md", rowLine: 24, rowTextSha256: sha16(goodText), rowText: goodText, inMirror: true, selection: "suspicion" };
  const refText = "| $9.111111$ | [RV] | should not print |";
  const valued = renderPage(row, "abc1234def", {
    audits: [
      goodRow,
      { id: "T-V2", constant: "9z", citedRef: "RV", leg: "citation-well-formed", verdict: "UNREACHABLE", source: "https://example.invalid/dead", rowFile: "ledger/x/9z.md", rowLine: 25, rowTextSha256: sha16(refText), rowText: refText, inMirror: true, selection: "suspicion" },
    ],
    corpus: { citedRows: 999, measuredAt: "2026-01-02" },
  });
  assert.ok(valued.includes("<dt>Checked or tried against material for its cited source</dt>"), "positive control: the valued page renders a block (a reading and an unreachable citation check, so headed as both)");
  assert.ok(valued.includes("0.380876"), "a VERIFIED bound row must show the value that was checked, not only its line and citation");
  assert.ok(!valued.includes("9.111111"), "a reference entry must not print a first cell as though it were a checked bound");
  // THE LINE LINK LANDS ON ITS LINE (A-64, 2026-10-02). MEANING first: the anchor must be one GitHub
  // honours, and it only does in the code view. `lineLinks` reads the ONE shape rowLink emits (a
  // double-quoted href ending #L<digits>) and is used for the POSITIVE assertions only. The stale
  // assertions below assert ABSENCE with `hasLineAnchor`, which asks only whether "#L<digit>" occurs
  // anywhere in the page, so no change of attribute shape can make them pass on a stale row that links
  // (Codex review of f573da8, 2026-10-02: the first version used lineLinks for both and its comment
  // claimed it saw every shape, which its pattern does not). The old pattern named the pre-A-64 shape
  // outright, so the moment that shape changed it would have passed vacuously.
  const lineLinks = (html) => [...html.matchAll(/href="([^"]*#L\d+)"/g)].map((m) => m[1]);
  const hasLineAnchor = (html) => /#L\d/.test(html);
  assert.equal(lineLinks(valued).length, 1, "positive control: a verified bound row carries exactly one line link (the reference entry carries none)");
  assert.match(lineLinks(valued)[0], /\?plain=1#L24$/, "a line link must open GitHub's code view (?plain=1), or the #L anchor does nothing and the reader lands at the top of the file");
  assert.match(lineLinks(valued)[0], /\/blob\/main\/ledger\/x\/9z\.md\?plain=1#L24$/, "and it must name the audited row's own file and line");
  const attemptedLive = renderPage(row, "abc1234def", { audits: [{ ...goodRow, verdict: "UNREACHABLE" }], corpus: { citedRows: 999, measuredAt: "2026-01-02" } });
  // Linked twice (the verdict list and the "Attempted" sentence), so assert the shape of each.
  const attemptedHrefs = lineLinks(attemptedLive).map((h) => h.replace(/^.*\//, ""));
  assert.ok(attemptedHrefs.length > 0 && attemptedHrefs.every((h) => h === "9z.md?plain=1#L24"),
    `an attempted row that still stands at its line is linked the same way — got ${JSON.stringify(attemptedHrefs)}`);
  assert.ok(hasLineAnchor(valued) && hasLineAnchor(attemptedLive), "positive control for hasLineAnchor: both live fixtures carry a line anchor, so its absences below are not vacuous");

  // A PINNED audit whose identity can no longer be proved renders as HISTORICAL (review round 2): the
  // reading is kept, but the page must not say the source supports the row, must not link the live
  // line, must not print the number, and must not count it as read. MEANING FIRST, so a mutation names
  // the property it broke (the 2026-09-06 assertion-order rule).
  const staleHtml = (a, msg) => {
    const html = renderPage(row, "abc1234def", { audits: [a], corpus: { citedRows: 999, measuredAt: "2026-01-02" } });
    assert.ok(html.includes("says nothing about the row there now"), `(${msg}) a pinned audit that fails identity must render as HISTORICAL`);
    assert.ok(!html.includes("supports the claim we checked"), `(${msg}) and must NOT say the cited source supports the row there now`);
    assert.ok(!hasLineAnchor(html), `(${msg}) and must NOT link the live line a reader would land on`);
    assert.ok(!/have been checked against material for their cited source/.test(html), `(${msg}) and must NOT be counted as read`);
    assert.ok(/no longer match the current table/.test(html), `(${msg}) and the page must disclose it rather than drop it`);
    return html;
  };
  // (1) THE ROUND-1 REPRODUCTION: the stored value edited after its audit, hash left alone.
  assert.ok(!staleHtml({ ...goodRow, rowText: "| $9.999999$ | [RV] | TTT-Discover |" }, "edited value").includes("9.999999"),
    "a rowText whose hash no longer matches its recorded audit hash must NOT print its value");
  // (2) THE ROUND-2 REPRODUCTION: the row no longer stands at its recorded line.
  assert.ok(!staleHtml({ ...goodRow, inMirror: false }, "not at its line").includes("0.380876"),
    "a row that no longer stands at its recorded line must NOT print its value");
  // (3) non-table text comes through boundCell wholesale, so it is refused before boundCell sees it.
  const prose = "the bound is 7.777777 per the survey";
  assert.ok(!staleHtml({ ...goodRow, rowText: prose, rowTextSha256: sha16(prose) }, "non-table text").includes("7.777777"),
    "non-table rowText must NOT print, even with a matching hash");
  // (4) a VERIFIED row whose first cell is only a comment keeps its verdict and prints no value.
  const commentOnly = "| <!-- 6.666666 --> | [RV] | x |";
  const commentHtml = renderPage(row, "abc1234def", { audits: [{ ...goodRow, rowText: commentOnly, rowTextSha256: sha16(commentOnly) }], corpus: { citedRows: 999 } });
  assert.ok(commentHtml.includes("supports the claim we checked"), "positive control: a verified row keeps its verdict even when its cell is empty");
  assert.ok(!commentHtml.includes("6.666666"), "a comment-only first cell must not print its comment");
  assert.ok(!/padding:\.1rem \.3rem"><\/code>/.test(commentHtml), "and must not print an empty code span");

  // (5) REVIEW ROUND 3, first reproduction: an audit with NO stored rowText cannot prove identity, so it
  //     is historical too, with no live link, no support claim and no count, however complete it looks.
  staleHtml({ ...goodRow, rowText: undefined }, "unpinned");
  // (6) REVIEW ROUND 3, second reproduction: a stale UNREACHABLE audit must NOT claim the source was read.
  const staleUnreach = renderPage(row, "abc1234def", { audits: [{ ...goodRow, verdict: "UNREACHABLE", inMirror: false }], corpus: { citedRows: 999, measuredAt: "2026-01-02" } });
  // FIRST, because a highlighted line is the most confident wrong answer a stale row can give (A-64).
  assert.ok(!hasLineAnchor(staleUnreach), "an attempted row that no longer stands at its line must carry no line link: the link highlights ONE line, and that line now holds a different row (positive control: attemptedLive above)");
  assert.ok(staleUnreach.includes("attempted on an earlier version of the table and the cited source could not be read"), "a stale UNREACHABLE audit must say a check was ATTEMPTED, not that the source was read");
  assert.ok(!staleUnreach.includes("was read against its cited source"), "and must never claim the source was read");
  assert.ok(staleUnreach.includes("the source we could not read"), "positive control: its link text still says the source could not be read");
  assert.ok(!staleUnreach.includes("were attempted and the source could NOT be read"), "and it is not double-counted in the current-table attempted sentence");
  assert.ok(!staleUnreach.includes("Attempted, and the source could NOT be read"), "nor in that sentence's 2026-09-29 wording");
  assert.ok(staleUnreach.includes("no longer match the current table"), "it is disclosed with the other historical audits instead");

  // (7) REVIEW ROUND 4: every bound audit here historical AND a reference check present. The summary
  //     must not deny readings the list above just described as historical.
  const staleWithRef = renderPage(row, "abc1234def", { audits: [{ ...goodRow, inMirror: false }, { id: "T-RF", constant: "9z", citedRef: "RF", leg: "citation-well-formed", verdict: "UNRESOLVED", source: "https://example.invalid/rf", selection: "suspicion" }], corpus: { citedRows: 999, measuredAt: "2026-01-02" } });
  assert.ok(!staleWithRef.includes("has been read against its source yet"), "a page with historical bound reads must not claim no bound row was ever read");
  assert.ok(staleWithRef.includes("has been verified against the current table"), "it says instead that none has been verified against the current table");
  assert.ok(staleWithRef.includes("no longer match the current table"), "and the historical audit is still disclosed");

  // mirrorHas reads the live mirror AT THE RECORDED LINE, both polarities, and refuses a path outside
  // it. The positive leg is a row this lane audited on 2026-09-13, so a reader that always returned
  // false could not pass it.
  const aeText = "| $0.380924$ | [GGSWT2025] | AlphaEvolve |";
  assert.equal(mirrorHas("ledger/teorth-optimizationproblems/constants/1b.md", 23, aeText), true,
    "positive control: an audited row standing at its recorded line is found there");
  assert.equal(mirrorHas("ledger/teorth-optimizationproblems/constants/1b.md", 24, aeText), false,
    "the SAME text asked at a different line is NOT the audited row — surviving text elsewhere must not vouch for a changed row");
  assert.equal(mirrorHas("ledger/teorth-optimizationproblems/constants/1b.md", 23, "| $0.380925$ | [GGSWT2025] | AlphaEvolve |"), false,
    "a row differing by one digit at the recorded line is NOT the audited row");
  assert.equal(mirrorHas("ledger/teorth-optimizationproblems/constants/../../../package.json", 1, "{"), false,
    "a rowFile escaping the mirror directory is refused rather than read");

  const hostileText = "| <img src=x onerror=alert(1)> | [RH] | x |";
  const hostileValue = renderPage(row, "abc1234def", {
    audits: [{ id: "T-HV", constant: "9z", citedRef: "RH", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/hv", rowText: hostileText, rowTextSha256: sha16(hostileText), inMirror: true }],
    corpus: { citedRows: 999 },
  });
  assert.ok(hostileValue.includes("&lt;img"), "positive control: the hostile value DID pass verification and render, so the absence below is escaping");
  assert.ok(!/<img src=x/.test(hostileValue), "a hostile rowText reached the page as markup");
  const oddValue = renderPage(row, "abc1234def", {
    audits: [{ id: "T-OV", constant: "9z", citedRef: "RO", leg: "value-vs-source", verdict: "SOUND", source: "https://example.invalid/ov", rowText: { toString: null } }],
    corpus: { citedRows: 999 },
  });
  assert.ok(oddValue.includes("Checked against material for its cited source"), "a malformed rowText must neither crash rendering nor drop the row");
  assert.match(valued, /<code style="display:inline;padding:\.1rem \.3rem">\$0\.380876\$<\/code>/, "and the value renders as an inline code span, exactly");

  // (i) MEANING: only THIS constant's audits appear.
  assert.ok(!audited.includes("REF3"), "a constant page must not show another constant's audit rows");
  assert.ok(store.audits.some((a) => a.citedRef === "REF3"), "negative control: REF3 IS in the store, so the absence above is about filtering");

  // (j) BOTH POLARITIES: no audits, no block — and the page still renders.
  const unaudited = renderPage(row, "abc1234def", { audits: [], corpus: { citedRows: 999 } });
  assert.ok(unaudited.length > 800, "positive control: the unaudited page must still render");
  assert.ok(!unaudited.includes("Checked against material for its cited source"), "a constant nobody has audited must carry no audit block");
  assert.ok(!unaudited.includes('<ul class="audit">'), "no block under either heading");
  assert.ok(audited.includes("Checked against material for its cited source"), "positive control: the heading IS present when there are audits");

  // (k) A missing corpus renders a COUNT and explicitly refuses to imply a proportion.
  const undated = renderPage(row, "abc1234def", { audits: [store.audits[0]], corpus: { citedRows: 999 } });
  assert.ok(/against 999 rows that named a source when the corpus was last counted:/.test(undated),
    "an undated stored count is still a snapshot, so it is stated in the past tense too (Codex r2, 2026-12-08)");
  const noCorpus = renderPage(row, "abc1234def", { audits: [store.audits[0]], corpus: null });
  assert.ok(noCorpus.includes("not recorded"), "with no denominator the block must say so rather than showing verdicts alone");
  // The filed-report disclosure appears only when the record maps this constant.
  // A-95: TWO reports on one constant, record order newest first, so the page proves it shows both,
  // oldest filing first, each carrying its own state (Codex r1 on 0b8c0c6: the page had no such test).
  const withReport = renderPage(
    buildRows(claims, { withDates: false, reports: [
      { path: "constants/9z.md", issue: 2, url: "https://example.invalid/i/2", filed: "2026-10-01T00:00:00Z", topic: "the printed value", state: "OPEN", closedAt: null },
      { path: "constants/9z.md", issue: 1, url: "https://example.invalid/i/1", filed: "2026-08-01T00:00:00Z", topic: "which paper proves the bound", state: "CLOSED", closedAt: "2026-08-23T00:00:00Z" },
    ] })[0],
    "abc1234def",
  );
  const pageOurs = [...withReport.matchAll(/<a class="ours"[^>]*>([^<]*)<\/a>/g)].map((m) => m[1]);
  assert.equal(pageOurs.length, 2, "a constant we filed two reports against must disclose both on its page");
  assert.match(pageOurs[0], /#1\b[\s\S]*· closed 2026-08-23$/, "the older, closed report reads first with its own state");
  assert.match(pageOurs[1], /#2\b[\s\S]*· open$/, "the newer, open report reads second with its own state");
  assert.ok(!/we reported this row/.test(html), "a constant we filed nothing against must carry no disclosure");

  console.log(`render-constant-pages selftest: PASS (renders title, both pinned rows and the upstream sha after proving the page is non-empty; carries a canonical URL, and its cite block quotes the SHARED citation unchanged — so the table and the page hand out the same address for the same constant, and a re-added local substitution fails here; a missing side reads "not pinned"; a hostile title is escaped, with the raw fixture proven to contain the markup so the check tests the renderer; the filed-report disclosure appears only for a mapped constant; and the A-47 audit block carries the no-record prohibition on the AUDITED page rather than only the unaudited one, drops an unrecognised verdict instead of printing it, matches link text to verdict so UNREACHABLE never offers 'the source we read', links each source as an anchor whose href IS that source, refuses a javascript: scheme, escapes hostile citedRef and sourceRead, survives a null entry beside a good one, renders the denominator FROM THE STORE with a fixture of 999 proving it is not baked in, carries the date it was measured, counts bound rows separately from reference entries against a bound-row denominator, shows only THIS constant's rows with the other proven present in the fixture, is ABSENT for an unaudited constant, says 'not recorded' rather than implying a proportion when the corpus is missing, and — since 2026-09-13 — tells the reader how each row was CHOSEN, counts the ledger-wide coverage figure from rows drawn by position ONLY — and, since 2026-09-21, counts every drawn row whether or not its source could be read and says how many were read, files an unlabelled row with the suspicion set rather than as coverage, and carries the no-record prohibition on that selection-labelled surface too; and, since 2026-10-10 (A-70), puts a 44px floor on the action links and the copy button in the phone block only, carries exactly one inline script and nothing from another host, and runs that script — its selector read back out of the page and proven to match the page's own cite block — against a two-block stub DOM: it copies the citation alone, exactly, says Copied, and on a refused or absent clipboard selects the citation and never claims a copy)`);
}

// buildRowsFn is a test seam (A-84, Codex r1): newer-results.mjs's selftest passes a function that records
// whether it ran, to prove a bad store is refused before the rows are built.
export function main({ check = false, storePath = DEFAULT_AUDIT_STORE, buildRowsFn = buildRows } = {}) {
  const claims = JSON.parse(readFileSync(join(ROOT, "ledger", "claims.json"), "utf8"));
  const manifest = JSON.parse(readFileSync(join(ROOT, "ledger", "teorth-optimizationproblems", "manifest.json"), "utf8"));
  // A-84: both store refusals run BEFORE buildRows, which shells about 115 `git log -S` calls; neither
  // store's validation reads the rows, so a bad store is refused without paying for them.
  // A-82: refuse an INVALID newer-results store before anything is composed or written, in write AND
  // check mode (Codex r6: rendering used to print whatever the store held; only npm test validated it).
  // CC_NEWER_RESULTS_STORE is a test hook (newer-results.mjs's selftest points it at a bad store to
  // prove this refusal runs through main), not a setting.
  // A store that EXISTS is always validated, whatever it parses to (Codex r7: `false`, `0`, `""` or `null`
  // used to read as "no store" and dropped the note without refusing). Only an ABSENT file means no notes.
  const newerPath = process.env.CC_NEWER_RESULTS_STORE || NEWER_STORE;
  let newer = null;
  let newerErrs = [];
  if (existsSync(newerPath)) {
    try { newer = JSON.parse(readFileSync(newerPath, "utf8")); } catch { newerErrs = ["the store file is not valid JSON"]; }
    if (!newerErrs.length) newerErrs = validateNewerStore(newer);
  }
  if (newerErrs.length) {
    console.log(`RESULT: FAIL — render-constant-pages: the newer-results store is invalid, so nothing was composed or written: ${newerErrs.join("; ")}`);
    process.exitCode = 1;
    return;
  }
  // A-83: the open-pull-requests listing, refused the same way and for the same reason. Its test hook is
  // CC_OPEN_PULLS_STORE (open-pulls.mjs's selftest points it at a bad store), not a setting.
  const pullsPath = process.env.CC_OPEN_PULLS_STORE || PULLS_STORE;
  let pulls = null;
  let pullsErrs = [];
  if (existsSync(pullsPath)) {
    try { pulls = JSON.parse(readFileSync(pullsPath, "utf8")); } catch { pullsErrs = ["the store file is not valid JSON"]; }
    if (!pullsErrs.length) pullsErrs = validatePullsStore(pulls);
  }
  if (pullsErrs.length) {
    console.log(`RESULT: FAIL — render-constant-pages: the open-pull-requests store is invalid, so nothing was composed or written: ${pullsErrs.join("; ")}`);
    process.exitCode = 1;
    return;
  }
  const rows = buildRowsFn(claims);
  // A-108: every row's id must be a constant id BEFORE any page or feed is composed, compared or
  // written. An id is the stem of an upstream file name and reaches file names, URLs and fixed text.
  const badId = firstBadConstantId(rows.map((r) => r.id));
  if (badId) { console.log(`RESULT: FAIL — ${constantIdRefusal("render-constant-pages", badId)}`); process.exitCode = 1; return; }
  // A-108 (Codex r2 #3, #4): the mirror folder itself, before anything is composed. A planted bad file name
  // is refused even when claims.json predates it, and a file holding a comment, a repeated bounds heading or
  // a fence in its bounds region is refused rather than read (a comment-hidden link cannot reach a page).
  const mirrorWhy = mirrorFolderRefusal(join(ROOT, MIRROR_PREFIX));
  if (mirrorWhy) { console.log(`RESULT: FAIL — render-constant-pages: refusing — ${mirrorWhy} (scripts/lib/mirror-shape.mjs); nothing was composed or written. ${RESNAP_STOPPED}`); process.exitCode = 1; return; }
  // A-53 (b): refuse before anything is composed or written. Nothing above writes.
  if (refuseDroppedAudits("render-constant-pages", { storePath, pageIds: new Set(rows.map((r) => r.id)) })) { process.exitCode = 1; return; }
  // 2026-11-26: the description and the footer name the mirror date. Refuse an unreadable date, and any
  // page that breaks pageMismatch's rule, before anything is written or compared.
  const mirroredOn = mirrorDate(manifest.fetchedAt);
  if (!mirroredOn) {
    console.log(`RESULT: FAIL — render-constant-pages: the manifest's fetchedAt does not parse as a date, so nothing was composed or written`);
    process.exitCode = 1;
    return;
  }
  const pages =new Map(rows.map((r) => [`${r.id}.html`, renderPage(r, manifest.sha, undefined, newer, pulls, mirroredOn)]));
  // Judged on the RENDERED head, the description a reader actually gets, not on pageDescription's return.
  const bad = rows.map((r) => pageMismatch(r, pages.get(`${r.id}.html`), mirroredOn)).filter(Boolean);
  if (bad.length) {
    console.log(`RESULT: FAIL — render-constant-pages: ${bad.length} page(s) fail the description rule (mirror date in the description and footer, no other number), so nothing was written`);
    for (const b of bad.slice(0, 10)) console.log(`  ${b}`);
    process.exitCode = 1;
    return;
  }
  const sitemap = sitemapXml(rows.map((r) => r.id));
  // A-106: the feeds read the WHOLE committed history of ledger/claims.json. A shallow clone, or any
  // history read that fails, refuses here rather than writing 120 empty feeds that would each say
  // nothing ever moved. Like the page dates, they read COMMITTED history, so a pin-moving cycle needs
  // the render again after its commit (AGENTS.md § Commands, resnap).
  const versions = process.argv.includes("--titles") ? [] : claimsVersions(ROOT);
  if (!versions) {
    console.log("RESULT: FAIL — render-constant-pages: the history of ledger/claims.json could not be read in full (a shallow clone, or git failed), so nothing was written; the feeds need every committed version");
    process.exitCode = 1;
    return;
  }
  // Codex r4: a history refusal (a duplicate or malformed pin id, an impossible date) is a fixed RESULT
  // line carrying the resnap instruction, never an uncaught throw. The feeds are composed INSIDE the same
  // try (the 2026-12-01 read of 063afbc..0fe74d5, finding 3), so a feed's own refusal, such as a page date
  // that is not a real day, also ends in a RESULT line. The pages above are already composed in memory, so
  // the line says only that nothing was written.
  const composed = composeFeeds(rows, versions);
  if (composed.refusal) { console.log(composed.refusal); process.exitCode = 1; return; }
  const { events, allFeed } = composed;
  for (const [name, doc] of composed.feeds) pages.set(name, doc);
  const ALL_FEED_PATH = join(ROOT, ALL_FEED);

  // --titles: every converted title, for a human read (manager review, 2026-11-05: a check that only
  // asks "no $ left?" passes a mangled title). Writes nothing.
  if (process.argv.includes("--titles")) {
    for (const r of rows) console.log(`${r.id}\t${r.title}\n\t→ ${pageTitle(r)}`);
    console.log(`RESULT: PASS — ${rows.length} title(s) converted, ${rows.filter((r) => r.title.includes("$")).length} of them from LaTeX`);
    return;
  }

  if (check) {
    const onDisk = existsSync(OUTDIR) ? readdirSync(OUTDIR).filter((f) => f.endsWith(".html") || f.endsWith(".xml")) : [];
    const missing = [...pages.keys()].filter((f) => !onDisk.includes(f));
    const extra = onDisk.filter((f) => !pages.has(f));
    // Compare CONTENT, not line endings — the same normalisation render-site.mjs's --check already
    // does, and for the same measured reason: the renderer writes LF while a Windows checkout
    // materialises these files as CRLF, so a byte-exact comparison calls a CORRECT tree stale. That
    // fired on README.md on 2026-08-16 simply from switching branches; this comparison was the last
    // one in the repo still unnormalised (cold-review finding, 2026-09-03). A red that means nothing
    // is worse than no alarm — it is the polarity that teaches people to ignore one.
    const lf = (s) => s.replace(/\r\n/g, "\n");
    const stale = [...pages]
      .filter(([f, html]) => onDisk.includes(f) && lf(readFileSync(join(OUTDIR, f), "utf8")) !== lf(html))
      .map(([f]) => f);
    if (missing.length || extra.length || stale.length) {
      console.log(`RESULT: FAIL — ${missing.length} missing, ${extra.length} orphaned, ${stale.length} stale constant page(s) or feed(s)`);
      for (const f of [...missing, ...extra, ...stale].slice(0, 10)) console.log(`  ${f}`);
      process.exitCode = 1;
      return;
    }
    if (!existsSync(SITEMAP) || lf(readFileSync(SITEMAP, "utf8")) !== sitemap) {
      console.log(`RESULT: FAIL — sitemap.xml is ${existsSync(SITEMAP) ? "stale" : "missing"}; run node scripts/render-constant-pages.mjs`);
      process.exitCode = 1;
      return;
    }
    if (!existsSync(ALL_FEED_PATH) || lf(readFileSync(ALL_FEED_PATH, "utf8")) !== allFeed) {
      console.log(`RESULT: FAIL — ${ALL_FEED} is ${existsSync(ALL_FEED_PATH) ? "stale" : "missing"}; run node scripts/render-constant-pages.mjs`);
      process.exitCode = 1;
      return;
    }
    const nFeeds = [...pages.keys()].filter((f) => f.endsWith(".xml")).length;
    console.log(`RESULT: PASS — ${pages.size - nFeeds} constant page(s), ${nFeeds} feed(s) and ${ALL_FEED} match committed state (@ ${String(manifest.sha).slice(0, 7)})`);
    return;
  }

  // Rewrite wholesale: a constant removed upstream must lose its page rather than linger as a
  // document nobody links but search engines still serve.
  if (existsSync(OUTDIR)) rmSync(OUTDIR, { recursive: true, force: true });
  mkdirSync(OUTDIR, { recursive: true });
  for (const [name, html] of pages) writeFileSync(join(OUTDIR, name), html);
  writeFileSync(SITEMAP, sitemap);
  writeFileSync(ALL_FEED_PATH, allFeed);
  const nEntries = rows.reduce((n, r) => n + eventsFor(r.id, events).length, 0);
  console.log(`wrote ${rows.length} constant page(s) and ${rows.length} feed(s) (${nEntries} entries) to c/, plus sitemap.xml and ${ALL_FEED} @ ${String(manifest.sha).slice(0, 7)}`);
}

// THE ENTRY GUARD, added 2026-09-14 because render-site.mjs now imports badgeFor from this file.
// Without it, IMPORTING this module ran main(), and main() does rmSync(c/, {recursive:true}) before
// rewriting it — so any importer deleted the whole published c/ directory as a side effect, including
// during `render-site --check`, a command that must never write. It is the THIRD instance of the
// import-executes-CLI class here: lookup.mjs was bitten first and render-site.mjs repeated the shape
// the same commit fixed. Same form as render-site.mjs, deliberately, so the two cannot drift apart.
//
// ponytail: this file and render-site.mjs import each other. That is safe ONLY while neither calls
// across at module-evaluation time — which this guard is what guarantees. A future top-level call
// that reaches the other file's const bindings will throw a TDZ ReferenceError; `npm test` imports
// both and would crash on it. Upgrade path if that ever bites: move the audit-store functions into
// their own module that both renderers import.
const entry = process.argv[1] ? pathToFileURL(realpathSync(process.argv[1])).href : null;
const isMain = entry === import.meta.url;

if (isMain) {
  // The self-test is async since A-70's constant-page leg (2026-10-10): the copy button's success path
  // resolves a promise. A failed assertion is a rejection, so it must set the exit code, never vanish.
  if (process.argv.includes("--selftest")) selftest().catch((e) => { console.error(e); process.exitCode = 1; });
  else main({ check: process.argv.includes("--check") });
} else if (process.argv[1]?.endsWith("render-constant-pages.mjs")) {
  console.error("render-constant-pages: COULD NOT RUN — invoked as main but module identity did not match");
  process.exit(2);
}
