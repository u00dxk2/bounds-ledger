#!/usr/bin/env node
// Generates index.html — the public spot-check page. David approved building and hosting it on
// 2026-08-20 ("Yes - build the page"), answering the F-2 flow for ANY tracked constant rather
// than the twelve the README names by hand.
//
// It is the most trusted-print surface this lane has produced: a mathematician reads a number off
// it and believes it. Two consequences are wired in rather than left to discipline.
//
//   1. It states, on the page, that it is a snapshot at a pinned sha and NOT a live read, with
//      the date the MIRROR was fetched (not the render date) and, for every single row, a link to
//      upstream's own file for that constant (not to the paper; the table there cites it). A reader
//      who wants live truth is told exactly where to get it.
//   2. It never says which row is "the record". Generated pins assert LISTING POSITION; numeric
//      ranking is defeated by symbolic cells, negatives and O(-) asymptotics. A public page is
//      where that temptation is strongest and where being wrong costs the most.
//
// No dependencies, no external assets, no fonts, no scripts fetched at runtime — the page is one
// self-contained file. The repo has zero dependencies and this does not change that.
//
// ponytail: static HTML + a client-side filter over an inlined table. No build step, no
// framework, no search index. 111 constants is small enough that the browser filters it
// instantly; revisit only if the mirror grows by an order of magnitude.

import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync, rmSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { pinsFor, lastChanged, changeFor, changeKind, boundCell, claimsVersions } from "./lookup.mjs";
import { loadAudits, badgeFor, settledIds, attemptDate, refuseDroppedAudits, DEFAULT_AUDIT_STORE, ALL_FEED } from "./render-constant-pages.mjs";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { REPO, esc, issueUrl, copyCiteScript, ogMeta, ogMismatch } from "./lib/html.mjs";
import { mirrorFolderRefusal, RESNAP_STOPPED } from "./lib/mirror-shape.mjs";
import { plainTitle } from "./lib/plain-titles.mjs";
import { loadStarDefinition, starSentenceHtml } from "./lib/star-definition.mjs";
import { loadMap, notesFor, badgeText, recordCheck } from "./openai-math.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "index.html");

export function titleFrom(statement) {
  return String(statement || "")
    .replace(/^Last-listed \w+-bound table row for /, "")
    .replace(/\s*\([^()]*\.md\)\s*$/, "")
    .trim();
}

// A-108 Codex r1 (MEDIUM): a generated pin's id is EXACTLY "pin:<constant id>:U" or ":L". Projecting
// "pin:999z:legacy:U" to "999z" let a malformed claim pass the row guard under a valid id, so every
// "pin:" claim is held to the whole shape here, the one place both renderers take ids from, and the
// build REFUSES (throws, before any page, feed or index is composed) rather than skipping the claim.
export const PIN_ID = /^pin:([0-9]{1,3}[a-z]):[UL]$/;

export function constantIds(claims) {
  // Codex r3 (I2): the prefix test is CASE-BLIND, because pinsFor() lowercases ids, so "PIN:4a:U" must not
  // slip past this check and still be read as 4a's pin. (I5): one id held twice refuses the build.
  const pins = claims.filter((c) => typeof c.id === "string" && c.id.toLowerCase().startsWith("pin:"));
  const seen = new Map();
  for (const c of pins) seen.set(c.id, (seen.get(c.id) || 0) + 1);
  const dup = [...seen].find(([, n]) => n > 1);
  if (dup) throw new Error(`render: refusing — claim id ${JSON.stringify(dup[0])} appears ${dup[1]} times in ledger/claims.json; nothing was composed or written`);
  const bad = pins.find((c) => !PIN_ID.test(c.id));
  if (bad) throw new Error(`render: refusing — claim id ${JSON.stringify(bad.id)} is not "pin:<one to three digits><one lowercase letter>:U" or ":L" (scripts/lib/constant-id.mjs); nothing was composed or written`);
  return [...new Set(
    pins.map((c) => c.id.split(":")[1])
  )].sort((a, b) => {
    const na = parseInt(a, 10), nb = parseInt(b, 10);
    return na === nb ? a.localeCompare(b) : na - nb;
  });
}

// The row's two document links are for a HUMAN to read, and until 2026-08-31 neither of them
// rendered. `claims.json` holds the CHECKER's fetch URL — raw.githubusercontent, `text/plain` — and
// the page handed that same URL to the reader; our own mirror copy was served off Pages as
// `text/markdown`, which browsers also do not render. Measured in a real browser: the bound tables
// arrived as one run-on line of pipe characters and LaTeX source. That defeats the page's own
// promise, that each row's source link lets you check our row against upstream's — you cannot
// compare a row against a wall of text. `readable()` maps a raw URL to GitHub's blob view, which
// renders the table, and leaves anything else untouched. It is display-only: the pin's `url` is
// still what the checker fetches, and must stay raw.
// CEILING, named rather than fixed: upstream publishes its OWN typeset pages at
// teorth.github.io/optimizationproblems/constants/<id>.html (verified 111 of 111, with a fabricated
// id 404ing as the negative control), and those are nicer than a blob view. Linking there would
// need the self-contained-page assertion below to separate an ASSET fetch from a NAVIGATION link,
// which is a guard change and does not belong inside a product ship.
export const readable = (u) =>
  typeof u === "string"
    ? u.replace(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/(.+)$/, "https://github.com/$1/$2/blob/$3")
    : u;

// A visitor who doubts a row can tell us from THAT row, and the report arrives already naming the
// constant and the mirror sha. Nielsen heuristic 6, recognition rather than recall: the page knows
// which row they were looking at, so it must not make them reconstruct and retype it. Before this,
// the only reporting path was one link in the intro box — above the table, and therefore hundreds
// of rows behind a reader who is deep in it.
//
// ENCODING ORDER IS LOAD-BEARING and is what the selftest pins: encodeURIComponent FIRST (so any
// markup, quote or ampersand in a title becomes %XX and can never break out of the attribute),
// then esc() for the HTML attribute itself, which only has the '&' query separators left to fix.
// Reversing the two would percent-encode the entity text and emit a URL carrying "&amp;amp;".
// Deliberately does NOT interpolate the pinned row values: they can be long LaTeX and would push
// the URL toward GitHub's length ceiling for no gain, since the constant id already identifies them.
export function flagUrl(r, sha) {
  const title = `Row looks wrong: ${r.title} (${r.id})`;
  const body = [
    `Constant: ${r.title} (${r.id})`,
    `Ledger mirror: upstream ${String(sha).slice(0, 7)}`,
    "",
    "What the source says:",
    "",
    "Where you saw it (link or citation):",
  ].join("\n");
  return issueUrl(title, body);
}

const SITE = "https://u00dxk2.github.io/bounds-ledger/";
// The index's title and description, named once so the link-preview tags repeat them exactly (2026-11-21).
const INDEX_TITLE = "Bounds Ledger — is the number you cited still current?";
const INDEX_DESCRIPTION = "A continuously re-verified ledger of mathematical records. Look up a constant and see the bounds rows we watch, a label on each saying what we have seen of it, and a link to upstream's file for each constant.";

// The page is TITLED "Is the number you cited still current?" and, until this shipped, gave the
// reader nothing to cite with. The visitor this lane is built for is someone who QUOTES a record —
// that is the core problem in their own words — so the one action the page never supported was the
// one they came to perform. Five rotations of F-2 all improved READING a row.
//
// WHY THE CAVEAT IS INSIDE THE CITATION AND NOT JUST ON THE PAGE, which is the whole design:
// a citation is the only artifact here that LEAVES the page. Every honesty the page provides in
// context — that these are last-listed table rows and not a claim about the record, that this is a
// snapshot at a pinned sha and not a live read — is stripped the instant the text is pasted
// somewhere else. So the caveat travels in the text or it does not travel at all, and a ledger
// whose product is other people's mis-citations must not become a source of them.
//
// PLAIN TEXT, escaped only at embed time — the same encode-then-escape order flagUrl pins, for the
// same reason: a constant title carrying & or < must reach the reader's clipboard as itself.
//
// THE ADDRESS IT HANDS OUT IS THE CONSTANT'S OWN PAGE, not the table anchor (A-40, 2026-09-03).
// It ended at `<SITE>#c-<id>` from 2026-08-29 until then because that was the only citable URL in
// existence; `c/<id>.html` shipped 2026-09-02 and each of those pages declares ITSELF canonical.
// So for two days this site handed a reader one address and told search engines a different one was
// authoritative — a ledger whose product is citation accuracy publishing two names for one object.
// The anchor is also the weaker of the two on its own merits: it drops whoever follows it into the
// middle of a long table with no context for the row under their cursor, and it is a position in a
// document rather than a document about the constant. (No row count is written here on purpose —
// `--check` prints the live figure and the mirror grows whenever upstream adds a constant.)
// WHAT DID NOT CHANGE, and must not: the row PERMALINK (`<a class="id" href="#c-<id>">`) still
// targets the in-page anchor, which is what a reader wants when pointing a colleague at a row of the
// table they are already reading. Two addresses for two different jobs is fine; two addresses for
// the same job is the defect.
export function citation(r, sha) {
  const side = (label, row, changed, kind) => {
    if (!row) return `${label} bound: not pinned`;
    const when = changed ? ` (${whenLabel(changed, kind)})` : "";
    return `${label} bound: ${boundCell(row).trim()}${when}`;
  };
  return [
    `Bounds Ledger — ${plainTitle(r.title)} (${r.id})`,
    side("upper", r.upper, r.upperChanged, r.upperKind),
    side("lower", r.lower, r.lowerChanged, r.lowerKind),
    `Mirrored from teorth/optimizationproblems@${String(sha).slice(0, 7)}. These are the last-listed rows of that constant's bounds table — a listing position, not a statement that this bound is the strongest or most recent. A snapshot at that sha, not a live read.`,
    `${SITE}c/${r.id}.html`,
  ].join("\n");
}

/**
 * The report WE filed upstream against this constant's file, or null.
 *
 * DISCLOSURE, NOT ATTRIBUTION. This renders "we reported this row" and links the issue. It must
 * never render a claim that our report caused anything — A-33 note3: "the output is 'go look',
 * never a verdict, because deciding that a change was CAUSED by our report is a judgment." The
 * selftest pins that by asserting the emitted markup carries no causal wording.
 *
 * Why a reader is owed it: the page's whole promise is that a reader can check our row. A row we have
 * ourselves reported against is the one row where our own involvement is part of what a reader
 * needs in order to judge it, and until today the page was silent about that.
 */
//
// EVERY report, not the first (A-95, 2026-11-03). This returned `find()` — the FIRST report for a
// path — so once we filed a second report on 87a (issue 289, open) the row went on disclosing only
// issue 150 ("closed") and read as settled while our own open question about its printed value went
// unmentioned. Returned in filing order (then issue number), so the older report reads first.
export function reportsFor(id, reports) {
  if (!Array.isArray(reports)) return [];
  return reports
    .filter((r) => r && r.path === `constants/${id}.md`)
    .map(assertFiled)
    .sort((a, b) => String(a.filed ?? "").localeCompare(String(b.filed ?? "")) || Number(a.issue) - Number(b.issue));
}

// A report's `topic` is OUR short phrase for what the report asked. It is reader-facing text we
// wrote about our own artifact. A topic that fails is REFUSED (thrown), never silently dropped — and
// a MISSING topic is refused too (Codex r1 on 0b8c0c6) — because a label without one no longer says
// which question is which, the very thing the topic exists for.
//
// THE RULE IS AN ALLOWLIST, NOT A MATCHER (portable rule 2, applied at the second appearance).
// Codex r1 on 0b8c0c6 found "prompted by our report" passing a causal word list; the first-person
// shape rule that replaced it was beaten in r2 on fce4ba7 by "the update prompted by this report",
// and it refused an ordinary mathematical "i". Two rounds of the same class means no matcher over
// free text will hold, so the renderer claims less: it renders ONLY a topic written into this set,
// and a topic outside it is REFUSED (thrown). Adding a topic is a code change, reviewed like any
// other reader-facing sentence on the page, and each new report already passes the outward gate.
// The set carries no claim about cause because each phrase names a QUESTION, never an outcome.
// A frozen array, not a Set: a Set can be mutated through its exported reference, and the check
// takes no override (Codex r3 on 66ff14d). A topic must be a STRING equal to one entry.
export const APPROVED_REPORT_TOPICS = Object.freeze([
  "which construction gives the value", // issue 150, 87a
  "which paper proves the bound", // issue 218, 46a
  "the printed value", // issue 289, 87a
]);
export function reportTopic(report) {
  const t = report.topic;
  if (typeof t !== "string" || !APPROVED_REPORT_TOPICS.includes(t)) throw new Error(`upstream report ${report.issue}: topic ${JSON.stringify(t)} is not in APPROVED_REPORT_TOPICS (render-site.mjs); add it there in a reviewed commit`);
  return t;
}

// A report's filing time decides its order on the row and appears in the drift report, so a record
// without a REAL one is REFUSED rather than sorted first by an empty string (Codex r2 on fce4ba7).
// Shape AND round-trip: "2026-99-99T99:99:99Z" has the shape and is not a time (Codex r3).
export function isIsoUtc(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(s)) return false;
  const d = new Date(s);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 19) + "Z" === s;
}
// Every disclosure names its report number, as the page's intro promises, so a record whose issue is
// not a positive integer is REFUSED rather than rendered without one (Codex r3).
export function assertFiled(report) {
  if (!Number.isInteger(report.issue) || report.issue <= 0) throw new Error(`upstream report: issue must be a positive integer, got ${JSON.stringify(report.issue)}`);
  if (!isIsoUtc(report.filed)) throw new Error(`upstream report ${report.issue}: filed must be an ISO UTC timestamp, got ${JSON.stringify(report.filed)}`);
  return report;
}

/**
 * The reader-facing label for a filed report. Deliberately flat: what we did, which report, what
 * it was about, and where it stands. No verb here may imply that upstream acted BECAUSE of us —
 * "closed" is the issue's own state, reported as such. The issue number and topic are there so a
 * row carrying two reports does not show two identical links (A-95).
 */
export function reportLabel(report) {
  const state = String(report.state || "").toUpperCase();
  const when = state === "CLOSED" && report.closedAt ? ` ${String(report.closedAt).slice(0, 10)}` : "";
  if (!Number.isInteger(report.issue) || report.issue <= 0) throw new Error(`upstream report: issue must be a positive integer, got ${JSON.stringify(report.issue)}`);
  const issue = ` · #${report.issue}`;
  return `we reported this row${issue}, about ${reportTopic(report)} · ${state === "CLOSED" ? `closed${when}` : "open"}`;
}

/**
 * Every disclosure link for a row, in order. One string so the th and card copies stay identical.
 * The aria-label REPLACES the visible text as the accessible name, so it carries the whole visible
 * label (number, topic, state) and then the constant — a screen-reader user must hear which report
 * is open and which is closed (Codex r1 on 0b8c0c6).
 */
export function reportLinks(r) {
  return (r.reports || []).map((rep) => {
    const label = reportLabel(rep);
    return `<a class="ours" href="${esc(rep.url)}" aria-label="${esc(`${label} — filed upstream about ${plainTitle(r.title)}`)}">${esc(label)}</a>`;
  }).join("");
}

/** Load the filed-report record. Absent file means no disclosures, never a crash. */
export function loadReports(root = ROOT) {
  const p = join(root, "ledger", "upstream-reports.json");
  if (!existsSync(p)) return [];
  const parsed = JSON.parse(readFileSync(p, "utf8"));
  return Array.isArray(parsed.reports) ? parsed.reports : [];
}

// A-45 (2026-12-03): THE READER HOLDING A NUMBER WE PINNED TWO OR MORE CHANGES AGO.
//
// findKey() carried a row's current cells and ONE previous value per side (changeFor's prevExpect), so
// a value this ledger pinned and then saw change twice was in nothing the search reads. Measured the
// day this was written: check-resolvability.mjs read "384 of 387", and all three misses ($1.502862$ on
// 1a, 2.288513 on 81a, $1.999281$ on 84b) were first pinned 2026-07-24 and had moved twice since.
// A reader who pasted one of them got no exact match in its own row. The A-80 shortened-number retry
// then reached the right constant on its first digits (Codex r2 reproduced this for all three), under
// a notice that the match may not be the one meant, and with no word on why that row matched.
//
// This returns, per generated pin id, the bound cell (boundCell: the first table cell) of every expect
// that pin has carried in any version along the main line, oldest first, without duplicates. It reads
// only GENERATED pins (pin:<id>:U|L): a hand claim's history is curated through aliasesFor instead.
// It asserts nothing about which value is the record or whether one superseded another; it is what
// this ledger pinned, which is the only thing the sentence it feeds may say.
export function pastPinnedCells(versions) {
  const out = new Map();
  for (const v of versions || []) {
    for (const c of Array.isArray(v.claims) ? v.claims : []) {
      if (!c || typeof c.id !== "string" || !/^pin:[^:]+:[UL]$/.test(c.id) || typeof c.expect !== "string") continue;
      // Codex r1 (2026-12-03): only an expect that begins with a pipe. boundCell() returns any other
      // string whole, which would put a whole prose expect into the search. This is narrowing, not
      // provenance: the card sentence (pinnedLine) claims only that the text appears in an earlier pin.
      if (!c.expect.trimStart().startsWith("|")) continue;
      const cellText = boundCell(c.expect).trim();
      if (!cellText) continue;
      if (!out.has(c.id)) out.set(c.id, []);
      const seen = out.get(c.id);
      if (!seen.includes(cellText)) seen.push(cellText);
    }
  }
  return out;
}

// The past cells of ONE row, both sides, minus any cell the row shows now. Lowercased, because the
// filter compares lowercased text and the attribute is read, never displayed.
export function pinnedValuesFor(id, upper, lower, past) {
  const now = [upper, lower].filter(Boolean).map((s) => boundCell(s).trim().toLowerCase());
  const vals = [];
  for (const pid of [`pin:${id}:U`, `pin:${id}:L`]) {
    for (const cellText of past.get(pid) || []) {
      const low = cellText.toLowerCase();
      if (!now.includes(low) && !vals.includes(low)) vals.push(low);
    }
  }
  return vals;
}

export function buildRows(claims, { withDates = true, root = ROOT, reports = null, audits = null, oaiMap = undefined, history = null } = {}) {
  const filed = reports ?? loadReports(root);
  const store = audits ?? loadAudits();
  // A-78: preprint claims from OpenAI's math release, statement-checked pairs only. Kept OUT of
  // every bound field below; the notes ride beside the row and never touch upper/lower.
  const oai = oaiMap === undefined ? loadMap(root) : oaiMap;
  // A note renders only if its record passes the map's own validation against this tree (Codex r2,
  // 2026-10-30): the renderers never call validateMap, so the rule is applied per record here.
  const oaiCheck = recordCheck(root);
  // A-45 (2026-12-03): every bound cell a row's own pins have EVER carried, read once from the main
  // line of ledger/claims.json. Gated on withDates like every other git read here, and an explicit
  // `history` (a Map from pastPinnedCells) is how the selftest supplies one without git.
  const past = history ?? (withDates ? pastPinnedCells(claimsVersions(root)) : new Map());
  return constantIds(claims).map((id) => {
    const pins = pinsFor(id, claims);
    const upper = pins.find((p) => p.id.endsWith(":U"));
    const lower = pins.find((p) => p.id.endsWith(":L"));
    const any = upper || lower;
    const none = { date: null, kind: null };
    const uc = withDates && upper ? changeFor(upper, root) : none;
    const lc = withDates && lower ? changeFor(lower, root) : none;
    return {
      id,
      title: titleFrom(any && any.statement),
      url: any && any.url,
      upper: upper && upper.expect,
      lower: lower && lower.expect,
      upperChanged: uc.date,
      lowerChanged: lc.date,
      upperKind: uc.kind,
      lowerKind: lc.kind,
      upperPrev: uc.prevExpect || null,
      lowerPrev: lc.prevExpect || null,
      reports: reportsFor(id, filed),
      audit: badgeFor(id, store, [upper && upper.expect, lower && lower.expect]),
      tableValues: tableValuesFor(id, root),
      aliases: aliasesFor(id, claims),
      pinnedValues: pinnedValuesFor(id, upper && upper.expect, lower && lower.expect, past),
      oai: notesFor(id, oai, oaiCheck),
    };
  }).map((r) => ({
    ...r,
    changed: newerOf(r.upperChanged, r.lowerChanged),
    moved: hasMoved(r.upperKind, r.lowerKind),
    movedDate: movementDate(r.upperChanged, r.upperKind, r.lowerChanged, r.lowerKind),
  }));
}

// A row's date is the later of its two sides: a constant whose upper bound moved last week has
// moved, whatever its lower-bound row says. ISO dates compare correctly as strings, so no Date
// parsing is needed — and none is wanted, since `new Date("2026-07-24")` would drag timezone
// interpretation into a value that is already a plain calendar day.
export function newerOf(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return a >= b ? a : b;
}

// A-42 INSTANCE 4, THE SORT KEY — the ranking half of the same root cause instance 3 fixed in
// wording. `data-changed` is the later of a row's two sides, and for a constant we ADDED rather
// than watched through a move that date is the day WE started watching. So "Most recently updated
// first" answered "what did we start watching recently" to a reader asking "what moved recently",
// on the exact question this lane exists to answer.
//
// WHY THIS AND NOT THE OTHER BRANCH. closeWhen offers two shapes: exclude first-pin dates from the
// key, or disclose that they are in it. Excluding is the worse trade — it would sink every
// never-moved row to the bottom of the one control a reader uses to survey the ledger, which is
// the same "trade an over-read for a silence" the instance-3 note refused. And disclosure ALONE is
// already shipped: the hint under the control has said since 2026-08-24 that the ordering cannot
// tell the two apart. A paragraph explaining that a control misranks is not a fixed control.
//
// So the fix uses what the page ALREADY KNOWS and does not act on. Every cell is rendered with a
// `kind` — `value`, `text`, or `first` — and every row already displays "no movement seen yet" for
// the last of those. The ordering ignored it. Now a row that this ledger has actually observed
// changing ranks above one it has only ever watched sit still, and inside each group the date
// orders as before. NOTHING IS HIDDEN and no row leaves the table: the never-moved rows follow the
// moved ones, still dated, still carrying their own label.
//
// `text` counts as moved. An editorial edit IS something we observed happen to the row, and this
// repo's standing position is that editorial drift is real drift; the row's own cell already says
// "bound unchanged", so the reader is told which kind it was. `expression` (BL-R4) counts too: the
// bound cell itself was edited.
const OBSERVED_KINDS = new Set(["value", "text", "expression"]);
export function hasMoved(upperKind, lowerKind) {
  return [upperKind, lowerKind].some((k) => OBSERVED_KINDS.has(k));
}

// THE SAME DEFECT ONE LEVEL IN, found by adversarial review on this diff BEFORE it was committed,
// and it is worth recording because the first fix was half a fix. Grouping by `moved` is not
// enough: a row joins the moved group if EITHER side changed, but `changed` is the newer of BOTH
// sides, so a first pin on the OTHER side becomes the row's sort date. Concretely — upper bound
// changed 2026-08-14, lower bound first pinned 2026-09-09: the row is genuinely a movement, and it
// would still rank above a real 2026-09-08 movement on the strength of a date that is just the day
// we started watching its other half. Inside the group, the original bug survived.
//
// So a moved row is ordered by the newest date among the sides that ACTUALLY moved, and first-pin
// dates never contribute. Never-moved rows keep ordering by `changed`, which for them is the only
// date there is and is honestly labelled as the tracking date.
//
// Deliberately a SEPARATE attribute rather than redefining `data-changed`: that one is documented
// and pinned as "the later of the row's two dates", A-42's own readCommand quotes it, and silently
// changing what a published attribute means is the kind of move this row exists to police.
export function movementDate(upperChanged, upperKind, lowerChanged, lowerKind) {
  let out = null;
  if (OBSERVED_KINDS.has(upperKind)) out = newerOf(out, upperChanged || null);
  if (OBSERVED_KINDS.has(lowerKind)) out = newerOf(out, lowerChanged || null);
  return out;
}

// The words a reader actually sees, and the reason this function exists at all. "last changed" was
// true and misleading: on 2026-08-24 two rows carried that day's date because upstream escaped a
// backslash, and a reader sorting by most-recently-updated met two records that had not moved.
// "value changed" and "text edited" are the same fact split along the only line this lane cares
// about. `kind === null` keeps the old neutral wording, which is the honest answer when the pin is
// new and there is nothing to compare it against.
//
// The `first` wording changed 2026-09-06 (A-42 instance 3), from "first pinned <d> — unchanged
// since" to "tracked since <d> — no movement seen yet". Both sentences are TRUE about our pinning;
// only the second is true about the RECORD. The old one asserted a property of the constant we have
// no standing to assert — we know nothing about what it did before we arrived — and on 2026-09-04
// it was live on constant 1b, the founding record, reading "unchanged since" at ONE DAY OLD while
// upstream's own 1b.md listed two superseded values as separate rows. It was also the page's most
// common sentence (418 of the rendered rows carried it), so the single most-repeated claim on our
// only user-visible surface was the one claim we could not support. The replacement keeps the date
// — deleting the disclosure to avoid the over-read would trade it for a silence, which is worse —
// and moves the subject from the record to our watching of it, which is the only thing we observed.
// Deliberately NOT fixed here: the data-changed sort key, which has the same root cause and is a
// RANKING question rather than a wording one. A-42 is explicit that they fail differently and are
// decided separately. The sort key was then fixed on its own in fa4b407 (movementDate, above), and
// A-42 closed 2026-09-11 with both halves done.
export function whenLabel(changed, kind) {
  if (kind === "value") return `value changed ${esc(changed)}`;
  if (kind === "text") return `text edited ${esc(changed)} — bound unchanged`;
  // BL-R4: same numerals, different bound cell. We do not interpret the expression, so we say what
  // we saw and claim nothing about whether the bound moved.
  if (kind === "expression") return `bound cell edited ${esc(changed)}`;
  if (kind === "first") return `tracked since ${esc(changed)} — no movement seen yet`;
  return `last changed ${esc(changed)}`;
}

// F-2 rotation 9 (2026-10-12). A label that says a row CHANGED, and then stops, was the slowest
// answer on the page: "bound cell edited 2026-09-26" on 1a sent a reader out through "source", then
// upstream's history, then the diff. So every label recording an observed change (value, text,
// expression) now links upstream's own commit history for that file. It asserts nothing about what
// the edit was; the prevExpect refusal above cell() still stands, and this is upstream's record, not
// ours. PINNED TO THE MIRROR'S SHA, never `main`: the pin fixes the history's CUTOFF at the commit we
// mirror, so the page a reader lands on cannot grow edits we have not seen. It does NOT make the
// first entry the edit this label dates: upstream may have edited other lines of the same file
// since (Codex review r1, 2026-10-12: 3a's pinned history opens on a prose edit), so the reader finds
// the dated edit in that list, not necessarily at its top. The label date is the day WE re-pinned,
// so upstream's own date for the commit can sit earlier.
// A URL this function cannot place (not upstream's raw constants path, or a sha that is not 40 hex)
// gets NO link rather than a guessed one.
//
// THE LINK IS ADDED AT THE HTML CALL SITES, NEVER INSIDE whenLabel(). whenLabel() also feeds the
// plain-text cite block (citation() above) and the constant pages esc() it, so markup inside it would
// print a literal `<a href=…>` into every copied citation. The selftest pins both halves.
const UPSTREAM_RAW_CONSTANTS = "https://raw.githubusercontent.com/teorth/optimizationproblems/main/constants/";
export function historyUrl(url, sha) {
  const u = String(url || "");
  if (!u.startsWith(UPSTREAM_RAW_CONSTANTS) || !/^[0-9a-f]{40}$/.test(String(sha))) return null;
  const file = u.slice(UPSTREAM_RAW_CONSTANTS.length);
  if (!/^[A-Za-z0-9_-]+\.md$/.test(file)) return null;
  return `https://github.com/teorth/optimizationproblems/commits/${sha}/constants/${file}`;
}

// F-2 rotation 10 (2026-10-12). 73 shown bound cells on 44 rows carried upstream's citation anchors
// as escaped text — `| $10^{143}$ | <a href="#Bru2002">[Bru2002]</a> |` — so a reader checking a
// number had to read HTML to find its source key. Upstream's own rendered page shows the link text,
// `[Bru2002]`, and that is what the DISPLAYED cell now shows. DISPLAY ONLY: the pin, the claims, the
// search haystack (data-find) and the plain-text citation keep the raw string, so the alarm and the
// filter still read exactly what upstream wrote. The rewrite is NARROW on purpose: only the one shape
// seen on all 130 live anchors, a fragment-only href and link text with no `<`. Any other shape (an
// external href, extra attributes, a nested tag) stays verbatim rather than being guessed at.
// A STATED LIMIT (Codex review r5): the match is on the literal substring, not on parsed Markdown or
// LaTeX, so that shape inside a code span or a formula would be rewritten too. No live pin has one
// (all 130 anchors' link text equals "[" + KEY + "]", reproduced 2026-10-12). Each constant page
// keeps the exact pinned row one tap away wherever the display differs from it.
const UPSTREAM_ANCHOR = /<a href="#[^"<>]*">([^<]*)<\/a>/g;
export function displayCell(row) {
  return String(row).replace(UPSTREAM_ANCHOR, "$1");
}

/** The dated label as HTML: linked to upstream history when it records an observed change. */
// `wrap` lets a caller keep its own existing treatment of the label text (the constant pages esc()
// it), so a label this does NOT link renders byte-identical to before.
export function whenHtml(changed, kind, hist, wrap = (s) => s) {
  const text = wrap(whenLabel(changed, kind));
  if (!hist || !OBSERVED_KINDS.has(kind)) return text;
  return `<a href="${esc(hist)}" title="upstream's history of this file, at the commit this ledger mirrors">${text}</a>`;
}

// A-104 (2026-11-14). On a phone, after a reader types in the filter, the matching cards start
// below the screen, so the dated label they came for is out of sight while the keyboard is up
// (measured 390x664, typing "sofa": first card at 558px). The page now repeats each matching row's
// labels in a short line under the search box. That line COPIES; it computes nothing: each side is
// the cell's own label ("Upper-bound row (last listed)", which says listing position, never "the
// record") and the exact text the cell's date line shows, built here from the same calls cell() makes.
// whenLabel() returns HTML-escaped text, and the cell renders it as HTML, so the reader sees it
// unescaped; unesc() undoes esc() once so the attribute carries the text the reader sees.
const unesc = (s) => String(s).replace(/&(amp|lt|gt|quot|#39);/g, (m, k) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" }[k]));
export function sideWhen(row, changed, kind, label) {
  return `${label}: ${!row ? "not pinned" : changed ? unesc(whenLabel(changed, kind)) : "date unknown"}`;
}
export const UPPER_LABEL = "Upper-bound row (last listed)";
export const LOWER_LABEL = "Lower-bound row (last listed)";
export function whenLine(r) {
  return `${sideWhen(r.upper, r.upperChanged, r.upperKind, UPPER_LABEL)} · ${sideWhen(r.lower, r.lowerChanged, r.lowerKind, LOWER_LABEL)}`;
}

// `label` is rendered as a data-label attribute and surfaced by CSS ::before ONLY below the
// card-stacking breakpoint, where <thead> is hidden. Without it a phone reader meets two code
// blocks with no way to tell the upper bound from the lower one — the column header is the only
// thing that distinguishes them, and stacking is what takes it away.
// THE PREVIOUS PINNED ROW IS DELIBERATELY NOT DISPLAYED, and this is the load-bearing decision on
// this page. It was displayed for one commit (3145ed9) as "our pinned row read X until then" and
// an adversarial review refuted it before the push, on a live case:
//
//   Brun's constant. Upstream APPENDED a row conditional on the Generalised Riemann Hypothesis
//   ($2.1594$, [D2025]) BELOW the unconditional $2.288513$ ([PT2018]). Both are still in the
//   table — 81a.md:13-14 — and upstream says in terms that they are not comparable. Our pin
//   tracks the LAST-LISTED row, so the pin changed while nothing was superseded. The page then
//   showed a reader who had cited $2.288513$ that it "read 2.288513 until then", which reads as
//   an improvement to a conditional bound nobody has proved unconditionally.
//
// The wording was not the defect and no rewording fixes it: a current value, a "value changed"
// date and a previous value form a from-to pair, and a from-to pair IS a movement claim whatever
// noun sits in the sentence. `prevExpect` is a LISTING POSITION we used to pin, never a
// superseded record, and the two coincide only sometimes — 8 of 8 live cases on 2026-09-01 were
// appends or restructures, not replacements. Commit 8a4192a refused this exact inference on this
// exact row; displaying it here would have published what that commit declined to.
//
// It stays in the SEARCH HAYSTACK (see findKey), because matching asserts nothing. A visitor who
// pastes $2.288513$ still lands on the row and reads the live table for themselves.
function cell(row, changed, kind, label, hist = null) {
  if (!row) return `<td class="none" data-label="${esc(label)}">not pinned</td>`;
  // Second half of review finding F1. Omitting the element when the date is null made "we could
  // not compute a date" indistinguishable from "this page does not date rows" — the zero-versus-
  // absent confusion this repo exists to police, on the page's own headline promise. Say it
  // explicitly instead. With the escaped-needle fix all 222 pins now date, so this path should be
  // unreachable in practice; it stays because the day it becomes reachable is the day it matters.
  const when = changed
    ? `<span class="when ${kind === "text" ? "text-only" : ""}">${whenHtml(changed, kind, hist)}</span>`
    : `<span class="when">date unknown</span>`;
  return `<td data-label="${esc(label)}"><code data-mark>${breakable(esc(displayCell(row)))}</code>${when}</td>`;
}

// A-101 (2026-11-10): a line may end after a / or a comma, never inside a number. Upstream writes an
// exact fraction or a tuple with no spaces ($1126…467/3738…200$, $(0.0299…,2.789…)$), so the cell's
// break-word rule split such a token wherever the column ended, mid-digit. A <wbr> after each / and ,
// gives the browser a place to break between two numbers first. It adds no character, so copied text
// and textContent (the search's haystack) stay the mirror text byte for byte. The page's search
// rebuilds a cell from text when it marks one, so its put() inserts the same <wbr> at the same places;
// the two must agree. Applied to escaped HTML: esc() emits neither character, so none lands in an entity.
// A token with no / or , and wider than its column (1c's 64-character SHA-256 hash) still breaks
// anywhere: it is a hash, not a number, and nothing short of a wider column fits it.
// A comma INSIDE a number is not a separator: one with a digit before it and exactly three digits after
// it is a thousands group (65a's 4,196,879), the same rule the A-101 measure script reads a number by,
// and it gets no break. The first draft broke after every comma and split 65a, which had read whole.
const isDigit = (ch) => ch >= "0" && ch <= "9";
export const breaksAfter = (t, i) => t[i] === "/" || (t[i] === "," &&
  !(isDigit(t[i - 1] || "") && isDigit(t[i + 1] || "") && isDigit(t[i + 2] || "") && isDigit(t[i + 3] || "") && !isDigit(t[i + 4] || "")));
export const breakable = (h) => {
  let out = "";
  for (let i = 0; i < h.length; i++) out += breaksAfter(h, i) ? `${h[i]}<wbr>` : h[i]; // code units, as the page's cuts() reads them
  return out;
};

// Every value cell in the constant's mirrored bound tables — not only the two rows we pin.
//
// WHY THIS EXISTS, measured 2026-09-04: the pinned pair plus prevExpect covers values that moved
// WHILE WE WATCHED. It does not cover a value already superseded in upstream's table when we first
// pinned it, and that is most of them. Two live misses, both of them the exact reader this page is
// for: "0.380876" — the Erdős minimum overlap value erdosproblems.com has shown since January,
// which C-7 pins as three records stale — returned ZERO matches, although it sits in 1b.md line 24,
// two rows above the row we pin. "246" for the bounded prime gap returned zero the same way:
// upstream ADDED 88a.md on 2026-09-02 with 240 already listed, so 246 was never a pin of ours.
// Same blind spot as npm run catches on an ADDED constant — every instrument keyed to our pin
// history is blind to a constant's past when we arrived after it.
//
// This asserts NOTHING. It is the search haystack, and the note above cell() already settles why
// that differs in kind from displaying a from-to pair: matching a string is not a claim that one
// number superseded another. Nothing here is pinned, dated, or displayed as a value — a visitor
// who pastes an old number lands on the row and reads the live table for themselves.
export function tableValuesFor(id, root = ROOT) {
  const f = join(root, "ledger", "teorth-optimizationproblems", "constants", `${id}.md`);
  let text;
  try { text = readFileSync(f, "utf8"); } catch { return []; }
  const out = new Set();
  for (const line of text.split(/\r?\n/)) {
    if (!line.trimStart().startsWith("|")) continue;
    const cell = boundCell(line).trim();
    // Separator rows (---), header rows and empty cells carry no digit and are dropped. A header
    // that happens to contain one is harmless: it can only make a row findable, never assert.
    if (!cell || !/\d/.test(cell)) continue;
    out.add(cell.toLowerCase());
  }
  return [...out];
}

// Hand-curated search aliases for a constant: values a reader may arrive HOLDING that no longer
// appear anywhere the haystack above can reach. The tableValues haystack reads the CURRENT mirrored
// table and upperPrev/lowerPrev come from GENERATED pin history, so a value that lived only in a
// hand claim's superseded `expect` disappears from the page the instant upstream rewrites the cell.
// That happened on 2026-09-05: upstream changed 1b's Haugland row from 0.380927 to 0.380926 and the
// older figure — still cited nine times in arXiv:2601.16175 — became unsearchable here the same day.
//
// Like tableValues, this ASSERTS NOTHING. It is not displayed, not pinned and not dated; it is a
// string the filter matches so a reader holding an old number lands on the row and reads the live
// table for themselves. Deliberately HAND-curated rather than derived from git history: deriving it
// would mean shelling `git log -S` per value per render, and the population worth carrying is a
// judgement about which numbers a reader plausibly holds, not every byte a cell has ever contained.
export function aliasesFor(id, claims) {
  const all = Array.isArray(claims) ? claims : claims.claims || [];
  const out = new Set();
  for (const c of all) {
    if (!c || !Array.isArray(c.searchAliases)) continue;
    if (!(c.url || "").includes(`constants/${id}.md`)) continue;
    for (const a of c.searchAliases) if (typeof a === "string" && a.trim()) out.add(a.trim().toLowerCase());
  }
  return [...out];
}

// The haystack the filter searches. It carries the constant's name and id AND the bound cells,
// current and superseded — because the page's own headline asks "is the number you cited still
// current?" and until today it could not be searched by a number at all. A reader holding a stale
// value is the reader most likely to have a problem worth telling us about, and they were the one
// reader the search could not serve. Substring matching means a truncated citation finds the full
// pinned value: "6.5143" hits "6.514326913930565372".
// A reader types a fraction the way the paper prints it — 117/370 — never the way LaTeX spells
// it, so every \frac{a}{b} and \dfrac{a}{b} in the haystack also enters it in the slash form.
// Without this the search serves the reader holding OUR MARKUP rather than the reader holding
// the number, which is the one reader the page exists for. Measured 2026-09-07 before the fix:
// 13 of 115 rows carried at least one fraction the plain form could not find — 74a's 117/370,
// 46a's 22/7, 12a's 19/10368 among them. Deliberately digits-only: \frac{\sqrt{3}}{4} has no
// slash form a reader would type, and inventing one would put a string in the haystack that
// matches nothing anybody holds.
export function fractionAliases(hay) {
  const out = [];
  for (const m of hay.matchAll(/\\d?frac\s*\{\s*(-?\d+)\s*\}\s*\{\s*(-?\d+)\s*\}/g)) {
    out.push(`${m[1]}/${m[2]}`);
  }
  return out;
}

// The same reader, the same defect, the other two notations they actually type. The fraction
// fix on 2026-09-07 served the reader holding 117/370; it left the reader holding sqrt(2) or
// 10^-335 with the empty state, because those forms exist on the page ONLY as LaTeX.
// Measured 2026-09-08 before this fix, from the BUILT page's own data-find attributes:
// 28 of 115 rows carried a radical or a power with no form a reader could type — 22 radical
// (1b, 2a, 3e, 6a, 10a, 10c, 17a, 18a, 19a, 20b, 24a, 35a, 41a, 41b, 43a, 47a, 57a, 59a, 73a,
// 74a, 82a, 83a) and 10 power (7b, 10a, 12a, 17a, 21a, 57a, 57b, 57c, 75a, 83a), four in both.
//
// SAME DISCIPLINE AS THE FRACTIONS, AND IT IS THE LOAD-BEARING PART: digits only, and pure
// TRANSLITERATION — never arithmetic. \sqrt{2} enters as sqrt(2), never as 2.414. Computing a
// decimal would put a number in the haystack that no source asserts and that no pin backs,
// which is the auto-asserting-a-record trap this repo refuses everywhere else. \sqrt{x} and
// \sqrt{\log n} get nothing, for the reason the fraction rule gives: inventing a form that
// matches nothing anybody holds is worse than the gap.
//
// BOTH SPELLINGS, because the filter is a substring match: a reader types sqrt(2) or sqrt2 and
// neither contains the other.
export function radicalAliases(hay) {
  const out = [];
  for (const m of hay.matchAll(/\\sqrt\s*\{\s*(\d+)\s*\}/g)) {
    out.push(`sqrt(${m[1]})`, `sqrt${m[1]}`);
  }
  return out;
}

// 10^{-335} is typed 10^-335. Negative exponents are the common case here — they are how this
// corpus writes a bound just above a threshold — so the sign is part of the alias, not stripped.
export function powerAliases(hay) {
  const out = [];
  for (const m of hay.matchAll(/(\d+)\s*\^\s*\{\s*(-?\d+)\s*\}/g)) {
    out.push(`${m[1]}^${m[2]}`);
  }
  return out;
}

export function findKey(r) {
  const cells = [r.upper, r.lower, r.upperPrev, r.lowerPrev]
    .filter(Boolean)
    .map((s) => boundCell(s).trim());
  // The raw title AND, when it differs, the reviewed plain one (2026-11-05): a reader may paste
  // either upstream's LaTeX or the name as this page now prints it.
  const plain = plainTitle(r.title);
  const base = [r.title, ...(plain !== r.title ? [plain] : []), r.id, ...cells, ...(r.tableValues || []), ...(r.aliases || []), ...(r.pinnedValues || [])]
    .filter(Boolean).join(" ").toLowerCase();
  const typed = [...fractionAliases(base), ...radicalAliases(base), ...powerAliases(base)];
  const extra = [...new Set(typed)].filter((f) => !base.includes(f));
  return extra.length ? `${base} ${extra.join(" ")}` : base;
}

// A-100 (2026-11-08): SAY WHY AN OLDER NUMBER MATCHED, AT THE MOMENT IT DOES.
//
// The page's headline move is pasting the number you once cited. When that number sits in an
// earlier row of the mirrored table (0.380868 on 1b, two rows above the shown 0.3808585504), the
// row matched through tableValues and the only word on screen was "nothing highlighted", beside a
// different number. Found by the 2026-11-07 journey walk (docs/journey-walk-2026-11-07.md).
//
// The haystack has many sources (findKey above), and two review rounds on 2026-10-13 refuted
// wording that GUESSED which one a no-highlight match came from. So this does not guess: the row
// carries its own table values and its own shown rows, and the sentence fires only when the typed
// text is IN one of the table values and in NEITHER shown row, the row drew no highlight, and the
// search was the reader's own text rather than A-80's shortened form. Every other no-highlight
// match keeps the count line alone. The wording is listing position only: it never says
// superseded, older, newer or the record, because a table row above the last-listed one is not
// thereby a superseded bound (see the note above cell()).
//
// data-table holds the raw first cells tableValuesFor reads (lowercased, as the filter already
// searches them); data-shown holds the two shown rows whole, so a reference key typed from a shown
// row also suppresses the sentence, which fails toward silence. A row with no table values carries neither attribute and no sentence.
function olderAttrs(r) {
  const table = r.tableValues || [];
  const pinned = r.pinnedValues || [];
  if (!table.length && !pinned.length) return "";
  const shown = [r.upper, r.lower].filter(Boolean).map((s) => String(s).toLowerCase());
  // The separator is written as &#10; so index.html stays one line per row; getAttribute decodes it.
  const attr = (a) => esc(a.join("\n")).replace(/\n/g, "&#10;");
  return `${table.length ? ` data-table="${attr(table)}"` : ""}${pinned.length ? ` data-pinned="${attr(pinned)}"` : ""} data-shown="${attr(shown)}"`;
}

// A-45 (2026-12-03): the sentence for a match through a value THIS LEDGER PINNED earlier, which the
// table sentence above cannot give, because that sentence reads only the first cells of the mirrored
// tables (81a's 2.288513 is in no first cell; it survives only in a comment cell). It claims only that
// the typed text appears in an earlier pin this ledger kept for the constant: Codex r1 and r2 each
// refuted a provenance claim ("pinned as the last-listed row of this constant's table") that the pin
// history alone cannot back, so the sentence claims less rather than growing a filter (portable rule
// 2). It never says improved, superseded, older or the record. The table sentence wins when both could
// fire, because a value still in a first cell of the mirrored tables is the stronger, checkable statement.
function pinnedLine(r) {
  if (!(r.pinnedValues || []).length) return "";
  return `<p class="older" data-pinned-line hidden>“<span data-pinned-q></span>” appears in an earlier pin this ledger kept for this constant, but not in the last-listed rows shown here now. <a href="${esc(REPO)}/blob/main/ledger/teorth-optimizationproblems/constants/${esc(r.id)}.md">Read the file</a> before citing it.</p>`;
}

// Round 0 (2026-11-08) narrowed the wording to what tableValuesFor reads: the first cell of EVERY
// table row in the constant's mirrored file, which can hold several tables and a header with a
// digit. So "a table row of this constant's mirrored file", never "the table". The link goes to OUR
// mirrored copy (the same file the name link opens), because upstream's live file can differ.
function olderLine(r) {
  if (!(r.tableValues || []).length) return "";
  return `<p class="older" data-older hidden>“<span data-older-q></span>” appears in a table row of this constant's mirrored file, but not in the last-listed rows shown here. <a href="${esc(REPO)}/blob/main/ledger/teorth-optimizationproblems/constants/${esc(r.id)}.md">Read the file</a> before citing it.</p>`;
}

// THE QUIET-STRETCH FIGURE IS DERIVED, NOT TYPED, AND IT SAYS WHAT IT EXCLUDES (2026-09-22).
//
// The note used to say "The longest such quiet stretch so far was nine days." Two separate defects,
// and the first draft of this block misdiagnosed them — it claimed that figure "went false on
// 2026-09-15", which under the completed-gap definition adopted here it never did: 9 days was the
// longest completed gap then and still is. What is actually wrong with the old sentence:
//   (a) it was TYPED, so nobody could re-derive it and it would go stale silently after the next
//       snapshot, exactly like the roster count in finding F5 below; and
//   (b) it invited a comparison it never disclosed. The reader sees "last CHANGED 2026-09-05" at the
//       top of the same note, and on 2026-09-22 the OPEN stretch is 17 days against a stated maximum
//       of 9. A stranger with a calendar concludes the page is abandoned, which is the exact
//       conclusion this paragraph exists to prevent, and the reassurance inverts precisely on the
//       days a reader would be worried.
// So the figure is derived from the dates the COMMITTED manifest changed, over COMPLETED gaps only,
// AND the sentence says the open stretch is not counted. Completed gaps keep it dependent on
// committed history and never on today's date: a figure keyed to "now" would make --check fail the
// day after any regeneration, which is a permanently-red alarm and this repo's founding defect.
export function longestQuietStretch(dates) {
  const days = [...new Set((dates || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
  if (days.length < 2) return null;
  let best = null;
  for (let i = 1; i < days.length; i++) {
    const gap = Math.round((Date.parse(`${days[i]}T00:00:00Z`) - Date.parse(`${days[i - 1]}T00:00:00Z`)) / 86400000);
    if (!best || gap > best.days) best = { days: gap, from: days[i - 1], to: days[i] };
  }
  return best;
}

// Null, never a guess, when history cannot be read. A shallow clone (CI checks out at depth 1) sees
// one commit, so this returns ONE date if that commit happens to touch the manifest and ZERO lines
// if it does not; both paths end at null through longestQuietStretch(), and the page then prints no
// figure at all rather than a wrong one. `--check` never runs on a SHALLOW runner: reverify.yml runs
// the selftest only, and the CI `--check` lives in page-check.yml, which checks out at fetch-depth 0
// (2026-10-05, A-31/A-72), so no runner judges the page against a history it cannot see.
export function manifestChangeDates(root = ROOT) {
  try {
    const out = execFileSync(
      "git",
      ["log", "--format=%ad", "--date=short", "--", "ledger/teorth-optimizationproblems/manifest.json"],
      { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
    return out ? out.split(/\r?\n/) : null;
  } catch {
    return null;
  }
}

/**
 * THE PRODUCTION PATH, exported so the selftest drives the SAME call `main` makes (adversarial
 * review, 2026-09-22). Until this existed, `main` composed the two functions inline and nothing
 * asserted the composition: replacing that call with the hard-coded literal
 * `{ days: 9, from: "2026-08-14", to: "2026-08-23" }` — the very figure this change removed —
 * passed --selftest, --check AND the whole offline battery. The derivation was tested; the WIRING
 * was not, which is the only part a regression would touch.
 */
export function quietForRender(root = ROOT) {
  return longestQuietStretch(manifestChangeDates(root));
}

/**
 * THE WHOLE PRODUCTION RENDER, in one exported function, so the selftest drives the same path
 * `main` does. Keeping this inside `main` is what let the review's mutation hide: a hard-coded
 * literal swapped in for the derived call passed every gate, because every test called renderHtml
 * directly and nothing tested the CALL SITE. `main` now does no composing of its own.
 */
export function buildIndexHtml(root = ROOT, { firstScreen = FIRST_SCREEN } = {}) {
  const claims = JSON.parse(readFileSync(join(root, "ledger", "claims.json"), "utf8"));
  const manifest = JSON.parse(readFileSync(join(root, "ledger", "teorth-optimizationproblems", "manifest.json"), "utf8"));
  // The date shown is the MIRROR's fetch date, not "now" — see the note in the entry point below.
  const on = String(manifest.fetchedAt || "").slice(0, 10) || "an unrecorded date";
  const manualCount = (claims.claims || claims).filter((c) => c.manual === true).length;
  return { html: renderHtml(buildRows(claims), manifest, on, manualCount, quietForRender(root), firstScreen), claims, manifest };
}

// THE FIRST-SCREEN FLAG (design rollout, 2026-11-17 MT; A-110). Every push to main publishes, so the
// switch is a COMMITTED BUILD-TIME VALUE, never a query string, cookie or client script: "classic" is
// the page as it was before the design pass, byte for byte; "handbook" is variant c of the design pass
// (the table set as a handbook page), which David picked on the blind review page. Turning it on or off
// is editing this one line, re-rendering index.html and pushing both; rollback is the same edit back.
// renderHtml() chooses each handbook piece in its template (the stylesheet addition, the masthead and
// headline, the label and placeholder, the Browse control, the empty state and the Browse script). The
// pieces were ported from the design pass's scratch generator (retired with this port), with two of
// the turn-on fixes A-110 recorded: the search field carries the brand accent at rest, and the phone
// layout's cell labels are sentence case, not uppercase and tracked. Visitor sentences are the
// claims-passed wording from that pass, unchanged.
export const FIRST_SCREEN = "handbook";

// THE FRONT PAGE'S FEED LINE (A-108 delivery, 2026-11-28). The all-constants feed (changes.xml) shipped
// on 2026-11-27 linked only from the constant pages, so a visitor who never opened one could not find
// it. Both page variants carry this line after the count and outside the pinned first-screen block, plus
// an Atom alternate link in the head. Both hrefs are relative, like the index's other links to its own
// pages, so the page still names no absolute address it could fetch. The wording narrows the reviewed
// "Watch this constant" line on the constant pages; it claims no more than that line does. A function,
// not a constant: render-constant-pages.mjs imports this module, so when it is the entry point this file
// evaluates before ALL_FEED exists, and a top-level read of it would throw.
// Codex r1 on 38d8f76 narrowed three clauses: the link covers the whole list even while a search hides
// rows; versions are walked on the main line only; and the date is the recording commit's, not the
// day a bound moved. The head link carries its own title because the feed's title ("changes to their
// pinned bound rows") also counts a citation edit that makes no entry.
export const INDEX_FEED_LINK_TITLE = "Bounds Ledger: recorded changes to the pinned bound cells of the main list";
// Codex r2 on 910e1ed narrowed the same sentence again ("names" the constant: it gives only the id; the
// author date; a pin missing from one version yields no entry). The same class twice, so the shape
// changed instead of the wording: this line no longer describes when an entry is made or what it
// carries. It points at the feed, whose own subtitle (FEED_SUBTITLE, claims-reviewed 2026-11-27)
// states that rule, and keeps only two facts the template guarantees: one feed per constant page, and
// no entry quotes a bound cell.
// A-126: what upstream's asterisk means, in upstream's defining clause (pinned in
// scripts/lib/star-definition.mjs), with a link to upstream's README at the mirrored commit. The render
// refuses when the mirrored README does not contain upstream's whole defining sentence byte for byte;
// that is all the check promises (shape and why: the lib's header).
export function indexStarNote(sha, def = loadStarDefinition()) {
  return `<p class="star"><strong>What upstream&rsquo;s asterisk means.</strong> ${starSentenceHtml(def, sha, esc)}</p>`;
}

export const indexWatchLine = () =>`<p class="watch"><a href="${ALL_FEED}">Watch the whole list in one Atom feed</a>, or follow one constant from its own page. Each feed&rsquo;s description says what produces an entry; no entry quotes a bound cell.</p>`;
export const FIRST_SCREENS = ["classic", "handbook"];

const HANDBOOK_CSS = `
:root{--display:"Palatino Linotype",Palatino,"Iowan Old Style","Book Antiqua",Georgia,serif}
@media(prefers-color-scheme:light){:root{--bg:#fbfcfe;--fg:#14181f;--muted:#566072;--line:#dde2ea;--code:#f2f5fa;--accent:#0b5fff}}
h1,.mast{font-family:var(--display)}
h1{font-weight:700;letter-spacing:-.01em}
.mast{font-size:1.25rem;font-weight:700;margin:0 0 1.5rem;padding-bottom:.5rem;border-bottom:3px double var(--fg)}
a{color:var(--fg);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:.15em}
tbody th>a:first-child{font-family:var(--display);font-size:1.125rem;font-weight:700;text-decoration:none}
tbody th>a:first-child:hover,tbody th>a:first-child:focus{text-decoration:underline}
thead th{text-transform:none;letter-spacing:0;font-size:.875rem;font-weight:600;color:var(--fg);border-bottom:3px double var(--fg)}
.scroll,tr,input,select,.note,.empty,.near,code,.copy{border-radius:2px}
input[type=search]{border:1px solid var(--accent);box-shadow:0 1px 2px rgb(20 30 60 / .08)}
input[type=search]:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
td>code{background:none;border-left:1px solid var(--line);border-radius:0;padding:.1rem 0 .1rem .6rem}
.id{font:inherit;font-size:.8125rem}
.when{display:inline-block;margin-top:.5rem;font-size:.8125rem;color:var(--muted)}
.when:has(a){color:var(--fg);background:var(--bg);border:1px solid var(--fg);padding:.1rem .5rem}
.when a{color:inherit;text-decoration:none}
.when a:hover,.when a:focus{text-decoration:underline}
.empty,.near,.note{border:0;border-left:1px solid var(--fg);border-radius:0}
.cite summary,.copy{color:var(--fg)}
.browse{margin:.75rem 0 0;font-size:.875rem}
.browse[hidden]{display:none}
.browse button{font:inherit;color:var(--fg);background:none;border:0;padding:0;text-decoration:underline;text-underline-offset:.15em;cursor:pointer;min-height:24px}
@keyframes settle{from{opacity:0;transform:translateY(4px)}}
@media(prefers-reduced-motion:no-preference){.answer:not([hidden]),.empty:not([hidden]),.near:not([hidden]){animation:settle .16s ease-out}}
.v-c .mast{margin:0 0 .75rem}
.v-c h1{font-size:1.375rem;line-height:1.3;font-weight:400;max-width:62ch;margin:0 0 1rem}
.v-c .fresh{font-size:.875rem}
.v-c .scroll{border:0;border-top:1px solid var(--fg);border-radius:0;margin-top:.5rem}
.v-c th,.v-c td{padding:.75rem}
@media not all and (max-width:60rem){.v-c.wrap{padding-top:1.5rem}.v-c .controls{align-items:flex-end}}
@media(max-width:60rem){td[data-label]::before{font-size:.875rem;font-weight:600;letter-spacing:0;text-transform:none;color:var(--fg)}}
`;

const HANDBOOK_EMPTY = (askHref) => `<div class="empty" id="empty" hidden>
<p><strong>No entries match this search.</strong><span id="emptyq" hidden></span></p>
<p>This page lists the constants mirrored from <a href="https://github.com/teorth/optimizationproblems">teorth/optimizationproblems</a>. Search matches listed names, ids, pinned value text, and digit-bearing value text extracted from the mirror, so a match can come from a row higher in a constant&rsquo;s table or from a value pinned earlier, and part of a number is enough. Some alternate spellings also match. The index search does not index reference or comment columns.</p>
<p>Try the constant&rsquo;s listed name or id, or clear the search to see every entry. No match tells you only that the search found no entry.</p>
<p>Small Ramsey numbers are on <a href="ramsey.html">their own page</a>.</p>
<p><a id="emptyask" href="${askHref}">Tell us what you were looking for</a> (opens a GitHub issue draft carrying your search term; submitted issues are public).</p>
</div>`;

// The control ships hidden and the script that wires it reveals it, so a reader without scripts never
// meets a button that does nothing (the copy-citation control's rule; review r1 on 6e82d48, finding 6).
export const HANDBOOK_BROWSE_SCRIPT = `<script>(function(){var b=document.getElementById('browse'),w=document.getElementById('browsewrap'),q=document.getElementById('q');if(!b||!w||!q)return;b.addEventListener('click',function(){q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));});w.hidden=false;})();</script>`;


// manualCount is DERIVED and passed in, never hard-coded — review finding F5. The footer used to
// say "Two claims", a roster count baked into a generated page, which drifts silently the day a
// third manual claim joins. Same class as the README state block this repo already generates
// rather than types. Defaults to null so an omitted count prints a countless sentence instead of
// a wrong number.
export function renderHtml(rows, manifest, generatedOn, manualCount = null, quiet = null, screen = "classic") {
  // The first-screen flag is applied HERE, in the template, never by parsing rendered HTML: two review
  // rounds (r1 and r2 on 6e82d48 / 57f233e) each found a new HTML shape that slipped past a matcher
  // over the rendered page, so the matcher was replaced by choosing the markup where it is written.
  if (!FIRST_SCREENS.includes(screen)) throw new Error(`first screen: unknown mode ${JSON.stringify(screen)}; expected one of ${FIRST_SCREENS.join(", ")}`);
  const hb = screen === "handbook";
  // The handbook headline and Browse control state a count; an empty render would publish "0
  // mathematical constants", so it refuses, as the retired transform did (review r3 on da45cba).
  if (hb && rows.length === 0) throw new Error("first screen: the render has no entries; refusing a handbook page that counts zero constants");
  const quietSentence = quiet
    ? ` The longest COMPLETED stretch between two changes so far was ${esc(String(quiet.days))} days (${esc(quiet.from)} to ${esc(quiet.to)}); the stretch running from the date above is still open and is not counted here.`
    : "";
  const manualPhrase = manualCount === null
    ? "Some claims cite"
    : manualCount === 1
      ? "One claim cites"
      : `${manualCount} claims cite`;
  // NOTE on the CSS below, review finding F4: thead th deliberately carries NO position:sticky.
  // It was there and was inert — sticky binds to the nearest SCROLLING ancestor, which is the
  // .scroll overflow-x wrapper, so at scrollY 2000 the header sat 1450px above the viewport.
  // Removed rather than repaired by giving .scroll a max-height, because that trades a header
  // nobody sees for a vertical scroll region on mobile, and the render check that would settle
  // which is better is one I cannot run here. Dead CSS promising behaviour the page lacks is worse
  // than no promise. This note lives in the SOURCE, not in a CSS comment: the first version of it
  // sat inside the style template literal and shipped the whole explanation to every visitor.
  // NOTE on .ours/.read/.tried (A-64, 2026-10-02): their max-width is a LENGTH on desktop, never a
  // percentage. `width:max-content;max-width:100%` looks capped and is not: inside a table cell a
  // percentage max-width does not limit the width the cell asks for, so the longer badges of
  // 2026-10-01 set the name column to 1055px of a 1058px box and pushed both bound columns out of
  // view. The card layout below the breakpoint is not a table, so there 100% is a real cap and is
  // restored. Nothing in the selftest can see a layout; the proof is a browser read at 1440.
  // NOTE on the breakpoint (A-66, 2026-10-02): the card layout starts at 60rem, not at the table's
  // own 56rem minimum. The scroll box is narrower than the viewport by the wrap's side padding and
  // its own border (about 42px), so with both at 56rem the box was under 896px from 897 to about
  // 938 wide and the table scrolled sideways inside it.
  // NOTE on the order (A-67, 2026-10-02): the filter, a one-sentence freshness line, the count and
  // the table come straight after the lede; the snapshot note and the two hints sit below the table
  // in #notes, moved and not reworded. A number pasted into the filter used to land its row 709px
  // (desktop) to 929px (phone) below the box. The freshness line repeats the note's own date fact so
  // the first screen still says this is a snapshot and where the live read is.
  // NOTE on the card order (A-68, 2026-10-02): below the breakpoint the row's th is display:contents
  // and the row a flex column, so the name and id stay on top, the bound cells come next, and the
  // badges (.ours/.read/.tried, which carry their own numbers, e.g. "another row, 12.63") follow the
  // bound cells. A phone reader who pasted 10.02 used to meet 12.63 first and their own value 21px
  // below the 393x659 fold. Only the VISUAL order moves: the DOM order, and with it reading and focus
  // order, is unchanged, and the badges stay inside the th. Measured in Chromium that the row keeps
  // its rowheader with display:contents; Safari is not measured. A th with no box cannot carry the
  // landed-row marker (tr:target th's inset shadow), so the card layout puts it on the tr and clears
  // the cells' own target background, which would paint over the stripe. With the th's padding gone
  // the badges' cap subtracts their two .8rem margins (review round 1, 2026-10-02). Screen-reader
  // order still read the badge before the values after this change; A-69 (2026-10-13, the reading-
  // order note below) replaced the ordered th badges with a card-only copy in the links cell. The trimmed .wrap
  // and .lede spacing here is the last few pixels; the freshness line and its not-the-record caveat
  // are untouched.
  // NOTE on the row controls (A-70, 2026-10-04): below the breakpoint the source / page / looks wrong?
  // links and the cite summary each carry a 44px min-height and .7rem of vertical padding, so each is
  // a touch target of at least 44px (they measured 20 to 22px tall under iPhone 15 emulation). The
  // links are inline-block so both take up layout space rather than overlapping the cell above. The copy-citation
  // button is inserted by the SECOND script, never written into the markup, so a reader without
  // scripts never meets a button that does nothing. It copies the cite block's own textContent, so
  // the copied text cannot drift from the shown text. When the clipboard refuses, it selects the
  // block instead and says so, leaving the reader's own Copy to finish the job. ONE try around the
  // whole call chain (review round 2): a missing API, a synchronous throw or a result with no usable
  // .then all land on that fallback. "Copied" means exactly that the browser's clipboard promise
  // fulfilled; nothing here can tell a non-conforming promise that lies, and the page does not claim to.
  // ONLY THE LATEST PRESS WRITES THE LINE (review round 3): a slower, older press that settles after a
  // newer one is ignored, so the line always reports the reader's last press. The 44px is a
  // min-height in px (round 3), so it holds whatever the reader's default font size is; the rem
  // padding only centres the text.
  // NOTE on the reading order (A-69, 2026-10-13): CSS order moves boxes, never the accessibility
  // tree, so A-68's card order left a screen reader hearing the badges ("another row, 12.63") before
  // the bound cells. The badges are therefore emitted TWICE: inside the th, shown on the desktop
  // table, and at the head of the links cell, shown only on the card layout. Each layout hides the
  // other copy with display:none, which takes it out of the accessibility tree and the focus order,
  // so each layout exposes exactly one copy, in the order it is drawn. One string feeds both copies,
  // and the selftest asserts they are byte-identical on every row, so they cannot drift.
  // NOTE on the marks (A-69): name, id and the two bound cells carry data-mark, the only elements the
  // filter may highlight in. Each holds a single text node, and the script restores that text before
  // every search, so a mark is only ever drawn around text the reader can see.
  const sha = String(manifest.sha);
  const body = rows.map((r) => {
    const name = plainTitle(r.title);
    const badges = `${reportLinks(r)}${r.audit?.kind === "tried" ? `<a class="tried" href="c/${esc(r.id)}.html" aria-label="${esc(name)}: ${esc(r.audit.text)}. We have no reading we can match today to what is named here or to the rows shown here, so none of those numbers is checked. Open its page for the row and what we tried">${esc(r.audit.text)}</a>` : r.audit ? `<a class="read read-${esc(r.audit.verdict.toLowerCase())}" href="c/${esc(r.id)}.html" aria-label="A bound row of ${esc(name)}: ${esc(r.audit.text)}. Open its page for which row and what was read">${esc(r.audit.text)}</a>` : ""}${r.oai && r.oai.length ? `<a class="oai" href="c/${esc(r.id)}.html" aria-label="${esc(name)}: ${esc(badgeText(r.oai))}. Open its page for the claim, its Lean statement and what we checked">${esc(badgeText(r.oai))}</a>` : ""}`;
    return `<tr id="c-${esc(r.id)}" data-find="${esc(findKey(r))}"${olderAttrs(r)} data-changed="${esc(r.changed || "")}" data-moved="${r.moved ? "1" : "0"}" data-moved-date="${esc(r.movedDate || "")}" data-when="${esc(whenLine(r))}">
<th scope="row"><a href="${esc(REPO)}/blob/main/ledger/teorth-optimizationproblems/constants/${esc(r.id)}.md" data-mark>${esc(name)}</a><a class="id" href="#c-${esc(r.id)}" aria-label="Permalink to ${esc(name)}" data-mark>${esc(r.id)}</a>${badges}</th>
${cell(r.upper, r.upperChanged, r.upperKind, UPPER_LABEL, historyUrl(r.url, sha))}
${cell(r.lower, r.lowerChanged, r.lowerKind, LOWER_LABEL, historyUrl(r.url, sha))}
<td class="src">${badges ? `<div class="later">${badges}</div>` : ""}${olderLine(r)}${pinnedLine(r)}<a href="${esc(readable(r.url))}">source</a> · <a href="c/${esc(r.id)}.html" aria-label="The page for ${esc(name)}">page</a> · <a href="${esc(flagUrl(r, sha))}" aria-label="Report a problem with ${esc(name)}">looks wrong?</a> · <details class="cite"><summary aria-label="How to cite ${esc(name)}">cite</summary><code>${esc(citation(r, sha))}</code></details></td>
</tr>`;
  }).join("\n");

  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Ctext y='13' font-size='13'%3E%E2%88%91%3C/text%3E%3C/svg%3E">
<title>${esc(INDEX_TITLE)}</title>
<meta name="description" content="${esc(INDEX_DESCRIPTION)}">
<link rel="canonical" href="${esc(SITE)}">
<link rel="alternate" type="application/atom+xml" title="${esc(INDEX_FEED_LINK_TITLE)}" href="${esc(ALL_FEED)}">
${ogMeta(INDEX_TITLE, INDEX_DESCRIPTION, SITE)}
<style>
:root{--bg:#fff;--fg:#16181d;--muted:#5c6370;--line:#e3e6ea;--accent:#0b5fff;--code:#f6f7f9}
@media(prefers-color-scheme:dark){:root{--bg:#14161a;--fg:#e8eaed;--muted:#9aa1ac;--line:#2b2f36;--accent:#7aa2ff;--code:#1c1f25}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.wrap{max-width:1100px;margin:0 auto;padding:2.5rem 1.25rem 5rem}
h1{font-size:1.7rem;line-height:1.25;margin:0 0 .4rem}
.lede{color:var(--muted);margin:0 0 1.5rem;max-width:62ch}
a{color:var(--accent)}
.note{border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:6px;padding:.85rem 1rem;margin:0 0 1.5rem;font-size:.92rem;max-width:78ch}
.note p{margin:.35rem 0}
label{display:block;font-size:.85rem;color:var(--muted);margin:0 0 .35rem}
input,select{width:100%;padding:.6rem .7rem;font-size:1rem;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg)}
.controls{display:flex;flex-wrap:wrap;gap:.9rem 1.5rem;align-items:flex-end}
.ctl{flex:0 0 auto}
.ctl.grow{flex:1 1 18rem;max-width:26rem}
.fresh{font-size:.85rem;color:var(--muted);margin:.9rem 0 0;max-width:78ch}
.count{font-size:.85rem;color:var(--muted);margin:.9rem 0 .3rem}
.watch{font-size:.85rem;color:var(--muted);margin:0 0 .6rem;max-width:78ch}
#notes{margin-top:2rem}
.hint{font-size:.8rem;color:var(--muted);margin:0 0 1.1rem;max-width:72ch}
.empty{border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:6px;padding:.85rem 1rem;margin:0 0 1.5rem;font-size:.92rem;max-width:78ch}
.empty p{margin:.35rem 0}
#emptyq{font-weight:600}
.empty[hidden]{display:none}
.near{border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:6px;padding:.6rem 1rem;margin:0 0 1rem;font-size:.92rem;max-width:78ch}
.near p{margin:.35rem 0}
.near[hidden]{display:none}
.answer{font-size:.88rem;margin:.7rem 0 0;max-width:78ch}
.answer p{margin:.3rem 0}
.answer[hidden]{display:none}
.scroll{overflow-x:auto;border:1px solid var(--line);border-radius:8px}
table{border-collapse:collapse;width:100%;font-size:.9rem;min-width:56rem}
th,td{text-align:left;vertical-align:top;padding:.6rem .75rem;border-bottom:1px solid var(--line)}
thead th{background:var(--bg);font-size:.78rem;letter-spacing:.03em;text-transform:uppercase;color:var(--muted)}
tbody th{font-weight:600;min-width:15rem}
.id{display:block;font:12px ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--muted);text-decoration:none;width:max-content}
.ours{display:block;margin-top:.25rem;font-size:12px;color:var(--muted);width:max-content;max-width:22rem}
.read{display:block;margin-top:.25rem;font-size:12px;width:max-content;max-width:22rem}
.read-unresolved::before,.read-defective::before{content:"⚠ "}
.read-defective{font-weight:600}
.tried{display:block;margin-top:.25rem;font-size:12px;width:max-content;max-width:22rem;color:var(--muted);font-style:italic}
.oai{display:block;margin-top:.25rem;font-size:12px;width:max-content;max-width:22rem}
.id:hover,.id:focus{text-decoration:underline}
tr:target th{box-shadow:inset 3px 0 0 var(--accent)}
tr:target>*{background:var(--code)}
code{display:block;font:12.5px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--code);padding:.4rem .5rem;border-radius:4px;white-space:pre-wrap;word-break:break-word}
.when{display:block;font-size:.75rem;color:var(--muted);margin-top:.3rem}
.when.text-only{font-style:italic}
.none{color:var(--muted);font-style:italic}
.src{white-space:nowrap}
.cite{display:inline-block;vertical-align:top}
.cite summary{cursor:pointer;color:var(--accent)}
.cite code{display:block;white-space:pre-wrap;margin-top:.4rem;padding:.5rem;background:var(--code);font-size:.8rem;line-height:1.45;max-width:40rem;user-select:all}
.copy{margin-top:.4rem;padding:.3rem .7rem;font:inherit;font-size:.85rem;color:var(--accent);background:var(--bg);border:1px solid var(--line);border-radius:6px;cursor:pointer}
.copied{margin-left:.6rem;font-size:.8rem;color:var(--muted)}
footer{margin-top:2.5rem;padding-top:1.25rem;border-top:1px solid var(--line);color:var(--muted);font-size:.85rem;max-width:78ch}
tr[hidden]{display:none}
tr[hidden] *::before{content:none!important}
.later>*::before{content:none}
.later{display:none}
.older{white-space:normal;margin:0 0 .45rem;font-size:.85rem;max-width:24rem}
.older[hidden]{display:none}
.src .older a{display:inline;padding:0;min-height:0}
mark{background:#fff2a8;color:#16181d;border-radius:2px;padding:0 1px}
@media not all and (max-width:60rem){
.wrap{max-width:82.5rem}
table{table-layout:fixed}
thead th:nth-child(1){width:13rem}
thead th:nth-child(4){width:16.5rem}
.ours,.read,.tried,.oai{max-width:100%;overflow-wrap:break-word}
.cite[open]{display:block;margin-top:.4rem}
}
@media(max-width:60rem){
.scroll{overflow-x:visible;border:0;border-radius:0}
table{min-width:0;display:block}
thead{display:none}
tbody{display:block}
tr{display:block;border:1px solid var(--line);border-radius:8px;margin:0 0 .75rem}
th,td{display:block;border-bottom:0;padding:.45rem .8rem}
tbody th{min-width:0;padding-top:.7rem}
.ours,.read,.tried,.oai{max-width:100%}
tbody tr{display:flex;flex-direction:column}
tbody th{display:contents}
tbody th>*{order:0;margin-left:.8rem;margin-right:.8rem}
tbody th>a:first-child{padding-top:.7rem}
tbody td{order:1}
tbody th>.ours,tbody th>.read,tbody th>.tried,tbody th>.oai{display:none}
tbody th>.read::before{content:none}
tbody td.src{order:3}
.later{display:block;margin:0 .3rem}
.later>.read-unresolved::before,.later>.read-defective::before{content:"⚠ "}
.src .later>a{display:block;padding:0;min-height:0;margin:0 0 .45rem}
tr:target{box-shadow:inset 3px 0 0 var(--accent);background:var(--code)}
tr:target>td{background:none}
.lede{margin-bottom:1rem}
td[data-label]::before{content:attr(data-label);display:block;font-size:.72rem;letter-spacing:.03em;text-transform:uppercase;color:var(--muted);margin-bottom:.3rem}
.src{white-space:normal;padding:0 .5rem}
.src a,.cite summary{padding:.7rem .3rem;min-height:44px}
.src a{display:inline-block}
.copy{min-height:44px;margin-left:.3rem}
.cite code{max-width:none}
.wrap{padding-top:1rem}
.controls{gap:.6rem 1.5rem}
.ctl{min-width:0;max-width:100%}
.fresh{margin-top:.6rem}
.count{margin:.5rem 0 .3rem}
.ctl:not(.grow){display:flex;align-items:center;gap:.6rem;flex:1 1 100%}
.ctl:not(.grow) label{margin:0;white-space:nowrap}
.ctl:not(.grow) select{width:auto;flex:1 1 auto;min-width:0}
}
${hb ? HANDBOOK_CSS : ""}</style>
<div class="wrap${hb ? " v-c" : ""}">
${hb ? `<p class="mast">Bounds Ledger</p>
<h1>${rows.length} mathematical constants with last-listed bounds rows and, where available, dates for pin changes or the start of tracking.</h1>` : `<h1>Is the number you cited still current?</h1>
<p class="lede">Best-known bounds move, and the papers and index pages citing them do not all move at the same time. This is every mathematical constant this ledger watches, with the exact table rows it has pinned.</p>`}

<div class="controls">
<div class="ctl grow">
${hb ? `<label for="q">Look up a bound you are about to cite</label>
<input id="q" type="search" autocomplete="off" placeholder="Type a name, an id, or a bound value">` : `<label for="q">Filter by name, id, or a bound value — paste a number you are about to cite, or try “sofa”, “Grothendieck”, “27b”</label>
<input id="q" type="search" autocomplete="off" placeholder="Type to filter&hellip;">`}
</div>
<div class="ctl">
<label for="sort">Order</label>
<select id="sort">
<option value="id">By constant id</option>
<option value="recent">Rows we have seen move, most recent first</option>
</select>
</div>
</div>
${hb ? `<p class="browse" id="browsewrap" hidden><button type="button" id="browse">Browse all ${rows.length} constants</button></p>
` : ""}<div class="answer" id="answer" aria-live="polite" hidden></div>
<p class="fresh">Snapshot: this mirror last changed on <strong>${esc(generatedOn)}</strong>, which is not the last time it was checked. A job re-verifies every pinned row on this page daily (<a href="https://github.com/u00dxk2/bounds-ledger/actions/workflows/reverify.yml">run history</a>). Each bound row shown is the last-listed row of its table, not a claim about which bound is &ldquo;the record.&rdquo; Read <a href="#notes">the notes below the table</a> before citing a number.</p>
<p class="count" id="count">${rows.length} constants</p>
${indexWatchLine()}
<div class="near" id="near" hidden>
<p id="nearmsg"></p>
<p><a id="nearask" href="${esc(REPO)}/issues/new">Not the one you meant? Tell us what you were looking for &rarr;</a></p>
</div>

${hb ? HANDBOOK_EMPTY(`${esc(REPO)}/issues/new`) : `<div class="empty" id="empty" hidden>
<p><strong>Nothing here matches <span id="emptyq"></span>.</strong> That is an answer, but not a useful one on its own, so: this ledger mirrors the ${rows.length} constants in <a href="https://github.com/teorth/optimizationproblems">teorth/optimizationproblems</a>. If yours is not among them, we are not watching it — it is not that the number is unavailable, it is that this ledger has never looked.</p>
<p>Filtering matches the constant&rsquo;s name, its id, and <em>every value cell in the bound tables we mirror for it</em> &mdash; not only the two rows we pin, and including values this ledger pinned earlier and no longer does. A number sitting higher up a constant&rsquo;s table, such as an older bound you once cited, still finds it. So you can paste a number you cited and land on its constant, then read the current table yourself. A partial number works, since matching is on substrings. Two things are <em>not</em> matched: the reference and comment cells beside a bound (an author tag or a bracketed citation key will find nothing), and a name we do not list the constant under. Both are worth a scan of the full list before concluding a constant is absent.</p>
<p><a id="emptyask" href="${esc(REPO)}/issues/new">Tell us what you were looking for &rarr;</a> — it arrives naming your search term, and a constant someone actually asked for is the best evidence we have about what to watch next.</p>
</div>`}

<div class="scroll">
<table>
<thead><tr><th scope="col">Constant</th><th scope="col">Upper-bound row (last listed)</th><th scope="col">Lower-bound row (last listed)</th><th scope="col">Source</th></tr></thead>
<tbody id="rows">
${body}
</tbody>
</table>
</div>

<section id="notes" aria-label="How to read this page">
<p><strong>Also watched, on its own page:</strong> <a href="ramsey.html">small Ramsey numbers R(k, l)</a>, exactly as printed in Radziszowski&rsquo;s survey <em>Small Ramsey Numbers</em>, with the reference it credits for each value. It is a separate area and never mixed into the table above.</p>

<div class="note">
<p><strong>Read this before you trust a number here.</strong> This page is a <em>snapshot</em>, not a live read. It shows our mirror of <a href="https://github.com/teorth/optimizationproblems">teorth/optimizationproblems</a> at upstream commit <code style="display:inline;padding:.1rem .3rem">${esc(sha.slice(0, 7))}</code>.</p>
<p><strong>${esc(generatedOn)} is the date this mirror last CHANGED &mdash; not the last time it was checked.</strong> Those are different dates and the difference matters here: a scheduled job re-verifies every pinned row on this page daily, and a day that finds nothing moved leaves this date untouched. So an old date does not mean nobody has looked. Nor does it prove nothing moved: the dates and values here change only after an upstream change has been verified and published.${quietSentence} To see the actual last check and its verdict, read the <a href="https://github.com/u00dxk2/bounds-ledger/actions/workflows/reverify.yml">run history</a> &mdash; that is the live read, and this page is deliberately not.</p>
<p>Each row&rsquo;s <strong>source</strong> link goes to upstream&rsquo;s own file for that constant, where the bounds table cites its references, so you can check our row against theirs in one click. It does not go to the paper itself: to check a number against its paper, follow the reference that table cites. If a row disagrees with its source, that is a bug worth reporting. Use the <strong>looks wrong?</strong> link on that row: the report arrives already naming the constant and the mirror commit (by its seven-character short id), so you never have to work out how to describe which of ${rows.length} rows you meant.</p>
<p>Some rows carry one or more <strong>we reported this row</strong> links. Each means we ourselves filed a report upstream about that row; it names the report's number and what it asked, and goes to the report so you can read what we said and judge it. We show them because our own involvement in a row is part of what you need in order to weigh the row — and <strong>they are not a claim that anything upstream changed because of us</strong>. The state shown on each is that report's own; whether it caused anything is a separate question this page does not answer.</p>
<p><strong>Every row has its own link.</strong> Click a row&rsquo;s short id — the grey code under the constant&rsquo;s name — and your address bar holds a link to that row alone. Send that to a colleague and they land on the constant, not on a page of two hundred.</p>
<p><strong>These are last-listed table rows, not a claim about which bound is “the record.”</strong> Deciding that automatically is defeated by symbolic entries, negatives and asymptotic notation, so this ledger does not try; it reports position and leaves the judgement to you.</p>
${indexStarNote(sha)}
</div>

<p class="hint">Each date is when that row&rsquo;s pinned text last changed <em>in this ledger</em> &mdash; or, for a row that has never changed here, the day this ledger started tracking it. Most rows share that bootstrap date. Ordering by movement puts the rows we have actually seen change first, most recent first; rows we have only ever watched sit still follow, still dated, each saying so in its own cell. That distinction is the one the date alone cannot make, because a later date can mean a bound changed here <em>or</em> that we only started watching it later. Neither date says anything about what a constant did before we began watching it, and a row we have never seen move may well have moved before we arrived.</p>
<p class="hint">A line under a constant&rsquo;s name means we checked a claim in one of its bound rows against material for a source that row cites &mdash; that source itself, or, where we could not reach it, another copy or edition of it. The line names that row, and its page says what we reached and what we found. In such a line, <em>another row</em> means the named row is not one of those shown here; the rows shown may have readings of their own, listed on its page. A line in italics beginning <em>we could not open the source</em> is different. It names what we tried to check, and we were turned away or found nothing; a date, when it gives one, is the latest day recorded among those attempts. We have no reading we can match to what it names as it stands today. When an italic line says <em>another row</em>, the row it names is not one of those shown here, and the rows shown here have no reading we can match to them today either, like those of any constant with no line. Either way, check a number yourself before citing it. A later attempt may succeed, because sites come back. Most constants carry no such line. That means we have no reading we can match to the row as it stands today &mdash; either we have not done one, or the row has changed since we did, in which case its page still shows what we found and says it describes an earlier version of the table. It is not a sign that anything is wrong. Either way it is about a row matching its own source, never about whether it is the strongest bound known.</p>
</section>

<footer>
<p>Generated from <code style="display:inline;padding:.1rem .3rem">ledger/claims.json</code> by <code style="display:inline;padding:.1rem .3rem">scripts/render-site.mjs</code>. For the live verdict — whether every claim still holds right now — clone the repo and run <code style="display:inline;padding:.1rem .3rem">npm run check</code>.</p>
<p>${manualPhrase} a page that refuses automated requests from data-centre addresses, so they report UNVERIFIED permanently and never count toward a pass. That is the ledger declining to launder an unverifiable fact into a green.</p>
<p>For AI agents and other programs: <a href="llms.txt">llms.txt</a> describes this site, and <a href="constants.json">constants.json</a> lists each constant in the main index, with its last-listed rows as text.</p>
<p><a href="https://github.com/u00dxk2/bounds-ledger">Source, method and every catch it has made &rarr;</a></p>
</footer>${hb ? `\n${HANDBOOK_BROWSE_SCRIPT}` : ""}
</div>
<script>
(function(){
  var q=document.getElementById('q'),s=document.getElementById('sort'),
      rows=document.getElementById('rows'),count=document.getElementById('count'),
      empty=document.getElementById('empty'),emptyq=document.getElementById('emptyq'),
      ask=document.getElementById('emptyask'),near=document.getElementById('near'),
      nearmsg=document.getElementById('nearmsg'),nearask=document.getElementById('nearask'),
      answer=document.getElementById('answer');
  var trs=[].slice.call(rows.getElementsByTagName('tr')),tg=null;
  // Every element the filter may mark, with the text it shipped with, read once on the first search.
  function targets(){
    if(!tg)tg=trs.map(function(t){
      return [].slice.call(t.querySelectorAll('[data-mark]')).map(function(e){return {e:e,t:e.textContent};});
    });
    return tg;
  }
  // A-101: append text with an empty wbr element after each / and comma, the same places breakable()
  // in render-site.mjs puts them in the shipped page, so a long fraction still breaks between its
  // numbers after a search has rewritten the cell. A wbr adds no character to the text.
  // The places are decided on the WHOLE shipped text, never on a piece between two marks, so a comma's
  // neighbours are always read. A comma with a digit before it and exactly three digits after it is a
  // thousands group (4,196,879) and gets no break, matching breaksAfter() in render-site.mjs.
  function dg(ch){return ch>='0'&&ch<='9';}
  function cuts(t){
    var c=[];
    for(var i=0;i<t.length;i++){
      var ch=t.charAt(i);
      c.push(ch==='/'||(ch===','&&!(dg(t.charAt(i-1))&&dg(t.charAt(i+1))&&dg(t.charAt(i+2))&&dg(t.charAt(i+3))&&!dg(t.charAt(i+4)))));
    }
    return c;
  }
  function put(e,t,a,b,c){
    var from=a;
    for(var i=a;i<b;i++){
      if(c[i]){e.appendChild(document.createTextNode(t.slice(from,i+1)));e.appendChild(document.createElement('wbr'));from=i+1;}
    }
    if(from<b)e.appendChild(document.createTextNode(t.slice(from,b)));
  }
  // Restore the shipped text, then mark each place it contains the term, ignoring case. Built from
  // text nodes and textContent only: the term is visitor input and never becomes markup. A text whose
  // lowercase form changes length is left unmarked, because its indices would no longer line up.
  function mark(x,v){
    var c=x.c||(x.c=cuts(x.t));
    x.e.textContent='';
    var low=x.t.toLowerCase(),at=v?low.indexOf(v):-1,from=0,k=0;
    if(at<0||low.length!==x.t.length){put(x.e,x.t,0,x.t.length,c);return 0;}
    while(at>-1){
      if(at>from)put(x.e,x.t,from,at,c);
      var m=document.createElement('mark');put(m,x.t,at,at+v.length,c);x.e.appendChild(m);k++;
      from=at+v.length;at=low.indexOf(v,from);
    }
    if(from<x.t.length)put(x.e,x.t,from,x.t.length,c);
    return k;
  }
  // A-100: each row's hidden older-row sentence, with the row's table values and shown rows, read
  // once. A row without the sentence (no table values) gets null and is never touched.
  var ol=null;
  function olders(){
    if(!ol)ol=trs.map(function(t){
      // A-45: a row may carry the table sentence, the pinned sentence (data-pinned-line), both or neither.
      var p=t.querySelectorAll('[data-older]')[0],p2=t.querySelectorAll('[data-pinned-line]')[0];
      if(!p&&!p2)return null;
      var lines=function(a){return (t.getAttribute(a)||'').split('\\n').filter(function(x){return x;});};
      return {e:p||null,q:p?p.querySelectorAll('[data-older-q]')[0]:null,tv:lines('data-table'),sh:lines('data-shown'),
        e2:p2||null,q2:p2?p2.querySelectorAll('[data-pinned-q]')[0]:null,pv:lines('data-pinned')};
    });
    return ol;
  }
  // A-45: true only when v is inside a value this ledger pinned for the row earlier, inside neither
  // shown row, and inside none of the row's table values (the table sentence answers those).
  function pinned(x,v){
    if(!x||!x.q2)return false;
    for(var j=0;j<x.sh.length;j++)if(x.sh[j].indexOf(v)>-1)return false;
    for(j=0;j<x.tv.length;j++)if(x.tv[j].indexOf(v)>-1)return false;
    for(j=0;j<x.pv.length;j++)if(x.pv[j].indexOf(v)>-1)return true;
    return false;
  }
  // True only when v is inside one of the row's table values and inside neither shown row.
  function older(x,v){
    if(!x||!x.q)return false;
    for(var j=0;j<x.sh.length;j++)if(x.sh[j].indexOf(v)>-1)return false;
    for(j=0;j<x.tv.length;j++)if(x.tv[j].indexOf(v)>-1)return true;
    return false;
  }
  // Show the rows whose haystack contains v and mark v in them; returns [rows shown, shown rows with no mark].
  // raw is the reader's own text, passed only for an exact search: the older-row sentence quotes it,
  // so a shortened (A-80) search passes none and the sentence stays hidden.
  var marked=[];
  function apply(v,raw){
    var n=0,u=0,T=targets(),O=olders();
    for(var i=0;i<trs.length;i++){
      var hit=!v||trs[i].getAttribute('data-find').indexOf(v)>-1,k=0;
      trs[i].hidden=!hit; if(hit)n++;
      // nm counts marks in the NAME only (target 0, the th's first data-mark link).
      for(var j=0,nm=0,c;j<T[i].length;j++){c=mark(T[i][j],hit?v:'');k+=c;if(j<1)nm+=c;}
      marked[i]=nm>0;
      if(hit&&v&&!k)u++;
      if(O[i]&&O[i].q){
        var say=!!(raw&&hit&&v&&!k&&older(O[i],v));
        O[i].e.hidden=!say;
        O[i].q.textContent=say?raw:'';
      }
      if(O[i]&&O[i].q2){
        var say2=!!(raw&&hit&&v&&!k&&pinned(O[i],v));
        O[i].e2.hidden=!say2;
        O[i].q2.textContent=say2?raw:'';
      }
    }
    return [n,u];
  }
  function filter(){
    var raw=q.value.trim(),v=raw.toLowerCase(),r=apply(v,raw),w=v;
    // A-80: the number a reader is about to cite is often ROUNDED (1.5029 for 1.502862), and a rounded
    // number is not a substring of the row, so it used to land on "we are not watching it". When a
    // number with three or more decimals matches nothing, retry the TYPED STRING with trailing digits
    // dropped, never below two decimals (one decimal, "0.3", matches a dozen constants). Only the typed
    // string is shortened: no cell value is parsed or compared as a number, and the line says plainly
    // that the rows shown matched a shortened form, which is not a claim that any of them is the one.
    if(!r[0]&&/^-?\\d*\\.\\d{3,}$/.test(v)){
      for(w=v.slice(0,-1);/\\.\\d{2,}$/.test(w);w=w.slice(0,-1)){r=apply(w);if(r[0])break;}
      if(!r[0])w=v;
    }
    var n=r[0],u=r[1];
    near.hidden=w===v;
    if(w!==v){
      nearmsg.textContent='Nothing matches “'+raw+'” exactly, so '+(n===1?'this shows the constant':'these are the '+n+' constants')+
        ' matching its first digits, “'+w+'”. '+(n===1?'It is':'They are')+' not necessarily the one you meant. '+
        'A number you cite is often rounded, so its last digit can differ from the row: check the row before citing it.';
      nearask.href=askHref(raw,'It matched nothing exactly. The page showed what matched its first digits, '+w+'.\\n\\n',' (near matches shown)');
    }
    // A row can match on text no single marked element contains (another row of its table, a typed
    // form such as 117/370 for a LaTeX fraction, or a name and id typed together), so the line says
    // when a match has nothing to highlight. It says ONLY that: whether a mark was drawn. Two review
    // rounds each refuted a sentence about what the shown text contains (a badge shows numbers and is
    // never marked; a length-changing lowercase text is skipped; a row may show one bound, not two),
    // so the line no longer describes the text at all (Codex r1 and r2, 2026-10-13).
    count.textContent=n+(n===1?' constant':' constants')+(w?' matching “'+w+'”':'')+
      (!w||!n?'':!u?' — highlighted where it appears':
        u===n?' — nothing highlighted':
        ' — highlighted where it appears; '+u+(u===1?' of them has':' of them have')+' nothing highlighted');
    // A search that matches nothing used to leave an empty table and no explanation, so a visitor
    // could not tell "we do not track this" from "you spelled it differently". textContent, never
    // innerHTML — the term is visitor input and must never become markup.
    empty.hidden=n>0;
    if(!n){
      emptyq.textContent='“'+raw+'”';
      ask.href=askHref(raw,'');
    }
    answerLine(v,w,n);
  }
  // A-104: on a phone the matching cards start below the screen, so for one to three matches the
  // line under the search box repeats a row's labels (data-when, built by the cell's own code) and,
  // when the card shows it, the older-row sentence. Which rows qualify is stated below.
  // Only for an exact search: a shortened (A-80) match keeps its own notice and gets no line. Built
  // from text nodes and textContent only; it adds no words of its own beyond the name and id.
  // A ROW JOINS THE LINE IN TWO CASES ONLY, AND EACH ENTRY SAYS WHICH: (a) the typed text has a letter
  // and no digit of any script and is highlighted in the constant's NAME; the entry then says
  // "matched in its name", so the dates read as the constant's own, never as the typed text's. (b) The
  // card's older-row sentence is showing; the entry carries that sentence, which says the typed text
  // is not in the rows shown. Any other match gets no line and the card answers below.
  // Five review rounds found one defect class, the line pairing something the visitor typed that
  // names a number with dates of rows that do not hold it: an alias (r1: 177/560 on 74a), a comment
  // about an earlier bound (r2: 55/174, 2.625622), a number in a name (r3: 1324 on 30a), the same with
  // a word added (r4: "pattern 1324"), and a number word in a name (r5: "six" on 10c, "π" on 7a).
  // Narrowing the matcher could not close it (any word can name a number), so the line now STATES the
  // match instead of implying it. The digit and name-only rules stay as the narrower claim.
  function answerLine(v,w,n){
    if(!answer)return;
    answer.textContent='';
    var show=!!v&&w===v&&n>0&&n<=3,T=targets(),O=olders(),k=0,word=/\\p{L}/u.test(v)&&!/\\p{N}/u.test(v);
    for(var i=0;show&&i<trs.length;i++){
      var o=O[i],oe=o&&o.e&&!o.e.hidden?o.e:o&&o.e2&&!o.e2.hidden?o.e2:null,ol=!!oe;
      if(trs[i].hidden||!((word&&marked[i])||ol))continue;
      var p=document.createElement('p'),a=document.createElement('a');
      a.href='#'+trs[i].id;
      a.textContent=T[i][0].t+' ('+T[i][1].t+')';
      p.appendChild(a);
      p.appendChild(document.createTextNode((ol?'':', matched in its name')+' — '+(trs[i].getAttribute('data-when')||'')+(ol?' '+oe.textContent:'')));
      answer.appendChild(p);k++;
    }
    answer.hidden=!k;
  }
  // The title states the search and nothing about coverage: a search that found nothing cannot
  // show the constant is untracked (A-109). report-rate.mjs counts both titles, and the body's
  // first line, as an empty-state arrival; the selftest runs this link through its classifier.
  function askHref(raw,note,tail){
    return '${REPO}/issues/new?title='+encodeURIComponent('Searched for: '+raw+(tail||''))+
      '&body='+encodeURIComponent('I searched the ledger for: '+raw+'\\n\\n'+note+'What I was trying to check:\\n\\nWhere the record lives (link or citation):\\n');
  }
  function order(){
    var seq=trs.slice();
    if(s.value==='recent'){
      // Array.prototype.sort is stable (ES2019), so rows sharing a date keep their id order and
      // no tiebreak is needed. A row with no date sorts LAST, never first: "we could not date it"
      // is not "it changed longest ago".
      //
      // Movement first, then date. See hasMoved() in the source for why; this comment stays short
      // because everything in this block SHIPS to every visitor inside the page.
      seq.sort(function(a,b){
        var am=a.getAttribute('data-moved')==='1',bm=b.getAttribute('data-moved')==='1';
        if(am!==bm)return am?-1:1;
        // Inside the moved group, rank by the date something ACTUALLY moved -- never by a first
        // pin on the row's other bound. Never-moved rows have only their tracking date.
        var k=am?'data-moved-date':'data-changed';
        var x=a.getAttribute(k)||'',y=b.getAttribute(k)||'';
        if(x===y)return 0;
        if(!x)return 1;
        if(!y)return -1;
        return x<y?1:-1;
      });
    }
    for(var i=0;i<seq.length;i++)rows.appendChild(seq[i]);
  }
  q.addEventListener('input',filter);
  s.addEventListener('change',order);
})();
</script>
<script>
${copyCiteScript("details.cite")}
</script>
</html>
`;
}

// The note block's exact rendered text for the fixture below. Updated DELIBERATELY when the note
// changes; that is the point of pinning it — an added sentence cannot slip in unreviewed.
const NOTE_PIN = "Read this before you trust a number here. This page is a snapshot, not a live read. It shows our mirror of teorth/optimizationproblems at upstream commit e70b4a4. 2026-08-20 is the date this mirror last CHANGED -- not the last time it was checked. Those are different dates and the difference matters here: a scheduled job re-verifies every pinned row on this page daily, and a day that finds nothing moved leaves this date untouched. So an old date does not mean nobody has looked. Nor does it prove nothing moved: the dates and values here change only after an upstream change has been verified and published. To see the actual last check and its verdict, read the run history -- that is the live read, and this page is deliberately not. Each row's source link goes to upstream's own file for that constant, where the bounds table cites its references, so you can check our row against theirs in one click. It does not go to the paper itself: to check a number against its paper, follow the reference that table cites. If a row disagrees with its source, that is a bug worth reporting. Use the looks wrong? link on that row: the report arrives already naming the constant and the mirror commit (by its seven-character short id), so you never have to work out how to describe which of 2 rows you meant. Some rows carry one or more we reported this row links. Each means we ourselves filed a report upstream about that row; it names the report's number and what it asked, and goes to the report so you can read what we said and judge it. We show them because our own involvement in a row is part of what you need in order to weigh the row — and they are not a claim that anything upstream changed because of us. The state shown on each is that report's own; whether it caused anything is a separate question this page does not answer. Every row has its own link. Click a row's short id — the grey code under the constant's name — and your address bar holds a link to that row alone. Send that to a colleague and they land on the constant, not on a page of two hundred. These are last-listed table rows, not a claim about which bound is “the record.” Deciding that automatically is defeated by symbolic entries, negatives and asymptotic notation, so this ledger does not try; it reports position and leaves the judgement to you. What upstream's asterisk means. Upstream marks bounds \"for which the level of available verification is currently at minimal levels\" with an asterisk (upstream's README).";

async function selftest() {
  const assert = (await import("node:assert/strict")).default;
  const claims = [
    // 10a carries the REAL raw-URL shape so the rendered page proves the rewrite in situ; 2a keeps an
    // example.invalid URL so the same render proves the pass-through leg. Both polarities, one fixture.
    { id: "pin:10a:U", statement: "Last-listed upper-bound table row for The real Grothendieck constant (10a.md)", url: "https://raw.githubusercontent.com/teorth/optimizationproblems/main/constants/10a.md", expect: "| 1.7822 | Krivine |" },
    { id: "pin:10a:L", statement: "Last-listed lower-bound table row for The real Grothendieck constant (10a.md)", url: "https://raw.githubusercontent.com/teorth/optimizationproblems/main/constants/10a.md", expect: "| 1.6769 | Davie |" },
    { id: "pin:2a:U", statement: "Last-listed upper-bound table row for The Crouzeix constant (2a.md)", url: "https://example.invalid/2a.md", expect: "| 2 | <script>x</script> |" },
    { id: "C-7", statement: "hand claim", url: "https://example.invalid/36", expect: "0.380876" },
  ];
  const manifest = { sha: "e70b4a45ae3a6218785088591e26521c20cfd49f" };

  assert.deepEqual(constantIds(claims), ["2a", "10a"], "ids sort numerically, not lexically, and exclude hand claims");
  // A-108 Codex r1: a "pin:" claim of any other shape refuses the whole build, never projects to a valid id.
  // A-108 Codex r3 (I2, I5): a "pin:" prefix in ANY case is held to the exact shape, and a duplicate pin
  // id refuses the build (the history walk and the page would otherwise read different copies).
  assert.throws(() => constantIds([...claims, { id: "pin:10a:U", statement: "dup", url: "https://example.invalid/d", expect: "| 3 |" }]),
    /render: refusing — claim id "pin:10a:U" appears 2 times/, "a duplicate pin id must refuse the build");
  for (const badPin of ["pin:999z:legacy:U", "pin:Bad:U", "pin:9z:X", "pin:9z", "pin:9z:U ", "pin::U", "PIN:9z:U", "Pin:10a:U", "pin:1234a:U"]) {
    assert.throws(() => constantIds([...claims, { id: badPin, statement: "x", url: "https://example.invalid/x", expect: "| 1 |" }]),
      /render: refusing — claim id/, `a malformed pin id must refuse the build: ${JSON.stringify(badPin)}`);
  }
  assert.equal(titleFrom(claims[0].statement), "The real Grothendieck constant");

  // audits: [] keeps this fixture HERMETIC. buildRows falls back to the live continuity/depth-audit.json,
  // and one of these fixture ids (10a) really is audited, so without it this selftest silently grew a
  // badge from production data and its result would change whenever the audit store did.
  const rows = buildRows(claims, { withDates: false, audits: { audits: [] } });
  assert.equal(rows.length, 2);
  const html = renderHtml(rows, manifest, "2026-08-20");

  // THE INDEX NAMES ITS OWN ADDRESS, AND ITS LINK PREVIEW REPEATS IT (2026-11-21, search day). Meaning
  // first: og:title, og:description and og:url equal the page's own title, description and canonical.
  {
    const metaOf = (re) => (html.match(re) || [])[1];
    const canon = metaOf(/<link rel="canonical" href="([^"]*)">/);
    assert.equal(canon, SITE, "the index must declare its canonical address");
    const bad = ogMismatch(html);
    assert.equal(bad, null, `the index's link-preview tags: ${bad}`);
  }

  // FIRES: the page carries the content it is supposed to carry.
  assert.match(html, /The real Grothendieck constant/, "must render the constant name");
  assert.match(html, /Krivine/, "must render the pinned upper row");
  assert.match(html, /Davie/, "must render the pinned lower row");
  assert.match(html, /e70b4a4/, "must state the upstream sha it is a snapshot of");

  // The snapshot date must be labelled as LAST CHANGED, never as last checked. Measured 2026-08-27:
  // fetchedAt only moves on a --snapshot, which only happens when something drifted, so a quiet
  // stretch freezes it -- the longest as of that day was NINE days (2026-08-14 -> 2026-08-23), during which
  // the scheduled job verified every row daily. (That figure is now derived, not typed: see the
  // quiet-stretch block below and longestQuietStretch(), 2026-09-22.) Reading that date as "last looked at" makes a
  // diligently-checked ledger look abandoned -- the inverse of this repo's founding defect, and it
  // costs exactly the trust this page exists to earn.
  assert.match(html, /last CHANGED/, "must label the snapshot date as last-changed, not last-checked");
  assert.match(html, /actions[/]workflows[/]reverify[.]yml/, "must hand the reader a live read for the last actual check");
  // NEGATIVE CONTROL: the old phrasing implied the date was when we last looked. It must be GONE,
  // not merely outnumbered by the new sentence.
  assert.doesNotMatch(html, /[<][/]code[>], fetched /, "the bare fetched-date phrasing must not survive");

  // QUIET STRETCH (2026-09-22). The meaning guards come first and the exact wording last, so a
  // mutation names the property it broke.
  // (1) NO TYPED FIGURE. This render passes no derived stretch, so the page must carry no figure at
  //     all. The page it replaces carried a typed "nine days" that went false while this suite stayed green.
  assert.doesNotMatch(html, /quiet stretch/i, "with no derived figure the page must print none, never a typed one");
  assert.doesNotMatch(html, /nine days/i, "the hand-typed figure must be gone from the template");
  // An old date must not be sold as "steady": during an unresolved drift upstream HAS moved and this
  // page still shows the old date, because it changes only after a person verifies and republishes.
  assert.match(html, /does not mean nobody has looked/, "the page must still say an old date is not neglect");
  // THE WHOLE NOTE IS PINNED, not one forbidden phrasing (adversarial review, 2026-09-22). A
  // literal guard on "means the records have been" was evaded in one line by appending "An old date
  // above tells you the numbers have held." — a fresh steadiness promise, selftest still green.
  // Enumerating the forbidden cannot work here, because the note legitimately contains "nor does it
  // prove nothing moved"; so this pins the EXACT emitted text of the block instead, and ANY added,
  // removed or reworded sentence in it fails until someone updates this pin deliberately.
  const noteStart = html.indexOf('<div class="note">');
  assert.ok(noteStart > -1, "positive control: the note block must exist before its text is pinned");
  // A-126, MEANING FIRST (before the exact pin below): the note quotes upstream's own definition of its
  // asterisk, read from the mirrored README, links upstream's line, and never calls the mark unverified.
  {
    const def = loadStarDefinition();
    const star = (html.slice(noteStart).match(/<p class="star">[\s\S]*?<\/p>/) || [""])[0];
    assert.equal((html.match(/<p class="star">/g) || []).length, 1, "the index carries exactly one star note (Codex r3: a second one outside the note passed)");
    assert.equal(def.clause, "for which the level of available verification is currently at minimal levels", `positive control: the defining clause must be the one pinned: ${def.clause}`);
    assert.ok(star.includes(`&ldquo;${esc(def.clause)}&rdquo;`), `the index note must quote upstream's defining clause of the asterisk: ${star.slice(0, 200)}`);
    // The fixture manifest's FULL sha, written literally (Codex r2: a prefix match let a wrong sha pass).
    assert.ok(star.includes('<a href="https://github.com/teorth/optimizationproblems/blob/e70b4a45ae3a6218785088591e26521c20cfd49f/README.md">'),
      `the star note must link upstream's README at the mirrored commit: ${star}`);
    assert.ok(!/unverified|not yet (independently )?checked|table below|on this page|this bound/i.test(star), `the star note must not call the mark unverified, point at "the table below", or claim a particular star: ${star}`);
  }
  const noteText = html.slice(noteStart, html.indexOf("</div>", noteStart))
    .replace(/<[^>]+>/g, "").replace(/&mdash;/g, "--").replace(/&rsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/\s+/g, " ").trim();
  assert.equal(noteText, NOTE_PIN);
  // THE FIRST SCREEN (A-67, 2026-10-02). The note moved below the table, so the one sentence above
  // the table must still carry its date fact. Guards on MEANING run first and the exact pin last, so
  // a mutation names the property it broke rather than only "the string differs".
  const freshStart = html.indexOf('<p class="fresh">');
  assert.ok(freshStart > -1, "positive control: the freshness line must exist above the table");
  const fresh = html.slice(freshStart, html.indexOf("</p>", freshStart));
  assert.match(fresh, /not the last time it was checked/, "the freshness line must say the change date is not the last check");
  assert.equal((fresh.match(/<a href="([^"]*)">run history<\/a>/) || [])[1], "https://github.com/u00dxk2/bounds-ledger/actions/workflows/reverify.yml", "the freshness line's run-history anchor must link THIS repository's run history, exactly");
  assert.match(fresh, /href="#notes"/, "the freshness line must point to the notes below the table");
  assert.match(fresh, /not a claim about which bound is &ldquo;the record\.&rdquo;/, "the freshness line must carry the last-listed, not-the-record caveat above the table (review 2026-10-02)");
  assert.doesNotMatch(fresh.replace(/<[^>]+>/g, ""), /\b(held|holds|steady|current|up to date|unchanged|guaranteed|certified)\b/i, "the freshness line must not promise the numbers held");
  // ORDER: filter, freshness line, count, table, then the notes holding the snapshot note and hints.
  const at = (needle) => { const i = html.indexOf(needle); assert.ok(i > -1, `positive control: ${needle} must be on the page`); return i; };
  // A-104: the answer line sits between the search box and the freshness line, so a phone reader
  // sees it while typing. It ships EMPTY and hidden; only the script fills it.
  const pageOrder = ['<input id="q"', '<div class="answer" id="answer"', '<p class="fresh">', '<p class="count"', '<div class="scroll">', "</table>", '<section id="notes"', '<div class="note">', '<p class="hint">'];
  for (let i = 1; i < pageOrder.length; i++) assert.ok(at(pageOrder[i - 1]) < at(pageOrder[i]), `${pageOrder[i - 1]} must come before ${pageOrder[i]}`);
  // The notes sit OUTSIDE the table's scroll box: only whitespace between the box's close and the section.
  assert.match(html.slice(at("</table>"), at('<section id="notes"')), /^<\/table>\s*<\/div>\s*$/, "the notes must follow the closed scroll box, not sit inside it");
  // WHAT THESE A-67 ASSERTIONS DO NOT GUARD, deliberately (review rounds 2 and 3, 2026-10-02). They
  // read the emitted SOURCE TEXT: they check text and the order of markers in it, never a parsed tree,
  // never what a script does at runtime, never visibility. Three review rounds each found a way past an
  // enumerated check at the next scope up (a CSS rule on another selector, a decoy attribute, a wrapper
  // <div> that re-nests #notes inside the scroll box, a second script rewriting the lede). Enumerating
  // the forbidden cannot work here, so this pins the EXACT first-screen block below and stops there;
  // whether the block and #notes render where they should is a browser read, A-67's readCommand, like
  // every layout claim on this page.
  // THE EXACT FIRST-SCREEN BLOCK, pinned last, from the lede through the count. Any added, removed or
  // reworded element in it fails until someone updates this pin deliberately, as NOTE_PIN does.
  assert.equal(html.slice(at('<p class="lede">'), html.indexOf("</p>", at('<p class="count"')) + 4), [
    '<p class="lede">Best-known bounds move, and the papers and index pages citing them do not all move at the same time. This is every mathematical constant this ledger watches, with the exact table rows it has pinned.</p>',
    "",
    '<div class="controls">',
    '<div class="ctl grow">',
    '<label for="q">Filter by name, id, or a bound value — paste a number you are about to cite, or try “sofa”, “Grothendieck”, “27b”</label>',
    '<input id="q" type="search" autocomplete="off" placeholder="Type to filter&hellip;">',
    "</div>",
    '<div class="ctl">',
    '<label for="sort">Order</label>',
    '<select id="sort">',
    '<option value="id">By constant id</option>',
    '<option value="recent">Rows we have seen move, most recent first</option>',
    "</select>",
    "</div>",
    "</div>",
    '<div class="answer" id="answer" aria-live="polite" hidden></div>',
    '<p class="fresh">Snapshot: this mirror last changed on <strong>2026-08-20</strong>, which is not the last time it was checked. A job re-verifies every pinned row on this page daily (<a href="https://github.com/u00dxk2/bounds-ledger/actions/workflows/reverify.yml">run history</a>). Each bound row shown is the last-listed row of its table, not a claim about which bound is &ldquo;the record.&rdquo; Read <a href="#notes">the notes below the table</a> before citing a number.</p>',
    '<p class="count" id="count">2 constants</p>',
  ].join("\n"), "the first-screen block (lede, controls, freshness line, count) is pinned exactly");
  // THE CARD ORDER (A-68, 2026-10-02). Below the breakpoint the badges carry numbers of their own
  // ("another row, 12.63"), so they must come AFTER the bound cells or a phone reader meets them
  // before the value they pasted. Same limit as the A-67 block above: this reads the stylesheet's
  // SOURCE TEXT, never layout; whether a phone shows the value above the fold is A-68's browser read.
  // Meaning first, the exact pin last.
  // THE DESKTOP COLUMNS (A-101, 2026-11-09). Automatic table layout let a bound cell collapse to
  // about 97px whenever a neighbouring cell held a long comment, and the value then broke mid-digit
  // (1b's 0.379005 at 1366px). Fixed layout with set widths for the name and links columns gives the
  // two bound columns equal, steady widths. Same limit as the blocks below: this reads the
  // stylesheet's SOURCE TEXT, never layout; the browser measurement lives in
  // docs/measurements/2026-11-09-a-101/. It must apply at exactly the widths the card block does
  // not, so the phone layout is unchanged and no fractional width (zoom, display scaling) falls
  // between the two. Meaning first, the exact pin last.
  const deskStart = html.indexOf("@media not all and (max-width:60rem){");
  assert.ok(deskStart > -1, "positive control: the desktop-columns block must exist");
  const desk = html.slice(deskStart, html.indexOf("\n}\n", deskStart) + 1);
  assert.ok(desk.includes("\ntable{table-layout:fixed}\n"), "the desktop table must use fixed layout, or a bound column can collapse beside a long comment");
  assert.ok(/\nthead th:nth-child\(1\)\{width:[\d.]+rem\}\n/.test(desk) && /\nthead th:nth-child\(4\)\{width:[\d.]+rem\}\n/.test(desk),
    "fixed layout must size the name and links columns, so the two bound columns share what is left equally");
  assert.ok(desk.includes("\n.cite[open]{display:block;margin-top:.4rem}\n"), "an opened cite block must take the links cell's width, never spill past it");
  assert.ok(/\n\.ours,\.read,\.tried,\.oai\{max-width:100%;overflow-wrap:break-word\}\n/.test(desk), "a badge in the fixed name column must wrap its own long words, or its text spills into the next cell (57a's did)");
  assert.equal(html.split("table-layout").length - 1, 1, "table-layout must be declared exactly once, so nothing later can override the desktop block");
  assert.equal(html.indexOf("table-layout"), html.indexOf("table{table-layout:fixed}") + 6, "that one declaration must be the desktop block's");
  assert.ok(desk.startsWith("@media not all and (max-width:60rem){\n.wrap{max-width:82.5rem}\ntable{table-layout:fixed}\nthead th:nth-child(1){width:13rem}\nthead th:nth-child(4){width:16.5rem}\n.ours,.read,.tried,.oai{max-width:100%;overflow-wrap:break-word}\n.cite[open]{display:block;margin-top:.4rem}"),
    "the A-101 desktop rules are pinned exactly, in this order");
  const cardStart = html.indexOf("@media(max-width:60rem){");
  assert.ok(cardStart > -1, "positive control: the card-layout block must exist");
  const card = html.slice(cardStart, html.indexOf("\n}\n", cardStart));
  assert.ok(card.includes("\ntbody th{display:contents}\n"), "on the card layout the th must not box its badges above the bound cells");
  // A-69 (2026-10-13): CSS order cannot move the accessibility tree, so the th's badges are HIDDEN on
  // the card layout and a copy at the head of the links cell is shown instead; on the desktop table it
  // is the other way round. display:none on each hidden copy is what takes it out of the reading order.
  assert.ok(card.includes("\ntbody th>.ours,tbody th>.read,tbody th>.tried,tbody th>.oai{display:none}\n"), "on the card layout the th's badges must leave the reading order, not only move visually");
  assert.ok(card.includes("\n.later{display:block;"), "on the card layout the links cell's copy of the badges must be shown");
  const outsideCardCss = html.slice(0, cardStart);
  assert.ok(outsideCardCss.includes("\n.later{display:none}\n"), "on the desktop table the card copy must be out of the reading order");
  // WebKit put a hidden element's ::before text ("⚠") into the accessibility tree (WebKit 26.5 aria
  // snapshot, 2026-10-13), so generated content is switched off wherever its element is hidden.
  // !important because the card layout's own ::before rules (the cell labels, the ⚠) are more
  // specific, and a hidden row must generate no text whatever rule would otherwise apply.
  assert.ok(outsideCardCss.includes("\ntr[hidden] *::before{content:none!important}\n.later>*::before{content:none}\n"), "a hidden row's or hidden copy's generated text must not reach a screen reader");
  assert.ok(card.includes("\ntbody th>.read::before{content:none}\n"), "on the card layout the hidden th badge's warning sign must not reach a screen reader");
  assert.ok(card.includes("\ntr:target{box-shadow:inset 3px 0 0 var(--accent);"), "a th with no box cannot mark the landed row, so the card layout must mark the tr");
  assert.ok(card.includes([
    "tbody tr{display:flex;flex-direction:column}",
    "tbody th{display:contents}",
    "tbody th>*{order:0;margin-left:.8rem;margin-right:.8rem}",
    "tbody th>a:first-child{padding-top:.7rem}",
    "tbody td{order:1}",
    "tbody th>.ours,tbody th>.read,tbody th>.tried,tbody th>.oai{display:none}",
    "tbody th>.read::before{content:none}",
    "tbody td.src{order:3}",
    ".later{display:block;margin:0 .3rem}",
    ".later>.read-unresolved::before,.later>.read-defective::before{content:\"⚠ \"}",
    ".src .later>a{display:block;padding:0;min-height:0;margin:0 0 .45rem}",
    "tr:target{box-shadow:inset 3px 0 0 var(--accent);background:var(--code)}",
    "tr:target>td{background:none}",
  ].join("\n")), "the card-order rules are pinned exactly, in this order");

  // --- A-70 (2026-10-04): the phone row controls and the copy-citation button. ---
  // Same limit as above: this reads the stylesheet's SOURCE TEXT, never layout. The measured proof is
  // the browser read under iPhone 15 emulation recorded on A-70. Meaning first, exact text last.
  // (1) The touch height is a px MIN-HEIGHT, so it holds whatever the reader's default font size
  // (review round 3: a height computed from rem padding fell to about 39px at a 14px root font).
  const touch = card.match(/\n\.src a,\.cite summary\{[^}]*\bmin-height:(\d+)px[^}]*\}\n/);
  assert.ok(touch, "on the card layout the row links and the cite summary must carry a px min-height");
  assert.ok(Number(touch[1]) >= 44, `the row controls must be at least 44px tall on a phone; min-height is ${touch[1]}px`);
  assert.ok(card.includes("\n.src a{display:inline-block}\n"),
    "the links must be inline-block, or their min-height and padding do not take up layout space");
  assert.ok(/\n\.copy\{[^}]*\bmin-height:(4[4-9]|[5-9]\d)px/.test(card), "the copy button must be a 44px touch target on the card layout");
  // (2) The desktop table is unchanged: no touch rule for the row links anywhere OUTSIDE the card
  // block, before it or after it (round 3: the guard used to read only the CSS before the block).
  const cardEnd = html.indexOf("\n}\n", cardStart);
  const outsideCard = html.slice(0, cardStart) + html.slice(cardEnd);
  assert.ok(!/\.src a[,{\s]/.test(outsideCard), "the touch rules must not reach the desktop table");
  // …and the cite summary's desktop rule carries no sizing (round 4: it is the fourth control).
  const deskSummary = [...outsideCard.matchAll(/\.cite summary\{([^}]*)\}/g)].map((m) => m[1]);
  assert.ok(deskSummary.length > 0, "positive control: the desktop .cite summary rule must be found before its absence of sizing is asserted");
  assert.ok(deskSummary.every((d) => !/\b(min-height|height|padding)\s*:/.test(d)),
    "the touch sizing must not reach the desktop cite summary");
  // (3) No button in the markup, in any case (round 3): a reader without scripts must never meet a
  // button that does nothing.
  assert.ok(!/<button/i.test(html), "the copy button must be inserted by the script, never written into the markup");

  // (4) The copy script, EXTRACTED from the page and EXECUTED against a stub DOM (the 2026-08-21 rule).
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const copyScript = scripts.find((s) => s.includes("details.cite"));
  assert.ok(copyScript && copyScript.includes("clipboard"), "positive control: the page must carry the copy script");
  // A-75 (2026-10-11): fetch nothing at runtime, by ANY route. The tag checks above cannot see a request
  // made from inside a script or a url() inside the stylesheet; the constant pages' test already holds
  // both, and this holds the index to the same rule. Positive controls first, so an empty read cannot pass.
  assert.ok(scripts.length >= 2 && scripts.some((s) => s.includes("addEventListener('input'")),
    `positive control: the index must carry its filter script and its copy script before they are judged (found ${scripts.length})`);
  // Every script and style block is judged, not only the bare ones (review r1 on d5012e9: a
  // `<script type="module">` and a second `<style>` escaped the bare-tag extraction). So every opening
  // tag must BE bare: no type, no src, and exactly one stylesheet.
  const scriptOpens = html.match(/<script\b[^>]*>/gi) || [];
  assert.equal(scriptOpens.length, scripts.length, "every script tag on the index must be a bare <script>, so all of them are judged");
  assert.ok(scriptOpens.every((t) => t === "<script>"), "no script tag on the index may carry attributes (type, src or any other)");
  const styleOpens = html.match(/<style\b[^>]*>/gi) || [];
  assert.deepEqual(styleOpens, ["<style>"], "the index carries exactly one bare stylesheet");
  // A list of request routes is a FLOOR, not a proof: it names the browser's ways of loading something
  // and cannot rule out one it does not name. It covers the routes a script on this page could
  // plausibly reach for (r1 found `new Image()`). The tag assertions above close two markup routes
  // only, an attributed script and a second stylesheet; other elements that load something (an image
  // input, for one, found by r2) are outside this check.
  for (const s of scripts) {
    assert.ok(!/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts|Image|Audio|Worker|SharedWorker)\b|\bimport\s*\(|\.src\s*=/.test(s),
      "no inline script on the index may make a network request by any listed route");
  }
  const indexCss = (html.match(/<style>([\s\S]*?)<\/style>/) || [, ""])[1];
  assert.ok(indexCss.length > 500, "positive control: the index stylesheet must be read before it is judged");
  assert.ok(!/url\(/i.test(indexCss) && !/@import/i.test(indexCss), "the index stylesheet must load nothing (no url(), no @import)");
  // THE FIRST-SCREEN FLAG (A-110, 2026-11-17). renderHtml() chooses each handbook piece in its own
  // template, so nothing here parses rendered HTML (two review rounds found shapes that slipped past a
  // matcher over the page; the matcher was removed rather than extended). Both answers: the default is
  // "classic", the page before the design pass; "handbook" is variant c; an unknown mode refuses.
  // The semantic guards come first and the exact strings last, so each mutation names what it broke.
  assert.ok(FIRST_SCREENS.includes(FIRST_SCREEN), `the committed flag must be a known mode (got ${JSON.stringify(FIRST_SCREEN)})`);
  assert.equal(renderHtml(rows, manifest, "2026-08-20", null, null, "classic"), html, "classic must be the page before the design pass, byte for byte");
  assert.throws(() => renderHtml(rows, manifest, "2026-08-20", null, null, "handbok"), /unknown mode/, "a mistyped flag must stop the render, never fall back");
  assert.throws(() => renderHtml([], manifest, "2026-08-20", null, null, "handbook"), /no entries/, "a handbook page that would count zero constants must refuse");
  assert.doesNotThrow(() => renderHtml([], manifest, "2026-08-20"), "the classic page keeps its old behaviour on an empty render");
  assert.ok(/buildIndexHtml\(\)/.test(cli.toString()) && !/buildIndexHtml\([^)]/.test(cli.toString()),
    "cli() must build with the committed flag, passing no mode of its own (review r2: a hard-coded mode at the CLI would survive every builder test)");
  const hb = renderHtml(rows, manifest, "2026-08-20", null, null, "handbook");
  const hbCss = (hb.match(/<style>([\s\S]*?)<\/style>/) || [, ""])[1];
  const hbScripts = [...hb.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(hbCss.length > indexCss.length && hbCss.startsWith(indexCss), "positive control: the handbook stylesheet is the classic one plus an addition, read before it is judged");
  const hbCssAdded = hbCss.slice(indexCss.length);
  assert.ok(!/url\(/i.test(hbCss) && !/@import/i.test(hbCss), "the handbook stylesheet must load nothing (no url(), no @import)");
  assert.ok(!/\/\*/.test(hbCssAdded), "the handbook CSS must ship no comments to visitors");
  assert.deepEqual(hb.match(/<style\b[^>]*>/gi), ["<style>"], "the handbook page carries exactly one bare stylesheet");
  assert.ok((hb.match(/<script\b[^>]*>/gi) || []).every((t) => t === "<script>"), "every handbook script tag is bare");
  for (const s of hbScripts) {
    assert.ok(!/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts|Image|Audio|Worker|SharedWorker)\b|\bimport\s*\(|\.src\s*=/.test(s),
      "no inline script on the handbook page may make a network request by any listed route");
  }
  const newScripts = hbScripts.filter((s) => !html.includes(`<script>${s}</script>`));
  assert.deepEqual(newScripts.length, 1, "the handbook adds exactly one script, the Browse wiring");
  assert.ok(!/\/\/|\/\*/.test(newScripts[0]), "the handbook's added script ships no comment of either kind");
  // No resource-loading markup and no comment (review r1 finding 5, r2's SVG case): an ALLOWLIST, not a
  // list of bad tags. Every tag name and attribute name on the handbook page must already be on the
  // classic page, except the one button element; an <svg>, <image>, <img> or any new attribute fails.
  const tagNames = (s) => new Set([...s.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)\b/g)].map((m) => m[1].toLowerCase()));
  const attrNames = (s) => new Set([...s.matchAll(/<[a-zA-Z](?:"[^"]*"|'[^']*'|[^>"'])*>/g)].flatMap((m) => [...m[0].replace(/"[^"]*"|'[^']*'/g, "").matchAll(/\s([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?=[\s=>\/])/g)].map((a) => a[1].toLowerCase())));
  const classicTags = tagNames(html), classicAttrs = attrNames(html);
  assert.ok(classicTags.has("a") && classicAttrs.has("href"), "positive control: the classic page's tag and attribute sets are read before they are judged");
  const extraTags = [...tagNames(hb)].filter((t) => !classicTags.has(t));
  const extraAttrs = [...attrNames(hb)].filter((a) => !classicAttrs.has(a));
  assert.deepEqual(extraTags, ["button"], `the handbook may add only a button element (added: ${extraTags.join(", ")})`);
  assert.deepEqual(extraAttrs, [], `the handbook may add no attribute name the classic page lacks (added: ${extraAttrs.join(", ")})`);
  assert.equal((hb.match(/<!--/g) || []).length, (html.match(/<!--/g) || []).length, "the handbook adds no HTML comment");
  for (const id of ['id="q"', 'id="answer"', 'id="count"', 'id="near"', 'id="empty"', 'id="emptyq"', 'id="emptyask"', 'id="rows"', 'id="sort"']) {
    assert.equal(hb.split(id).length - 1, 1, `the handbook page must carry ${id} exactly once, which the filter script reads`);
  }
  assert.equal((hb.match(/<a id="emptyask" href="([^"]*)"/) || [])[1], (html.match(/<a id="emptyask" href="([^"]*)"/) || [])[1],
    "the empty state's report link must be the classic page's, unchanged (A-109: the arrival counter reads its title)");
  assert.match(hbCssAdded, /input\[type=search\]\{border:1px solid var\(--accent\)/, "turn-on fix (a): the search field carries the brand accent at rest");
  assert.match(hbCssAdded, /@media\(max-width:60rem\)\{td\[data-label\]::before\{[^}]*text-transform:none/, "turn-on fix (c): phone cell labels are not uppercase");
  assert.ok(hbCssAdded.includes(".browse[hidden]{display:none}") && !/\.browse(?!\[hidden\])[^{]*\{[^}]*display/.test(hbCss),
    "the Browse control stays hidden until its script reveals it: no rule may give .browse a display while hidden");
  assert.doesNotMatch(hb, /<p class="lede">/, "the handbook first screen has no lede");
  assert.ok(hb.includes('<div class="wrap v-c">'), "the handbook page carries the variant hook");
  assert.ok(hb.includes('<p class="mast">Bounds Ledger</p>\n<h1>2 mathematical constants with last-listed bounds rows and, where available, dates for pin changes or the start of tracking.</h1>'),
    "the headline counts the rendered rows (2 in this fixture)");
  assert.ok(hb.includes('<label for="q">Look up a bound you are about to cite</label>'), "the claims-passed field label");
  assert.ok(hb.includes('placeholder="Type a name, an id, or a bound value"'), "the claims-passed placeholder");
  assert.ok(hb.includes('<p class="browse" id="browsewrap" hidden><button type="button" id="browse">Browse all 2 constants</button></p>'),
    "the browse control counts the rendered rows and ships hidden until its script wires it");
  // THE FRONT PAGE'S FEED (A-108 delivery, 2026-11-28), on BOTH variants, since the flag can be turned
  // back. Meaning first: a feed reader finds it in the head, a visitor finds it in words after the count
  // and before the table, and the words name the same feed. The exact strings are pinned last.
  for (const [name, page] of [["classic", html], ["handbook", hb]]) {
    // A stated rule, not a matcher (Codex r1 on 38d8f76: a template edit that wrapped either link in a
    // comment would keep every fragment check green while visitors lost the link). The index has never
    // carried an HTML comment, so it carries none: a commented-out link cannot pass.
    assert.equal(page.split("<!--").length - 1, 0, `${name}: the index carries no HTML comment, so no link on it can be commented out`);
    const heads = page.match(/<link rel="alternate" type="application\/atom\+xml"[^>]*>/g) || [];
    assert.equal(heads.length, 1, `${name}: the index head must carry exactly one Atom alternate link, so a feed reader pointed at the page finds the feed`);
    assert.ok(page.indexOf(heads[0]) < page.indexOf("<style>"), `${name}: the Atom alternate link must sit in the head, before the stylesheet`);
    const headHref = (heads[0].match(/ href="([^"]*)"/) || [])[1];
    assert.equal(headHref, ALL_FEED, `${name}: the Atom alternate link must name the all-constants feed`);
    const watches = page.match(/<p class="watch">[\s\S]*?<\/p>/g) || [];
    assert.equal(watches.length, 1, `${name}: the page must say in words, exactly once, where the feed is`);
    const watchAt = page.indexOf(watches[0]);
    assert.ok(page.indexOf('<p class="count"') < watchAt && watchAt < page.indexOf('<div class="scroll">'),
      `${name}: the feed line must sit after the count and before the table, outside the pinned first-screen block`);
    assert.equal((watches[0].match(/<a href="([^"]*)">/) || [])[1], headHref, `${name}: the words and the head must name the same feed`);
    assert.doesNotMatch(watches[0].replace(/<[^>]+>/g, ""), /\b(record|improved|current|up to date|guaranteed|every time|each time)\b/i,
      `${name}: the feed line must not promise records, improvements or completeness`);
    // Codex r1 and r2 each narrowed this line's account of when an entry is made; that account now lives
    // only in the feed's own reviewed description, so the line must not restate it.
    assert.doesNotMatch(watches[0].replace(/<[^>]+>/g, ""), /\b(when|date|dated|differs?|changed?|changes)\b/i,
      `${name}: the feed line must not restate when an entry is made or what it carries; the feed's description does`);
    assert.equal(heads[0], `<link rel="alternate" type="application/atom+xml" title="Bounds Ledger: recorded changes to the pinned bound cells of the main list" href="changes.xml">`,
      `${name}: the head link is pinned exactly`);
    assert.equal(watches[0], '<p class="watch"><a href="changes.xml">Watch the whole list in one Atom feed</a>, or follow one constant from its own page. Each feed&rsquo;s description says what produces an entry; no entry quotes a bound cell.</p>',
      `${name}: the feed line is pinned exactly`);
    // THE AGENT FILES (journey walk 2026-12-18: no page linked llms.txt or constants.json, so an agent
    // landing on the index could find them only by guessing the path). Meaning first, the pin last.
    const foot = (page.match(/<footer>[\s\S]*?<\/footer>/) || [""])[0];
    assert.ok(foot.includes('<a href="llms.txt">llms.txt</a>'), `${name}: the index footer must link llms.txt`);
    assert.ok(foot.includes('<a href="constants.json">constants.json</a>'), `${name}: the index footer must link constants.json`);
    assert.ok(foot.includes('<p>For AI agents and other programs: <a href="llms.txt">llms.txt</a> describes this site, and <a href="constants.json">constants.json</a> lists each constant in the main index, with its last-listed rows as text.</p>'),
      `${name}: the agent-files line is pinned exactly`);
  }
  // Browse, EXECUTED against a stub DOM from a filtered state (r1 finding 4; r2: the field must already
  // be empty WHEN the input event fires, because the real filter reads q.value synchronously).
  {
    const browseScript = newScripts[0];
    const fired = [];
    const listeners = {};
    const els = {
      browse: { addEventListener: (t, f) => { listeners[t] = f; } },
      browsewrap: { hidden: true },
      q: { value: "sofa", dispatchEvent(e) { fired.push(`${e.type}:${e.bubbles}:value=${JSON.stringify(this.value)}`); return true; } },
    };
    class StubEvent { constructor(type, o = {}) { this.type = type; this.bubbles = !!o.bubbles; } }
    new Function("document", "Event", browseScript)({ getElementById: (id) => els[id] || null }, StubEvent);
    assert.ok(typeof listeners.click === "function", "the script must wire a click handler");
    assert.equal(els.browsewrap.hidden, false, "the script must reveal the browse control it wires");
    listeners.click();
    assert.deepEqual(fired, ['input:true:value=""'], "Browse all must empty the field BEFORE firing one bubbling input event, the one the filter listens to");
    const noWrapListeners = {};
    const noWrap = { browse: { addEventListener: (t, f) => { noWrapListeners[t] = f; } }, q: els.q };
    new Function("document", "Event", browseScript)({ getElementById: (id) => noWrap[id] || null }, StubEvent);
    assert.deepEqual(Object.keys(noWrapListeners), [], "a page missing the wrapper must leave the control unwired and hidden");
  }  // The expected text is a LITERAL, so a script that altered the block itself before copying cannot
  // move the expectation with it (review round 2).
  const CITE_FIXTURE = "Bounds Ledger — Grothendieck (10a)\nupper bound: $1.7822$ (tracked since 2026-07-24)\n" +
    "a listing position, not a statement that this bound is the strongest or most recent\n" +
    "A snapshot at that sha, not a live read: https://u00dxk2.github.io/bounds-ledger/c/10a.html";
  const runCopy = (clipboard) => {
    const made = [];
    const node = (tag) => ({ tag, attrs: {}, textContent: "", setAttribute(k, v) { this.attrs[k] = v; },
      addEventListener(ev, fn) { this["on" + ev] = fn; } });
    // Multi-line, non-ASCII and carrying both caveats, like a real citation (review r1 on 5f42ce7: a
    // one-line ASCII fixture let `text.split('\n')[0]` pass while dropping every caveat).
    // TWO cite blocks (round 3): a script that wired only the first would pass a one-block stub.
    const block = (text) => {
      const code = { textContent: text };
      const kids = [];
      const details = { querySelector: (sel) => (sel === "code" ? code : null),
        insertBefore: (n, ref) => { assert.equal(ref, code, "the button must sit above the citation, before its code"); kids.push(n); } };
      return { code, kids, details };
    };
    const first = block(CITE_FIXTURE);
    const second = block("Bounds Ledger — Second constant (2a)\nupper bound: 2");
    const sel = { ranges: [], removeAllRanges() { this.ranges = []; }, addRange(r) { this.ranges.push(r); } };
    const doc = {
      querySelectorAll: (q) => (q === "details.cite" ? [first.details, second.details] : []),
      createElement: (t) => { const n = node(t); made.push(n); return n; },
      createRange: () => ({ selectNodeContents(n) { this.node = n; } }),
    };
    new Function("document", "navigator", "window", copyScript)(doc, { clipboard }, { getSelection: () => sel });
    const { code, kids } = first;
    return { code, kids, sel, button: kids.find((k) => k.tag === "button"), status: kids.find((k) => k.tag === "span"),
      secondButton: second.kids.find((k) => k.tag === "button"), secondStatus: second.kids.find((k) => k.tag === "span") };
  };
  // FIRES on the success path: one press puts the block's EXACT text on the clipboard and says "Copied".
  let copied = null;
  const ok = runCopy({ writeText: (t) => { copied = t; return Promise.resolve(); } });
  assert.ok(ok.button && ok.status, "the script must insert a button and a status line into each cite block");
  assert.ok(ok.secondButton && ok.secondStatus, "…every cite block, not only the first");
  assert.equal(ok.button.attrs.type ?? ok.button.type, "button", "it must be type=button, never a form submit");
  assert.equal(ok.button.textContent, "Copy citation", "the button must say what it does");
  assert.equal(ok.button.className, "copy", "the button must carry the class the card layout's 44px rule targets (A-75)");
  assert.equal(ok.status.attrs.role, "status", "the confirmation must be announced to a screen reader");
  ok.button.onclick();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(copied, CITE_FIXTURE, "the copied text must equal the block's own text, exactly");
  assert.equal(ok.code.textContent, CITE_FIXTURE, "the script must never alter the block it copies");
  assert.equal(ok.status.textContent, "Copied", "a successful copy must say so");
  // The clipboard REFUSES: the block is selected instead, and the line says so rather than "Copied".
  const refused = runCopy({ writeText: () => Promise.reject(new Error("denied")) });
  refused.button.onclick();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(refused.sel.ranges.length, 1, "a refused copy must select the block so the reader's own Copy works");
  assert.equal(refused.sel.ranges[0].node, refused.code, "…and the selection must be the citation block itself");
  assert.notEqual(refused.status.textContent, "Copied", "a refused copy must never claim it copied");
  // No clipboard API at all: same fallback, synchronously.
  const none = runCopy(undefined);
  let noneThrown = null;
  try { none.button.onclick(); } catch (e) { noneThrown = e; }
  assert.equal(noneThrown, null, "a browser with no clipboard API must not throw out of the click handler");
  assert.equal(none.sel.ranges[0]?.node, none.code, "with no clipboard API the block must still be selected");
  assert.notEqual(none.status.textContent, "Copied", "…and the line must not claim a copy");
  // A second press clears the line at once, so the status region CHANGES and the next "Copied" is
  // announced afresh rather than left as the same text. Read while the second copy is still pending.
  const flaky = { writeText: () => Promise.resolve() };
  const again = runCopy(flaky);
  again.button.onclick();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(again.status.textContent, "Copied", "setup: the first press copied");
  let settle = null;
  flaky.writeText = () => new Promise((r) => { settle = r; });
  again.button.onclick();
  assert.equal(again.status.textContent, "", "a new press must clear the line before its own result arrives");
  settle();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(again.status.textContent, "Copied", "every successful press must announce, not only the first");
  // writeText THROWS synchronously (review r1 on 5f42ce7), on a button that already says "Copied":
  // the fallback must still run, and the earlier "Copied" must not survive the failed press.
  assert.equal(again.status.textContent, "Copied", "precondition: \"Copied\" is standing before the failing press");
  flaky.writeText = () => { throw new Error("NotAllowedError"); };
  let thrown = null;
  try { again.button.onclick(); } catch (e) { thrown = e; }
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(thrown, null, "a clipboard that throws synchronously must not escape the click handler");
  assert.equal(again.sel.ranges[0]?.node, again.code, "a clipboard that throws synchronously must still select the block");
  assert.notEqual(again.status.textContent, "Copied", "a failed press must not leave an earlier \"Copied\" standing");
  // OVERLAPPING presses (review round 3): the first press is still pending when a second one fails.
  // Only the latest press may write the line, so the first press settling late must not overwrite
  // the second's failure with "Copied".
  const resolvers = [];
  const overlap = runCopy({ writeText: () => new Promise((res, rej) => { resolvers.push({ res, rej }); }) });
  overlap.button.onclick();
  overlap.button.onclick();
  resolvers[1].rej(new Error("denied"));
  await new Promise((r) => setTimeout(r, 0));
  const FALLBACK = "Selected. Use your Copy command.";
  assert.equal(overlap.status.textContent, FALLBACK, "setup: the second, failed press reported the fallback");
  resolvers[0].res();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(overlap.status.textContent, FALLBACK, "an older press settling late must leave the newer failure's message exactly as it was");
  // The other order (round 4): an older press REJECTS while the newer one is still pending. The line
  // stays clear for the newer press and nothing is selected on the older one's behalf; the newer
  // press then reports its own success.
  const pending2 = [];
  const overlap2 = runCopy({ writeText: () => new Promise((res, rej) => { pending2.push({ res, rej }); }) });
  overlap2.button.onclick();
  overlap2.button.onclick();
  pending2[0].rej(new Error("denied"));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(overlap2.status.textContent, "", "an older press failing must not write over a newer press still in flight");
  assert.equal(overlap2.sel.ranges.length, 0, "…nor select the block on the superseded press's behalf");
  pending2[1].res();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(overlap2.status.textContent, "Copied", "the newer press then reports its own success");
  // A result with no usable .then (review round 2): the fallback, never an escaped TypeError.
  const odd = runCopy({ writeText: () => ({ then: true }) });
  let oddThrown = null;
  try { odd.button.onclick(); } catch (e) { oddThrown = e; }
  assert.equal(oddThrown, null, "a writeText result with no callable .then must not escape the click handler");
  assert.equal(odd.sel.ranges[0]?.node, odd.code, "…and must fall back to selecting the block");
  // The exact rules, pinned LAST so each guard above names the property a mutation broke.
  assert.ok(card.includes("\n.src{white-space:normal;padding:0 .5rem}\n.src a,.cite summary{padding:.7rem .3rem;min-height:44px}\n.src a{display:inline-block}\n.copy{min-height:44px;margin-left:.3rem}\n"),
    "the A-70 card rules are pinned exactly, in this order");
  // (2) THE PURE FUNCTION: the longest COMPLETED gap. Duplicates collapse, input order does not
  //     matter, malformed dates are ignored, fewer than two dates is null (a shallow clone), and a
  //     tie keeps the earliest gap.
  const hist = ["2026-09-05", "2026-09-04", "2026-09-02", "2026-09-02", "2026-08-27", "2026-08-24", "2026-08-23", "2026-08-14", "2026-08-12", "not-a-date"];
  assert.deepEqual(longestQuietStretch(hist), { days: 9, from: "2026-08-14", to: "2026-08-23" });
  assert.equal(longestQuietStretch(["2026-09-05"]), null, "one date (a shallow clone) must yield no figure, never a zero");
  assert.equal(longestQuietStretch([]), null);
  assert.equal(longestQuietStretch(null), null);
  assert.deepEqual(longestQuietStretch(["2026-01-01", "2026-01-04", "2026-01-07"]), { days: 3, from: "2026-01-01", to: "2026-01-04" }, "a tie keeps the earliest gap");
  // (3) THE INPUT DRIVES THE SENTENCE: a different history moves the rendered figure, so it cannot be a constant.
  const quietPage2 = renderHtml(rows, manifest, "2026-09-05", null, longestQuietStretch(["2026-01-01", "2026-03-01"]));
  assert.match(quietPage2, /was 59 days \(2026-01-01 to 2026-03-01\)/, "the rendered figure must follow its input");
  // (4) THE PRODUCTION PATH, against a throwaway repo. This is the assertion the adversarial review
  //     showed was missing: with only the tests above, replacing main's derived call with a
  //     hard-coded literal passed --selftest, --check and the whole offline battery, because every
  //     test drove renderHtml directly and none drove the WIRING. quietForRender() is what main
  //     calls, so a literal put back in its place fails here.
  const tmp = mkdtempSync(join(tmpdir(), "quiet-stretch-"));
  try {
    const at = (date) => ({
      cwd: tmp, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"],
      env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.invalid", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.invalid" },
    });
    const manifestDir = join(tmp, "ledger", "teorth-optimizationproblems");
    mkdirSync(manifestDir, { recursive: true });
    execFileSync("git", ["init", "-q"], at());
    const commitManifest = (body, date) => {
      writeFileSync(join(manifestDir, "manifest.json"), body);
      execFileSync("git", ["add", "-A"], at(date));
      execFileSync("git", ["commit", "-qm", `snapshot ${date}`], at(date));
    };
    commitManifest('{"sha":"aaa"}', "2026-01-01T12:00:00+0000");
    // A commit that does NOT touch the manifest must not enter the series.
    writeFileSync(join(tmp, "unrelated.txt"), "x");
    execFileSync("git", ["add", "-A"], at("2026-01-03T12:00:00+0000"));
    execFileSync("git", ["commit", "-qm", "unrelated"], at("2026-01-03T12:00:00+0000"));
    assert.equal(quietForRender(tmp), null, "one manifest commit is not a gap — it must read null, never a zero");
    commitManifest('{"sha":"bbb"}', "2026-01-05T12:00:00+0000");
    commitManifest('{"sha":"ccc"}', "2026-01-20T12:00:00+0000");
    assert.deepEqual(quietForRender(tmp), { days: 15, from: "2026-01-05", to: "2026-01-20" },
      "the production path must read the repo's OWN manifest history, not a literal");
    // ...and the CALL SITE too: buildIndexHtml is what main runs, so a literal swapped in there —
    // the review's actual mutation — fails here. Asserted against a fixture whose history nobody
    // would ever type: a hard-coded 9-day figure cannot produce 15 days from this repo.
    writeFileSync(join(tmp, "ledger", "claims.json"), JSON.stringify(claims));
    const built = buildIndexHtml(tmp);
    assert.match(built.html, /was 15 days \(2026-01-05 to 2026-01-20\)/,
      "buildIndexHtml must derive the figure from the repo it is given, not from a constant");
    assert.doesNotMatch(built.html, /2026-08-14 to 2026-08-23/,
      "a figure from THIS repo's history reaching a render of ANOTHER repo means the call site is hard-coded");
    // The flag through the PRODUCTION path (review r1 on 6e82d48, finding 4): buildIndexHtml is what
    // cli() runs, so a call site that dropped the mode would pass every renderHtml assertion above.
    const builtHb = buildIndexHtml(tmp, { firstScreen: "handbook" });
    assert.ok(builtHb.html.includes('<div class="wrap v-c">') && builtHb.html.includes('<p class="mast">Bounds Ledger</p>'),
      "buildIndexHtml must apply the handbook first screen when asked");
    assert.equal(built.html, buildIndexHtml(tmp, { firstScreen: FIRST_SCREEN }).html,
      "the default render must be the render of the committed flag's mode");
    assert.notEqual(builtHb.html, buildIndexHtml(tmp, { firstScreen: "classic" }).html, "the two modes must render different pages");
    assert.throws(() => buildIndexHtml(tmp, { firstScreen: "nope" }), /unknown mode/, "buildIndexHtml must refuse an unknown mode");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }

  // (5) EXACT WORDING LAST: the figure reaches the page with both endpoints and says what it
  //     excludes, because a maximum printed beside an uncounted open stretch reads as abandonment.
  const quietPage = renderHtml(rows, manifest, "2026-09-05", null, longestQuietStretch(hist));
  assert.match(quietPage, /The longest COMPLETED stretch between two changes so far was 9 days \(2026-08-14 to 2026-08-23\); the stretch running from the date above is still open and is not counted here\./);

  // A missing side must be shown as missing, never silently blank — 2a has no lower pin here.
  assert.match(html, /not pinned/, "a constant with only one pinned side must say so");

  // SILENT half, asserted only AFTER the page is proven non-empty above: it must not claim a
  // record. A broken renderer producing "" would satisfy these doesNotMatch checks trivially,
  // which is the 2026-08-17 empty-string trap, so the positive assertions above are the guard.
  assert.ok(html.length > 2000, "positive control: page must be substantial before absences are asserted");
  assert.doesNotMatch(html, /is the record|current record|best known bound is/i, "must never assert which row is the record");

  // Escaping: a table cell containing markup must not become live markup on a public page.
  assert.doesNotMatch(html, /\| 2 \| <script>/, "cell content must be escaped, not injected");
  assert.match(html, /&lt;script&gt;x&lt;\/script&gt;/, "the escaped form must be what appears");

  // --- Per-row report link, added 2026-08-22. Both KP-78 answers. ---
  // FIRES: every row carries its OWN prefilled link. One link for the whole page was the defect;
  // a test that only asserted "an /issues link exists" would have passed against that too.
  const flagLinks = html.match(/looks wrong\?<\/a>/g) || [];
  assert.equal(flagLinks.length, rows.length, "every row must carry its own report link");
  assert.match(html, /issues\/new\?title=Row%20looks%20wrong%3A/, "the link must PREFILL, not merely point at /issues");
  // NB: encodeURIComponent leaves parentheses literal — they are legal in a query string. The
  // first draft of this assertion expected %2810a%29 and failed, which is the test earning its keep.
  assert.match(html, /title=Row%20looks%20wrong%3A%20The%20real%20Grothendieck%20constant%20\(10a\)/, "the prefilled title must name the constant the visitor was reading");

  // --- No UNCLASSIFIABLE report path, added 2026-08-28. ---
  // The intro used to close with "that is a bug worth [reporting]" pointing at the bare issues
  // LIST. That link outlived the per-row control shipped 2026-08-22 and quietly competed with it:
  // report-rate.mjs classifies an arrival by the prefilled title (/^Row looks wrong:/) or the
  // "Ledger mirror: upstream" body marker, so an issue opened from the bare list has
  // arrivalKind() === null and lands in outsideOther, NOT in outsideArrivals. Nothing lies — the
  // sum-check still reconciles — but the page's most prominent reporting call-to-action steered a
  // visitor OFF the one path G-4 is measured on, and made them retype which of 222 rows they meant.
  // The assertion is deliberately about the bare LIST url, not about the word "reporting": the
  // prefilled /issues/new links must keep passing.
  assert.ok(!/href="[^"]*\/issues"/.test(html),
    "no link may point at the bare issues LIST — a report filed there is unclassifiable by report-rate.mjs (outsideOther, not an arrival)");
  assert.match(html, /Use the <strong>looks wrong\?<\/strong> link on that row/,
    "the intro must send a doubting reader to the per-row control, which is the path G-4 is measured on");

  // --- Per-row permalinks, added 2026-08-26. A reader cannot tell a colleague about ONE constant
  // when the only address is the whole 222-row page, and "send them a link" is how this ledger gets
  // told to a friend at all. The row's id attribute and the anchor pointing at it are generated in
  // two different places, so they can drift apart silently — and a permalink targeting an id that
  // does not exist scrolls nowhere, which reads to a visitor as the page ignoring the click rather
  // than as a bug. Assert they agree row by row, not merely that both exist.
  const rowIds = [...html.matchAll(/<tr id="([^"]+)"/g)].map((m) => m[1]);
  const permalinks = [...html.matchAll(/<a class="id" href="#([^"]+)"/g)].map((m) => m[1]);
  assert.equal(rowIds.length, rows.length, "positive control: every rendered row must carry an id before any linkage is asserted");
  assert.equal(permalinks.length, rows.length, "every row must expose its own permalink");
  assert.deepEqual(permalinks, rowIds, "each row's permalink must target that row's own id, in document order");
  // --- The two address forms, whole-page (A-40, 2026-09-03). ---
  // The permalinks asserted above are the anchor form and are CORRECT: a reader pointing a colleague
  // at a row of the table they are both reading wants the row, in the table. The citation is the
  // other job — it leaves the page — and owes the constant's own canonical page. So this is not
  // "the anchor is banned"; it is that the two jobs must not swap. Scoped to the cite blocks for
  // exactly that reason: a page-wide absence assertion would fire on a perfectly correct page.
  const citeBlocks = [...html.matchAll(/<details class="cite">.*?<\/details>/gs)].map((m) => m[0]);
  assert.equal(citeBlocks.length, rows.length, "positive control: every row must render a cite block before their contents are asserted");
  for (const [i, block] of citeBlocks.entries()) {
    assert.ok(block.includes(`/bounds-ledger/c/${rows[i].id}.html`),
      `row ${rows[i].id}'s citation must carry that constant's canonical page URL`);
    assert.ok(!block.includes("/bounds-ledger/#c-"),
      `row ${rows[i].id}'s citation emits the in-table anchor — the site would hand out one address and declare another canonical`);
  }
  // Positive control that the anchor form DOES still exist on this page, so the absence above is a
  // statement about cite blocks and not about a page that quietly lost its permalinks.
  assert.match(html, /<a class="id" href="#c-/, "positive control: the anchor form must still be present as the row permalink");

  // The prefix is load-bearing: a bare id like "10a" starts with a digit, which is a legal HTML id
  // but cannot be written as a bare CSS selector — :target styling would silently not apply.
  assert.match(html, /<tr id="c-10a"/, "row ids must carry the c- prefix so a numeric-leading constant id stays selectable");
  // Both :target rules are asserted SEPARATELY and by their declaration, not by the bare string
  // "tr:target". The first version of this assertion matched /tr:target/ and a negative control
  // proved it could not fail: deleting either rule left the other one matching, so an assertion
  // that read as "the landed row is marked" actually checked only that the words appeared once.
  assert.match(html, /tr:target th\{box-shadow/, "the landed row must carry an edge marker");
  assert.match(html, /tr:target>\*\{background/, "the landed row must carry a background fill");

  // --- The filed-report disclosure: fires on a mapped row, silent on every other, and NEVER
  // --- says our report caused anything. The last of those is the one worth a test: a causal
  // --- claim here would be this lane publishing exactly the kind of unverified statement it
  // --- exists to catch in other people (A-33 note3).
  const discloseClaims = [
    { id: "pin:87a:U", statement: "Last-listed upper-bound table row for Widget (87a.md)", url: "https://example.invalid/87a.md", expect: "| 857.5662 |" },
    { id: "pin:10a:U", statement: "Last-listed upper-bound table row for Gadget (10a.md)", url: "https://example.invalid/10a.md", expect: "| 4 |" },
  ];
  // A-95 (2026-11-03): TWO reports on one path, listed NEWEST FIRST so the test also proves the
  // renderer orders them by filing date rather than by record order. Before A-95 reportFor() kept
  // only the first record, so the open report vanished from the row.
  const filedFixture = [{
    path: "constants/87a.md",
    issue: 289,
    url: "https://example.invalid/issues/289",
    filed: "2026-10-29T15:59:10Z",
    topic: "the printed value",
    state: "OPEN",
    closedAt: null,
  }, {
    path: "constants/87a.md",
    issue: 150,
    url: "https://example.invalid/issues/150",
    filed: "2026-08-20T22:38:32Z",
    topic: "which construction gives the value",
    state: "CLOSED",
    closedAt: "2026-08-23T17:15:35Z",
  }];
  const disclosed = renderHtml(buildRows(discloseClaims, { withDates: false, reports: filedFixture, audits: { audits: [] } }), manifest, "2026-09-02");
  // Positive control FIRST: both rows must actually be on the page, or "absent" below proves nothing.
  assert.match(disclosed, /<tr id="c-87a"/, "positive control: the mapped row must render before its disclosure is asserted");
  assert.match(disclosed, /<tr id="c-10a"/, "positive control: the unmapped row must render before its silence is asserted");

  // FIRES: the mapped row's th carries BOTH links, each pointing at its own report.
  // ASSERTION ORDER (KP-78, 2026-09-06): the guards that carry the MEANING run first — no causal
  // wording, both reports present, each with its own state — and the exact-label equality pins run
  // LAST, so a mutation names the property it broke instead of tripping a string comparison.
  const thOf = (h) => (h.match(/<th scope="row">[\s\S]*?<\/th>/g) || []).join("\n");
  const oursAll = [...thOf(disclosed).matchAll(/<a class="ours"[^>]*>([^<]*)<\/a>/g)];
  assert.ok(oursAll.length > 0, "the mapped row must disclose the reports we filed against it");
  const ours = oursAll[0];
  for (const o of oursAll) {
    for (const forbidden of [/caused/i, /because of us/i, /candidate causal/i, /thanks to/i, /led to/i, /our report fixed/i]) {
      assert.ok(!forbidden.test(o[0]), `the disclosure must assert no cause — matched ${forbidden}`);
    }
  }
  assert.equal(oursAll.length, 2, "a row we filed two reports against must disclose BOTH, not only the first (A-95)");
  assert.match(oursAll[0][0], /href="https:\/\/example\.invalid\/issues\/150"/, "the older report must read first, linking the report itself");
  assert.match(oursAll[1][0], /href="https:\/\/example\.invalid\/issues\/289"/, "the newer report must read second, linking the report itself");
  assert.match(oursAll[0][1], /#150\b[\s\S]*· closed 2026-08-23$/, "the closed report must carry its own number and its own state");
  assert.match(oursAll[1][1], /#289\b[\s\S]*· open$/, "the open report must carry its own number and read open, never the other report's state");
  assert.notEqual(oursAll[0][1], oursAll[1][1], "two reports on one row must not show two identical links");
  // The ACCESSIBLE name carries the same facts as the visible text (Codex r1): an aria-label replaces
  // the anchor text, so one that dropped the state would tell a screen-reader user nothing about
  // which report is still open.
  for (const o of oursAll) {
    const aria = (o[0].match(/aria-label="([^"]*)"/) || [])[1];
    assert.ok(aria, "each disclosure link carries an accessible name");
    assert.ok(aria.startsWith(o[1]), `the accessible name must open with the whole visible label — got ${aria}`);
  }
  assert.equal(oursAll[0][1], "we reported this row · #150, about which construction gives the value · closed 2026-08-23");
  assert.equal(oursAll[1][1], "we reported this row · #289, about the printed value · open");

  // SILENT: only the mapped row carries disclosures, so the unmapped row carries none. Counted in
  // the th: since A-69 each badge is emitted twice (the th copy and the card-layout copy), and the
  // copy test below holds the second to the first.
  const tenA = (disclosed.match(/<tr id="c-10a"[\s\S]*?<\/th>/) || [""])[0];
  assert.ok(tenA.includes("10a"), "positive control: the unmapped row's th was found before its silence is asserted");
  assert.ok(!tenA.includes('class="ours"'), "a row we filed nothing against must carry no disclosure");

  // Negative control on the SILENCE: with the fixture removed the count drops to zero, proving
  // the assertion above tracks the map rather than counting a string that is always there once.
  const undisclosed = renderHtml(buildRows(discloseClaims, { withDates: false, reports: [], audits: { audits: [] } }), manifest, "2026-09-02");
  assert.equal((undisclosed.match(/class="ours"/g) || []).length, 0, "the disclosure must disappear when nothing is filed");

  // A-69: THE TWO COPIES ARE ONE STRING. Every row's card-layout copy must equal its th badges byte
  // for byte, and a row with no badges must carry no copy at all.
  const copiesHold = (h) => {
    const trsHtml = h.match(/<tr id="c-[\s\S]*?<\/tr>/g) || [];
    assert.ok(trsHtml.length > 0, "positive control: rows must render before their copies are compared");
    let withBadges = 0;
    for (const t of trsHtml) {
      const th = t.match(/<th scope="row">[\s\S]*?<a class="id"[^>]*>[^<]*<\/a>([\s\S]*?)<\/th>/);
      assert.ok(th, "every row must carry a th with its id link");
      // A-100's hidden older-row sentence may sit between the card copy and the links.
      const later = t.match(/<td class="src"><div class="later">([\s\S]*?)<\/div>(?:<p class="older"[\s\S]*?<\/p>)?<a /);
      if (th[1]) { withBadges++; assert.ok(later, "a row with badges must carry their card-layout copy"); assert.equal(later[1], th[1], "the card-layout copy must equal the th's badges exactly"); }
      else assert.ok(!/class="later"/.test(t), "a row with no badges must carry no card-layout copy");
      // DOM ORDER (Codex r1): the card copy only reads after the bounds because td.src FOLLOWS both
      // bound cells in the document. CSS order cannot rescue a renderer that emits it first.
      const at = ["<th scope=\"row\">", "data-label=\"Upper-bound row (last listed)\"", "data-label=\"Lower-bound row (last listed)\"", "<td class=\"src\">"].map((s) => t.indexOf(s));
      assert.ok(at.every((i) => i > -1), "positive control: every row must carry the th, both bound cells and the links cell");
      assert.ok(at[0] < at[1] && at[1] < at[2] && at[2] < at[3], "the document order must be th, upper cell, lower cell, links cell");
    }
    return withBadges;
  };
  assert.equal(copiesHold(disclosed), 1, "the disclosed page carries exactly one row with badges");
  assert.equal(copiesHold(undisclosed), 0, "the undisclosed page carries none");
  // Every badge kind at once (Codex r1: the copy test ran only on the disclosure fixtures).
  const allBadges = renderHtml([{ id: "5z", title: "All badges", url: "https://example.invalid/5z.md",
    upper: "| 1 | X |", lower: "| 0 | Y |",
    reports: [{ url: "https://example.invalid/issues/1", issue: 1, topic: "the printed value", state: "OPEN" }],
    audit: { kind: "read", verdict: "UNRESOLVED", text: "checked against material for its source, not settled" },
    oai: [{ family: "107" }] }], manifest, "2026-10-13");
  assert.equal(copiesHold(allBadges), 1, "a row carrying all three badge kinds must copy them exactly");
  assert.match(allBadges, /<div class="later"><a class="ours"[\s\S]*?<a class="read read-unresolved"[\s\S]*?<a class="oai"/,
    "positive control: the copy must carry the report, audit and claim badges in that order");

  // NO CAUSAL CLAIM anywhere in the emitted disclosure or the prose that explains it.
  for (const forbidden of [/caused/i, /because of us/i, /candidate causal/i, /thanks to/i, /led to/i, /our report fixed/i]) {
    assert.ok(!forbidden.test(ours[0]), `the disclosure must assert no cause — matched ${forbidden}`);
  }
  assert.match(disclosed, /they are not a claim that anything upstream changed because of us/,
    "the page must say in words that the disclosure asserts no cause");

  // --- The "read against its cited source" badge (2026-09-14). The page's audit block already
  // withholds a reading it cannot prove belongs to the row a reader sees (2bd8292). Adding the index
  // as a SECOND surface does not extend that guard by itself: the one guard most likely to be blind on
  // a new surface is the guard written to stop exactly what that surface can now do. So the index gets
  // its own assertions, driven through the SAME store shape the renderer reads.
  //
  // ASSERTION ORDER IS DELIBERATE: the guards that carry the MEANING come first and the equality pins
  // last, so a mutation names the property it broke instead of tripping a string comparison that
  // short-circuits everything after it (2026-09-06, three assertions on one label with the pin first).
  const sha16 = (t) => crypto.createHash("sha256").update(t.trim(), "utf8").digest("hex").slice(0, 16);
  const auditRow = (text) => ({ rowText: text, rowTextSha256: sha16(text) });
  const readAudit = (over = {}) => ({
    id: "A-47-T1", constant: "87a", citedRef: "Ref2026", verdict: "SOUND", leg: "value-vs-source",
    selection: "systematic", source: "https://example.invalid/paper",
    rowFile: "ledger/teorth-optimizationproblems/constants/87a.md", rowLine: 5,
    ...auditRow("| 857.5662 | [Ref2026] |"), inMirror: true, ...over,
  });
  const withAudits = (audits) => renderHtml(
    buildRows(discloseClaims, { withDates: false, reports: [], audits: { audits } }), manifest, "2026-09-14");
  const badgeOn = (html, id) => {
    const th = html.match(new RegExp(`<tr id="c-${id}"[\\s\\S]*?</th>`));
    return th ? th[0].match(/<a class="read[^"]*"[^>]*>([^<]*)<\/a>/) : null;
  };

  // Positive control FIRST: the audited row and the unaudited one must both render, and the audited
  // one must genuinely badge, or every "no badge" assertion below proves nothing.
  const soundPage = withAudits([readAudit()]);
  assert.match(soundPage, /<tr id="c-87a"/, "positive control: the audited row must render before its badge is asserted");
  assert.match(soundPage, /<tr id="c-10a"/, "positive control: the unaudited row must render before its silence is asserted");
  assert.ok(badgeOn(soundPage, "87a"), "positive control: a provable SOUND read must badge, or the absences below are vacuous");

  // 1. A reading we can no longer prove is of the row a reader sees must NOT badge, by either route.
  assert.equal(badgeOn(withAudits([readAudit({ inMirror: false })]), "87a"), null,
    "a read whose row is no longer at its recorded line must not badge the index — it describes an earlier table");
  assert.equal(badgeOn(withAudits([readAudit({ rowTextSha256: "0000000000000000" })]), "87a"), null,
    "a read whose row hash does not match must not badge the index");

  // 2. UNREACHABLE is an attempt, not a reading: no READ badge, and the attempted line instead
  // (2026-09-29, A-53's second instance — before this, the attempt was invisible on the index).
  // The attempted line has its own class, so badgeOn, which matches class="read…", cannot see it.
  const triedOn = (html, id) => {
    const th = html.match(new RegExp(`<tr id="c-${id}"[\\s\\S]*?</th>`));
    return th ? th[0].match(/<a class="tried"[^>]*>([^<]*)<\/a>/) : null;
  };
  const unreachablePage = withAudits([readAudit({ verdict: "UNREACHABLE", fetchedAt: "2026-09-11, between 15:05Z and 15:20Z" })]);
  assert.equal(badgeOn(unreachablePage, "87a"), null,
    "an UNREACHABLE source was never read, so it must not badge as read");
  const tried = triedOn(unreachablePage, "87a");
  assert.ok(tried, "an UNREACHABLE bound row must show the attempted line, or the attempt is invisible on the index");
  assert.ok(!/\bread\b|support|sound/i.test(tried[1]), "the attempted line must never be worded as a reading");
  assert.match(tried[1], /could not open/, "the attempted line must say the source could not be opened");
  assert.match(tried[1], /2026-09-11/, "the attempted line must carry the date of the attempt — a host being down is a moment");
  assert.match(tried[0], /none of those numbers is checked/, "its accessible label must say the numbers are not checked");
  // IT NAMES THE ROW IT IS ABOUT (2026-09-29, round 3). A cold walk read the unnamed line as doubt about
  // the number shown, while every live attempt was of another row. "Is it the row shown" is decided by
  // WHOLE-ROW equality with the pin: this fixture's tried row shares its value 857.5662 with the pin
  // `| 857.5662 |` and is a different row, so a value or substring match would call it shown.
  assert.match(tried[1], /857\.5662 \[Ref2026\]/, "the attempted line must name the tried row by its value and reference key");
  assert.match(tried[1], /another row/, "a tried row that is not a displayed pin must be called another row");
  assert.ok(!/the row shown/.test(tried[1]), "a tried row sharing only its VALUE with the pin must not be called the row shown");
  const shownTried = triedOn(withAudits([readAudit({ verdict: "UNREACHABLE", ...auditRow("| 857.5662 |"), fetchedAt: "2026-09-11" })]), "87a");
  assert.ok(shownTried, "positive control: an attempt of the displayed row must show the attempted line");
  assert.match(shownTried[1], /the row shown/, "an attempt of the displayed row itself must say so");
  assert.ok(!/another row/.test(shownTried[1]), "and must not call the displayed row another row");
  for (const forbidden of [/\brecord\b/i, /\bbest\b/i, /strongest/i, /\bverified\b/i, /\bcorrect\b/i, /\bcurrent\b/i, /\blatest\b/i]) {
    assert.ok(!forbidden.test(tried[0]), `the attempted line must make no record claim — matched ${forbidden}`);
  }
  // It takes the read badge's exclusions.
  assert.equal(triedOn(withAudits([readAudit({ verdict: "UNREACHABLE", inMirror: false })]), "87a"), null,
    "a stale attempt describes an earlier table and must not show the attempted line");
  assert.equal(triedOn(withAudits([readAudit({ verdict: "UNREACHABLE", leg: "citation-well-formed" })]), "87a"), null,
    "a citation-check attempt is not a bound row and must not show the attempted line");
  // Any reading on the constant wins over an attempt.
  const readBeatsTried = withAudits([
    readAudit({ verdict: "UNREACHABLE", fetchedAt: "2026-09-11" }),
    readAudit({ id: "A-47-T3", rowLine: 7, ...auditRow("| 901.0 | [Ref2026] |") }),
  ]);
  assert.ok(badgeOn(readBeatsTried, "87a"), "positive control: the reading must badge");
  assert.equal(triedOn(readBeatsTried, "87a"), null, "a constant with a reading must not also show the attempted line");
  // The date: the latest attempt, an MT day when the record states one, none rather than a guess.
  assert.equal(attemptDate("2026-09-25 UTC (2026-09-24 evening MT), between 01:46Z and 01:49Z"), "2026-09-24");
  assert.equal(attemptDate("2026-09-16 at 15:51Z for the arXiv reads"), "2026-09-16");
  assert.equal(attemptDate("in the session that recorded them"), null);
  assert.equal(attemptDate(undefined), null);
  const twoAttempts = triedOn(withAudits([
    readAudit({ verdict: "UNREACHABLE", fetchedAt: "2026-09-11" }),
    readAudit({ id: "A-47-T4", verdict: "UNREACHABLE", rowLine: 8, ...auditRow("| 902.0 | [Ref2026] |"), fetchedAt: "2026-09-20" }),
  ]), "87a");
  assert.match(twoAttempts[1], /tried 2026-09-20/, "with two attempts the line must carry the LATEST");
  assert.match(twoAttempts[1], /2 rows: 857\.5662 \[Ref2026\]; 902\.0 \[Ref2026\]/, "two attempted rows must both be named, not counted");
  const retried = triedOn(withAudits([
    readAudit({ verdict: "UNREACHABLE", fetchedAt: "2026-09-11" }),
    readAudit({ id: "A-47-T5", verdict: "UNREACHABLE", fetchedAt: "2026-09-20" }),
  ]), "87a");
  assert.ok(!/rows:/.test(retried[1]), "a retry of the SAME row is one row, not two");
  assert.equal((retried[1].match(/857\.5662/g) || []).length, 1, "and the retried row is named once");
  // The key and the date printed come from the SAME attempt (review R4, 2026-09-29): the first version
  // kept the first attempt's key and printed the latest attempt's date.
  const rekeyed = triedOn(withAudits([
    readAudit({ verdict: "UNREACHABLE", fetchedAt: "2026-09-11" }),
    readAudit({ id: "A-47-T6", citedRef: "Other2027", verdict: "UNREACHABLE", fetchedAt: "2026-09-20" }),
  ]), "87a");
  // Review B2 (2026-09-29, round 2): choosing "the latest attempt's key" needs a chronology that
  // day-only dates cannot give, so a retried row names EVERY key it was tried through, and no key is
  // presented as the one that goes with the date.
  // Review S3 (2026-10-01 round 2): the row credits its value to Ref2026 only, so Other2027 is named as a
  // key it was ALSO tried through, never printed beside the value as if credited.
  assert.match(rekeyed[1], /857\.5662 \[Ref2026\] \(also tried through \[Other2027\]\) \(tried 2026-09-20\)/, "a retried row names every key it was tried through, the value only beside the credited one, and the latest recorded day");
  assert.equal((rekeyed[1].match(/857\.5662/g) || []).length, 1, "and is still one row");
  assert.match(unreachablePage, /we were turned away or found nothing; a date, when it gives one, is the latest day recorded among those attempts/,
    "the page must explain the attempted line, and must not promise a date every line cannot give");
  // Review B1 (round 2): a reading that has gone stale is still a reading, so neither the hint nor the
  // label may deny that a number was ever checked; they say what the code knows, no reading matched today.
  assert.match(unreachablePage, /We have no reading we can match to what it names as it stands today/, "the hint says what is known: no reading matched today");
  assert.ok(!/No number it names has been checked/.test(unreachablePage), "and never the absolute denial round 2 refuted");
  assert.match(tried[0], /no reading we can match today to what is named here or to the rows shown here/, "the label says the same, with any number of named rows");
  assert.match(unreachablePage, /When an italic line says <em>another row<\/em>, the row it names is not one of those shown here/,
    "the page must say what another row means, so the line cannot be read as doubt about the rows shown");
  // Review R1 (2026-10-01, round 2): read badges now say "another row" too, and for them the claim that
  // the rows shown have no reading is false (1b: the badge names an UNRESOLVED row while its shown
  // upper row has a SOUND reading). So the no-reading clause must be scoped to the italic line, and the
  // read line's own "another row" must be explained without it.
  assert.ok(!/When it says <em>another row<\/em>/.test(unreachablePage), "the unscoped wording must not return");
  assert.match(unreachablePage, /In such a line, <em>another row<\/em> means the named row is not one of those shown here; the rows shown may have readings of their own/,
    "a read line's another row must be explained without claiming the shown rows are unread");
  // Review R2: a read line is not always about the number (26a's reading checked only the comment's
  // attribution), so the explanation must not say we read the number.
  assert.ok(!/read the number there/.test(unreachablePage), "the explanation must not claim the number was read");
  assert.ok(!/that row&rsquo;s number/.test(unreachablePage),
    "the hint must not say \"that row's number\" in any form: the superseded one pointed at the row shown (review R1)");
  const undated = triedOn(withAudits([readAudit({ verdict: "UNREACHABLE" })]), "87a");
  assert.equal(undated[1], "we could not open the source for another row, 857.5662 [Ref2026]", "an undated attempt must print no date rather than a guessed one");

  // 3. A reference entry is not a bound row.
  assert.equal(badgeOn(withAudits([readAudit({ leg: "citation-well-formed" })]), "87a"), null,
    "a citation check is not a bound row and must not badge the constant as read");

  // 4. An unrecognised verdict is dropped, never printed — the 2026-09-10 record-claim shape.
  const bogusPage = withAudits([readAudit({ verdict: "VERIFIED BEST KNOWN BOUND" })]);
  assert.equal(badgeOn(bogusPage, "87a"), null, "an unrecognised verdict must not badge");
  assert.ok(!/VERIFIED BEST KNOWN BOUND/.test(bogusPage), "an unrecognised verdict must never reach the page as text");

  // 5. WORST VERDICT WINS: a supported row beside an unsupported one must never read as supported.
  const mixed = badgeOn(withAudits([
    readAudit(),
    readAudit({ id: "A-47-T2", verdict: "DEFECTIVE", rowLine: 6, ...auditRow("| 900.0 | [Ref2026] |") }),
  ]), "87a");
  assert.ok(mixed, "positive control: the mixed constant must badge at all");
  assert.match(mixed[1], /does not support/, "SOUND beside DEFECTIVE must badge as DEFECTIVE, never as supported");
  assert.match(mixed[0], /class="read read-defective"/, "the defective badge must carry its caution class");
  // Review gap (2026-10-01 round 2): the badge names ONLY the rows carrying its own verdict.
  assert.match(mixed[1], /900\.0 \[Ref2026\]/, "the DEFECTIVE badge must name the row that earned it");
  assert.ok(!/857\.5662/.test(mixed[1]), "and must not name the SOUND row under a DEFECTIVE label");

  // 5b. A DECLARED SETTLEMENT (A-73, 2026-10-07): a SOUND reading that names an UNRESOLVED reading of
  // the SAME row in `settles` sets it aside on the index badge; every other shape keeps worst-wins.
  // Meaning guards first ("not settled" present or absent), the exact-text pin last.
  const open = readAudit({ verdict: "UNRESOLVED" });
  const answer = (over = {}) => readAudit({ id: "A-47-T9", verdict: "SOUND", settles: "A-47-T1", ...over });
  const NOT_SETTLED = /not settled/;
  const unlinked = badgeOn(withAudits([open, answer({ settles: undefined })]), "87a");
  assert.ok(unlinked, "positive control: the two-reading constant must badge at all");
  assert.match(unlinked[1], NOT_SETTLED, "positive control: without a link, worst-wins names the row as not settled");
  const settledBadge = badgeOn(withAudits([open, answer()]), "87a");
  assert.ok(settledBadge, "a settled row still leaves a SOUND reading, so the constant must still badge");
  assert.ok(!NOT_SETTLED.test(settledBadge[1]), "a valid declaration must set the UNRESOLVED reading aside on the index");
  const stays = [
    ["the link names no entry", [open, answer({ settles: "A-47-T404" })]],
    // No other UNRESOLVED reading here, so a wrongly cleared target leaves no "not settled" (Codex r1:
    // with `open` beside it this case could not see the mutation).
    ["the link names a reading of ANOTHER row", [readAudit({ id: "A-47-T8", verdict: "UNRESOLVED", rowLine: 6, ...auditRow("| 900.0 | [Ref2026] |") }), answer({ settles: "A-47-T8" })]],
    ["the two readings carry different row hashes", [open, answer({ rowLine: 6, ...auditRow("| 900.0 | [Ref2026] |") })]],
    ["the two readings cite different keys", [open, answer({ citedRef: "Other2027" })]],
    ["the declaring reading is in another constant", [open, answer({ constant: "10a" })]],
    ["the declaring reading is not SOUND", [open, answer({ verdict: "UNRESOLVED" })]],
    // A duplicated id, in BOTH store orders, so neither "first copy wins" nor "last copy wins" passes
    // (Codex r1, 2026-10-07: one order caught only last-wins). The duplicate is SOUND so that clearing
    // `open` would leave no "not settled" on the badge.
    ["the named id is held by two entries (duplicate first)", [readAudit({ rowLine: 6, ...auditRow("| 900.0 | [Ref2026] |") }), open, answer()]],
    ["the named id is held by two entries (duplicate last)", [open, readAudit({ rowLine: 6, ...auditRow("| 900.0 | [Ref2026] |") }), answer()]],
    // Codex r1's store shape: the duplicate is filtered out BEFORE settlement (stale here; another
    // constant below), so only a store-wide count can see the ambiguity.
    ["the named id is also held by a STALE entry", [open, readAudit({ verdict: "UNRESOLVED", inMirror: false }), answer()]],
    ["the named id is also held by an entry of ANOTHER constant", [open, readAudit({ constant: "10a" }), answer()]],
    ["settles is not a string", [open, answer({ settles: 2 })]],
  ];
  for (const [why, audits] of stays) {
    const b = badgeOn(withAudits(audits), "87a");
    assert.ok(b, `positive control (${why}): the constant must still badge`);
    assert.match(b[1], NOT_SETTLED, `worst-wins must hold when ${why}`);
  }
  // A non-SOUND declarer keeps its own bad verdict on the same row, so the BADGE cannot show whether it
  // settled anything (red-arm 2026-10-07: dropping the SOUND condition passed every badge assertion).
  // The contract is pinned on settledIds itself instead.
  assert.equal(settledIds([open, answer()]).size, 1, "positive control: a valid link settles one reading");
  assert.equal(settledIds([open, answer({ verdict: "UNRESOLVED" })]).size, 0, "an UNRESOLVED reading settles nothing");
  assert.equal(settledIds([open, answer({ verdict: "DEFECTIVE" })]).size, 0, "a DEFECTIVE reading settles nothing");
  // Conditions the badge cannot see because badgeFor filters first (Codex r1 coverage table).
  assert.equal(settledIds([open, answer({ constant: "10a" })]).size, 0, "a declarer in another constant settles nothing");
  assert.equal(settledIds([open, answer({ settles: ["A-47-T1"] })]).size, 0, "a non-string settles settles nothing");
  // The type guard IS reachable (Codex r2, 2026-10-07; round 1's "untestable" note here was wrong):
  // usableAudit requires no `id` and allows an absent `settles`, so without the guard an id-less
  // UNRESOLVED reading would be "settled" by any SOUND reading that declares nothing.
  const idless = [readAudit({ id: undefined, verdict: "UNRESOLVED" }), answer({ settles: undefined })];
  assert.equal(settledIds(idless, { audits: idless }).size, 0, "an absent settles must never match an absent id");
  // ONE GUARD NO ASSERTION CAN SEE (red-arm 2026-10-07, mutant exits 0), kept as defence:
  // `r.settles === r.id`, since a self-link cannot be both the SOUND declarer and the UNRESOLVED target.
  const defect = badgeOn(withAudits([readAudit({ verdict: "DEFECTIVE" }), answer()]), "87a");
  assert.match(defect[1], /does not support/, "a declaration must never set a DEFECTIVE reading aside");
  assert.equal(settledBadge[1], "checked against material for its cited source: another row, 857.5662 [Ref2026]",
    "pin: the settled constant reads exactly as one SOUND reading of that row");

  // 6. NO RECORD CLAIM in any wording a badge can take.
  for (const verdict of ["SOUND", "UNRESOLVED", "DEFECTIVE"]) {
    const b = badgeOn(withAudits([readAudit({ verdict })]), "87a");
    assert.ok(b, `positive control: a provable ${verdict} read must badge before its wording is judged`);
    for (const forbidden of [/\brecord\b/i, /\bbest\b/i, /strongest/i, /\bverified\b/i, /\bcorrect\b/i, /\bcurrent\b/i, /\blatest\b/i]) {
      assert.ok(!forbidden.test(b[0]), `the ${verdict} badge must make no record claim — matched ${forbidden}`);
    }
    // Review round 5 (R5-6a): 22a's and 32a's badges said "read against its source" where only a
    // preprint was read; no badge may say the source itself was read, or that a cited source fails a row.
    for (const claim of [/>read against/, /a cited source does not support/]) {
      assert.ok(!claim.test(b[0]), `the ${verdict} badge must claim only what was checked — matched ${claim}`);
    }
  }

  // 7. SILENT on a constant with no reading, on the same page as one that has one.
  assert.equal(badgeOn(soundPage, "10a"), null, "a constant with no provable reading must carry no badge");
  assert.equal(badgeOn(withAudits([]), "87a"), null, "with the store emptied the badge must disappear");

  // 8. An absent badge must be explained WITHOUT claiming nothing was ever read, and never as a fault.
  // Adversarial review 2026-09-14: the first wording said a missing badge meant "we have not done that
  // reading yet". A constant whose only reading has gone stale also carries no badge, and its page
  // describes that reading as an earlier version of the table — so the index contradicted the page for
  // exactly the rows where upstream had moved under us.
  assert.match(soundPage, /we have no reading we can match to the row as it stands today/,
    "the page must explain a missing badge as unmatched-today, covering a reading that has gone stale");
  assert.match(soundPage, /It is not a sign that anything is wrong/,
    "the page must say that a missing badge is not a finding");
  assert.ok(!/we have not done that reading yet, not that anything is wrong/.test(soundPage),
    "the superseded wording claimed no reading had ever happened and must not return");

  // The stale-only constant is the case that wording exists for: no badge, and the page still holds
  // the reading. Asserted here so the copy and the guard cannot drift apart.
  const staleOnly = withAudits([readAudit({ inMirror: false })]);
  assert.match(staleOnly, /<tr id="c-87a"/, "positive control: the stale-only constant must render");
  assert.equal(badgeOn(staleOnly, "87a"), null, "a constant whose only reading is stale must carry no badge");
  assert.match(staleOnly, /we have no reading we can match to the row as it stands today/,
    "and the page must still explain that absence in a way that is true of it");
  assert.match(soundPage, /never about whether it is the strongest bound known/,
    "the page must say the badge is not a record claim");

  // A-62 (2026-10-01 round 2): THE READ BADGE NAMES ITS ROW. The fixture pins "| 857.5662 |" and the
  // reading is of "| 857.5662 | [Ref2026] |", a different row, so the badge must say "another row" and
  // name it. MEANING first: a badge beside an unread shown row with no row named is the defect.
  const sound = badgeOn(soundPage, "87a");
  assert.match(sound[1], /another row, 857\.5662 \[Ref2026\]/,
    "a read badge beside a row that was not read must name the row that was");
  assert.ok(!/the row shown/.test(sound[1]), "and must not call the read row the one shown");
  //   The shown case: pin the audited row itself, and the badge must say so. This proves the pinned
  //   rows reach the badge; any other array fails here.
  const shownClaims = discloseClaims.map((c) => (c.id === "pin:87a:U" ? { ...c, expect: "| 857.5662 | [Ref2026] |" } : c));
  const shownBadge = badgeOn(renderHtml(buildRows(shownClaims, { withDates: false, reports: [], audits: { audits: [readAudit()] } }), manifest, "2026-09-14"), "87a");
  assert.ok(shownBadge, "positive control: the shown-row fixture must badge");
  assert.match(shownBadge[1], /the row shown, 857\.5662 \[Ref2026\]/, "a read badge on the row shown must say it is that row");
  //   Two rows read with the same verdict are named one per row, a retry of one row counted once.
  const twoRows = badgeOn(withAudits([readAudit(), readAudit({ id: "A-47-T2", citedRef: "Other2020", rowLine: 4, ...auditRow("| 900.1 | [Other2020] |") }), readAudit({ id: "A-47-T3" })]), "87a");
  assert.match(twoRows[1], /2 rows, 857\.5662 \[Ref2026\]; 900\.1 \[Other2020\]/, "each read row is named once");
  //   Two rows, one of them shown: the shown one is marked, the other is not (review gap, round 2).
  const twoShown = badgeOn(renderHtml(buildRows(shownClaims, { withDates: false, reports: [], audits: { audits: [readAudit(), readAudit({ id: "A-47-T2", citedRef: "Other2020", rowLine: 4, ...auditRow("| 900.1 | [Other2020] |") })] } }), manifest, "2026-09-14"), "87a");
  assert.match(twoShown[1], /857\.5662 \[Ref2026\] \(shown\); 900\.1 \[Other2020\]$/, "in a multi-row badge, only the shown row is marked (shown)");
  //   Review R2: a row that credits its bound to someone else and cites the key only in its comment must
  //   not have its value paired with the key (26a: "\infty [DMP2019]", where the row credits "Trivial").
  const commentOnly = badgeOn(withAudits([readAudit({ citedRef: "DMP2019", ...auditRow("| 857.5662 | Trivial | best estimate [DMP2019] |") })]), "87a");
  assert.ok(commentOnly, "positive control: the comment-cited reading must badge");
  assert.ok(!/857\.5662 \[DMP2019\]/.test(commentOnly[1]), "the value must not be paired with a key the row does not credit it to");
  assert.match(commentOnly[1], /\[DMP2019\], cited in the comment of that row/, "the line must say where the key is cited");
  // Review B1 (round 2): a comment can cite a key FOR the bound (35a: "Achieved by constant step sizes.
  // See, e.g., [B2015]."), so the line must not say the key is not for the bound.
  assert.ok(!/not for its bound/.test(commentOnly[1]), "the line must not claim the comment's key is unrelated to the bound");
  // Review S1/S2/S3 (round 2): whole keys only, unescaped pipes only, value only beside credited keys.
  const sibling = badgeOn(withAudits([readAudit({ citedRef: "H2016", ...auditRow("| 857.5662 | [H2016b] | see [H2016] |") })]), "87a");
  assert.ok(!/857\.5662 \[H2016\]/.test(sibling[1]), "a key must not match inside a longer key in the credit cell");
  assert.match(sibling[1], /\[H2016\], cited in the comment of that row/, "and is found as a whole key in the comment");
  const siblingOnly = badgeOn(withAudits([readAudit({ citedRef: "H2016", ...auditRow("| 857.5662 | [H2016b] | see [H2016b] |") })]), "87a");
  assert.ok(!/cited in the comment/.test(siblingOnly[1]) && !/857\.5662/.test(siblingOnly[1]), "a key found only inside longer keys is placed nowhere and the value is withheld");
  const piped = badgeOn(withAudits([readAudit({ citedRef: "H2016", ...auditRow("| $\\|x\\|$ | [H2016] | |") })]), "87a");
  // The VALUE itself is truncated at an escaped pipe by lookup.mjs's boundCell (pre-existing, shared
  // with search; no stored row has the shape; recorded as a finding). Asserted here: the CREDIT placement.
  assert.match(piped[1], / \[H2016\]$/, "an escaped pipe in the value must not shift the credit cell");
  assert.ok(!/cited in the comment/.test(piped[1]), "so the credited key is never reported as a comment citation");
  const linked = badgeOn(withAudits([readAudit({ citedRef: "Wu2023", ...auditRow("| 857.5662 | [[Wu2023](#Wu2023)] | |") })]), "87a");
  assert.match(linked[1], /857\.5662 \[Wu2023\]/, "the linked-key form counts as a whole key in the credit cell");
  // The index paragraph's method sentence (review B2): the cited edition is not always what was read.
  assert.ok(!/we opened the source one of its bound rows cites/.test(soundPage), "the paragraph must not claim the cited source itself was opened");
  assert.match(soundPage, /another copy or edition of it/, "the paragraph must say another copy or edition may be what was read");
  // Review round 3 (C1): the pages do not name the part of a row that was checked (15a, 20a), so the
  // paragraph must not promise they do; it says a CLAIM in the row was checked, which every audit is.
  // MEANING FIRST, the wording pin after it.
  assert.ok(!/the part of it its page names/.test(soundPage) && !/what we checked and what we found/.test(soundPage),
    "the paragraph must not promise the page names what was checked");
  assert.match(soundPage, /we checked a claim in one of its bound rows/, "the paragraph must say a claim in the row was checked, not the row");
  assert.match(soundPage, /its page says what we reached and what we found/, "and send the reader to the page for what was reached");

  // EQUALITY PINS LAST.
  assert.match(sound[0], /href="c\/87a\.html"/, "the badge must link the constant's own page, where the row and verdict live");
  assert.equal(sound[1], "checked against material for its cited source: another row, 857.5662 [Ref2026]");

  // An OPEN report reads "open" and gets no date — a closed-on date on an open report would be
  // a fabricated fact, and the label builds that date from state rather than from presence.
  assert.equal(reportLabel({ issue: 7, topic: "the printed value", state: "OPEN", closedAt: null }), "we reported this row · #7, about the printed value · open");
  assert.equal(reportLabel({ issue: 7, topic: "the printed value", state: "OPEN", closedAt: "2026-08-23T17:15:35Z" }), "we reported this row · #7, about the printed value · open");

  // ONLY an approved topic renders; everything else is REFUSED, never dropped (Codex r1 and r2: two
  // rounds beat a matcher over free text). The causal phrasings both rounds found come first, then a
  // near-miss of an approved phrase (proving this is exact membership, not a pattern), then the
  // shape cases and a missing topic.
  for (const bad of ["prompted by our report", "the update prompted by this report", "the printed value ", "The printed value", ["the printed value"], "the record row", "a <b>tag</b>", "", undefined, null]) {
    assert.throws(() => reportLabel({ issue: 9, state: "OPEN", topic: bad }), /APPROVED_REPORT_TOPICS/, `a topic ${JSON.stringify(bad)} must be refused`);
  }
  // Every approved topic must itself keep the rule the set exists for: it names a question, never an
  // outcome, and never says "record" (generated pins assert position, never "the record").
  for (const t of APPROVED_REPORT_TOPICS) {
    assert.ok(!/caus|because|thanks|led to|fixed|prompt|record|\b(we|us|our)\b|[<>&"`]/i.test(t), `approved topic ${JSON.stringify(t)} breaks the set's own rule`);
  }
  assert.equal(reportLabel({ issue: 9, state: "OPEN", topic: "the printed value" }), "we reported this row · #9, about the printed value · open",
    "positive control: an approved topic renders");
  // The canonical list cannot be changed through its export, and the check takes no override (Codex r3).
  assert.ok(Object.isFrozen(APPROVED_REPORT_TOPICS), "the approved-topic list must be frozen");
  assert.throws(() => reportTopic({ issue: 9, topic: "the update prompted by this report" }, ["the update prompted by this report"]), /APPROVED_REPORT_TOPICS/,
    "a caller-supplied list must not widen the allowlist");
  // Every link names its report number, as the intro promises, so a non-integer issue is REFUSED (Codex r3).
  for (const badIssue of [1.5, 0, -2, "150", null, undefined]) {
    assert.throws(() => reportLabel({ issue: badIssue, topic: "the printed value", state: "OPEN" }), /issue must be a positive integer/, `issue ${JSON.stringify(badIssue)} must be refused`);
  }
  // A filing time must be a REAL time, not only the shape of one (Codex r3).
  assert.ok(isIsoUtc("2026-10-29T15:59:10Z"), "positive control: a real ISO UTC time passes");
  for (const badTime of ["2026-99-99T99:99:99Z", "2026-02-30T00:00:00Z", "2026-10-29", "", null]) assert.ok(!isIsoUtc(badTime), `filed ${JSON.stringify(badTime)} must be refused`);
  // A record with no filing time is REFUSED rather than sorted first (Codex r2).
  assert.throws(() => reportsFor("87a", [{ path: "constants/87a.md", issue: 3, topic: "the printed value", state: "OPEN" }]), /filed must be an ISO UTC timestamp/,
    "a report with no filing time must be refused, not sorted first");

  // reportsFor keys on the exact upstream path, so a neighbouring id never inherits a disclosure,
  // and it returns EVERY report for the path, oldest filing first (A-95).
  assert.deepEqual(reportsFor("87a", filedFixture).map((r) => r.issue), [150, 289]);
  assert.deepEqual(reportsFor("7a", filedFixture), []);
  assert.deepEqual(reportsFor("87a", []), []);
  assert.deepEqual(reportsFor("87a", null), []);

  // THE COMMITTED RECORD renders: every topic in ledger/upstream-reports.json is an approved one,
  // and the real 87a row discloses every report the record holds for it.
  const committed = loadReports();
  for (const rep of committed) assert.doesNotThrow(() => reportLabel(rep), `the committed record's report ${rep.issue} must render`);
  const committed87a = committed.filter((r) => r.path === "constants/87a.md").length;
  assert.ok(committed87a > 0, "positive control: the committed record names constants/87a.md");
  assert.equal(reportsFor("87a", committed).length, committed87a, "the 87a row must disclose every report the record holds for it");

  // A hostile url in the record is attribute-escaped rather than breaking out of the href.
  const hostileFiled = [{ path: "constants/87a.md", issue: 1, filed: "2026-08-01T00:00:00Z", topic: "the printed value", url: 'https://example.invalid/"><script>x</script>', state: "OPEN" }];
  const hostileDisclosed = renderHtml(buildRows(discloseClaims, { withDates: false, reports: hostileFiled, audits: { audits: [] } }), manifest, "2026-09-02");
  assert.ok(hostileDisclosed.length > 2000, "positive control: the hostile-disclosure page must render before any absence is asserted");
  assert.ok(!/<script>x<\/script>/.test(hostileDisclosed), "a url in the filed-report record reached the page as markup");

  // A constant name carrying markup, a quote and an ampersand. This is what pins the encoding
  // ORDER: encodeURIComponent must run before esc, or a name can break out of the href attribute.
  const hostile = [{
    id: "pin:3a:U",
    statement: 'Last-listed upper-bound table row for Tea & "q" <b>x</b> (3a.md)',
    url: "https://example.invalid/3a.md",
    expect: "| 3 | X |",
  }];
  const hostileHtml = renderHtml(buildRows(hostile, { withDates: false, audits: { audits: [] } }), manifest, "2026-08-20");
  assert.ok(hostileHtml.length > 2000, "positive control: the hostile page must render before any absence is asserted");
  // Match the ROW link by its prefilled title, not by being the first issues/new href on the page.
  // It was positional, and adding the empty state's plain /issues/new link above the table made
  // this grab that one instead — the assertion then failed against a URL it was never about.
  // A test that identifies its subject by position breaks when anything is inserted above it.
  const href = hostileHtml.match(/href="(https:\/\/github\.com\/[^"]*issues\/new\?title=Row%20looks%20wrong[^"]*)"/)[1];
  assert.match(href, /%3Cb%3E/, "markup in a constant name must arrive percent-encoded");
  assert.match(href, /Tea%20%26%20/, "a literal ampersand in a name must be percent-encoded, not left as a separator");
  assert.match(href, /&amp;body=/, "the real query separator must be HTML-escaped in the attribute");
  // SILENT half, asserted only after the positive control above.
  assert.doesNotMatch(href, /<b>|<\/b>/, "raw markup must never reach the href");
  assert.doesNotMatch(href, /%26amp%3B/, "esc must not have run before encodeURIComponent");

  // --- Per-row citation, added 2026-08-29. Both KP-78 answers. ---
  // The load-bearing property is NOT that a citation renders: it is that the citation carries its
  // own caveat, because a citation is the only artifact on this page that travels away from the
  // context that qualifies it. A citation naming a bound with no "not a claim about the current
  // record" beside it is this lane manufacturing exactly the mis-citation it exists to catch.
  const citeRow = buildRows([{
    id: "pin:15a:U",
    statement: "Last-listed upper-bound table row for A test constant (15a.md)",
    url: "https://example.invalid/15a.md",
    expect: "| $2.371177$ | [XYZ] | prose |",
  }], { withDates: false, audits: { audits: [] } })[0];
  const cite = citation(citeRow, "abcdef1234567890");
  assert.ok(cite.length > 80, "positive control: the citation must render before any absence is asserted");
  assert.match(cite, /A test constant \(15a\)/, "the citation must name the constant and its id");
  assert.match(cite, /upper bound: \$2\.371177\$/, "the citation must carry the pinned bound, not just a link");
  assert.match(cite, /lower bound: not pinned/, "a missing side must say so rather than be omitted");
  assert.match(cite, /teorth\/optimizationproblems@abcdef1/, "the citation must name the upstream sha it was mirrored at");
  // THE CAVEAT MUST TRAVEL. Worth recording how this wording was reached: the first draft said
  // "not a claim about the current record", and the page's own standing guard — doesNotMatch
  // /is the record|current record|best known bound is/ — fired on it. The guard cannot parse
  // negation, so it read a DISCLAIMER as the claim. The fix was to reword the caveat, never to
  // loosen the guard: a page one edit away from asserting a record is exactly what it is for, and
  // "weaken the verifier so the candidate passes" is the move this repo forbids everywhere else.
  assert.match(cite, /a listing position, not a statement that this bound is the strongest or most recent/,
    "a citation without its caveat invites the mis-citation this ledger exists to catch");
  assert.match(cite, /A snapshot at that sha, not a live read/, "the citation must say it is a snapshot");
  // THE ADDRESS MUST BE THE CANONICAL ONE (A-40). Both polarities, because the failure this pins is
  // a silent REGRESSION to the anchor form rather than a broken render: a citation ending at
  // `#c-15a` still looks like a working citation, and the only thing wrong with it is that the site
  // declares a different URL authoritative for the same object.
  assert.match(cite, /https:\/\/u00dxk2\.github\.io\/bounds-ledger\/c\/15a\.html/,
    "the citation must carry the constant's own canonical page, which is the address this site declares authoritative");
  assert.doesNotMatch(cite, /bounds-ledger\/#c-/,
    "a citation must not hand out the in-table anchor: the site would then publish two addresses for one constant");
  // The row must never be described in a way the generated pins do not support (header point 2).
  assert.doesNotMatch(cite, /\bbest known\b|\brecord is\b|\bcurrent best\b/i,
    "a citation must not upgrade a listing-position pin into a record claim");
  // Rendered form: escaped at embed, never double-escaped, and reachable without JS.
  const hostileCite = hostileHtml.match(/<details class="cite">.*?<\/details>/s)[0];
  assert.match(hostileCite, /<summary[^>]*>cite<\/summary>/, "the citation must be revealed by native details/summary, not script");
  assert.match(hostileCite, /Tea &amp; &quot;q&quot; &lt;b&gt;x&lt;\/b&gt;/, "a hostile constant name must be HTML-escaped in the citation block");
  assert.doesNotMatch(hostileCite, /&amp;amp;/, "esc must run once — a double-escaped citation would paste as &amp;amp;");
  assert.doesNotMatch(hostileCite, /<b>x<\/b>/, "raw markup must never reach the citation block");

  // --- Order-by-most-recently-updated, added 2026-08-23. Both KP-78 answers. ---
  // The date CHOICE is the real logic and is exported so it can be tested for real; the reorder
  // itself is four lines of DOM glue in the inlined script, which this suite can only assert is
  // wired, not execute. Saying which is which matters: an assertion that a <script> contains a
  // string is evidence the code SHIPPED, not evidence it WORKS.
  assert.equal(newerOf("2026-07-24", "2026-08-14"), "2026-08-14", "a row's date is the later of its two sides");
  assert.equal(newerOf("2026-08-14", "2026-07-24"), "2026-08-14", "argument order must not matter");
  assert.equal(newerOf(null, "2026-08-14"), "2026-08-14", "one dated side is enough to date the row");
  assert.equal(newerOf("2026-08-14", null), "2026-08-14", "one dated side is enough, either side");
  assert.equal(newerOf(null, null), null, "no dated side leaves the row undated, never today's date");

  // FIRES: a dated row publishes the LATER date, so ordering can reach it without re-deriving.
  const dated = renderHtml([
    { id: "10a", title: "Grothendieck", url: "https://example.invalid/10a.md", upper: "| 1.78 | K |", lower: "| 1.67 | D |", upperChanged: "2026-07-24", lowerChanged: "2026-08-14", changed: newerOf("2026-07-24", "2026-08-14") },
    { id: "2a", title: "Crouzeix", url: "https://example.invalid/2a.md", upper: "| 2 | X |", lower: null, upperChanged: null, lowerChanged: null, changed: null },
  ], manifest, "2026-08-20");
  assert.ok(dated.length > 2000, "positive control: the dated page must render before any absence is asserted");
  assert.match(dated, /data-changed="2026-08-14"/, "a moved row must carry its later date as sortable data");
  assert.match(dated, /<select id="sort"/, "the page must offer an ordering control");
  assert.match(dated, /value="recent"/, "the ordering control must offer most-recently-updated");
  assert.match(dated, /rows\.appendChild/, "the reorder must actually be wired into the page script");

  // SILENT half, asserted only after the positive control above. An undated row must publish an
  // EMPTY data-changed — not today, not the bootstrap date, not omitted-and-guessed-at. This is
  // the zero-versus-absent line the repo polices, now on a sort key.
  assert.match(dated, /data-changed=""/, "an undated row must publish an empty date, not a fabricated one");
  assert.doesNotMatch(dated, /data-changed="20\d\d-\d\d-\d\dT/, "dates must stay plain calendar days, never timestamps");
  // The page must not upgrade "our pin text changed" into "the record moved on this date".
  assert.doesNotMatch(dated, /moved on|changed upstream on|record moved/i, "the date means our pin changed, and the page must not claim more");

  // The glue, EXECUTED rather than read. The four assertions above prove the reorder shipped; they
  // cannot prove it works, and "assert the source contains appendChild" is exactly the shape this
  // repo calls a detector that has never been shown to fire. So: pull the script out of the page it
  // actually generated — never a retyped copy, per the 2026-08-21 rule — and run it against a stub
  // DOM. No browser needed, and it guards the ordering permanently rather than once.
  const script = dated.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.ok(/appendChild/.test(script), "positive control: the extracted script must be the reorder, not an empty match");

  // `moved` defaults TRUE and `movedDate` defaults to `changed`, so the pre-existing date-ordering
  // cases stay in one group and keep testing exactly what they tested before A-42 instance 4.
  const tr = (id, changed, moved = true, movedDate = changed) => ({
    id,
    hidden: false,
    querySelectorAll: () => [],
    getAttribute: (k) =>
      k === "data-changed" ? changed
      : k === "data-moved" ? (moved ? "1" : "0")
      : k === "data-moved-date" ? movedDate
      : id,
  });
  const order = [];
  const trs = [tr("aug14", "2026-08-14"), tr("jul24", "2026-07-24"), tr("undated", ""), tr("aug02", "2026-08-02")];
  const el = (extra = {}) => ({ addEventListener(ev, fn) { this["on" + ev] = fn; }, ...extra });
  // A-80's shortened-match notice: every stub page carries it, as the rendered page does.
  const nearStub = () => ({ near: el({ hidden: true }), nearmsg: el({ textContent: "" }), nearask: el({ href: "" }) });
  const sortEl = el({ value: "id" });
  const qEl = el({ value: "" });
  const emptyEl = el({ hidden: true });
  const emptyqEl = el({ textContent: "" });
  const askEl = el({ href: "" });
  const rowsEl = el({ getElementsByTagName: () => trs, appendChild: (n) => order.push(n.id) });
  const nodes = { q: qEl, sort: sortEl, rows: rowsEl, count: el({ textContent: "" }), empty: emptyEl, emptyq: emptyqEl, emptyask: askEl, ...nearStub() };
  const stub = { getElementById: (i) => nodes[i] };

  new Function("document", script)(stub);
  sortEl.value = "recent";
  sortEl.onchange();

  // FIRES: newest first, and the undated row lands LAST rather than leading as an empty string would.
  assert.deepEqual(order, ["aug14", "aug02", "jul24", "undated"],
    "ordering by most recent must put the newest date first and an undated row last");

  // SILENT half: switching back to id order restores the document order exactly.
  order.length = 0;
  sortEl.value = "id";
  sortEl.onchange();
  assert.deepEqual(order, ["aug14", "jul24", "undated", "aug02"],
    "switching back to id order must restore the original row order, not a re-sorted one");

  // --- A-42 instance 4: the ordering must rank by MOVEMENT, not by the day we arrived. ---
  // The pure predicate first, both polarities, before anything about the DOM.
  assert.equal(hasMoved("value", "first"), true, "a moved upper bound makes the row a movement");
  assert.equal(hasMoved("first", "value"), true, "either side counts — a moved lower bound is a movement");
  assert.equal(hasMoved("text", "first"), true,
    "an editorial edit IS something we observed; this repo treats editorial drift as real drift");
  assert.equal(hasMoved("first", "first"), false,
    "a row we have only ever watched sit still has not moved, however recently we pinned it");
  assert.equal(hasMoved(null, null), false, "no kind on either side is not a movement");

  // THE DECISIVE CASE, executed against the real page script. A row we merely STARTED WATCHING
  // today must not outrank a row whose bound actually moved earlier — that inversion is the whole
  // defect, and a date-only key gets it exactly backwards. Before this change the expected order
  // here was ["justAdded", "reallyMoved"].
  const order2 = [];
  const trs2 = [
    tr("justAdded", "2026-09-09", false),
    tr("reallyMoved", "2026-08-14", true),
    tr("alsoAdded", "2026-09-08", false),
  ];
  const sortEl2 = el({ value: "id" });
  const rowsEl2 = el({ getElementsByTagName: () => trs2, appendChild: (n) => order2.push(n.id) });
  const nodes2 = { q: el({ value: "" }), sort: sortEl2, rows: rowsEl2, count: el({ textContent: "" }),
    empty: el({ hidden: true }), emptyq: el({ textContent: "" }), emptyask: el({ href: "" }), ...nearStub() };
  new Function("document", script)({ getElementById: (i) => nodes2[i] });
  sortEl2.value = "recent";
  sortEl2.onchange();
  assert.equal(order2[0], "reallyMoved",
    "a row we have SEEN move must lead, even though two never-moved rows carry later dates");
  assert.deepEqual(order2, ["reallyMoved", "justAdded", "alsoAdded"],
    "never-moved rows follow the moved one, still present and still ordered by date among themselves");

  // THE ADVERSARIAL-REVIEW REGRESSION, 2026-09-09, needs-attention finding on this very diff.
  // Grouping alone left the original bug alive INSIDE the moved group: a row joins it if either
  // side changed, but its `changed` date is the newer of BOTH sides, so a first pin on the other
  // bound could still outrank a genuine movement. The reviewer's own fixture, kept verbatim.
  assert.equal(movementDate("2026-08-14", "value", "2026-09-09", "first"), "2026-08-14",
    "a first pin on the OTHER bound must not become a moved row's movement date");
  assert.equal(movementDate("2026-08-14", "value", "2026-09-09", "text"), "2026-09-09",
    "when both sides really moved, the later of them wins");
  assert.equal(movementDate("2026-09-09", "first", null, null), null,
    "a row that never moved has no movement date at all — not its tracking date");

  const order3 = [];
  const trs3 = [
    // upper moved 08-14, lower FIRST-PINNED 09-09: moved, but its movement is the older one.
    tr("mixedBound", "2026-09-09", true, "2026-08-14"),
    tr("genuine0908", "2026-09-08", true, "2026-09-08"),
  ];
  const sortEl3 = el({ value: "id" });
  const rowsEl3 = el({ getElementsByTagName: () => trs3, appendChild: (n) => order3.push(n.id) });
  const nodes3 = { q: el({ value: "" }), sort: sortEl3, rows: rowsEl3, count: el({ textContent: "" }),
    empty: el({ hidden: true }), emptyq: el({ textContent: "" }), emptyask: el({ href: "" }), ...nearStub() };
  new Function("document", script)({ getElementById: (i) => nodes3[i] });
  sortEl3.value = "recent";
  sortEl3.onchange();
  assert.deepEqual(order3, ["genuine0908", "mixedBound"],
    "a real 09-08 movement must outrank a row whose only later date is a first pin on its other bound");

  // The rendered page must actually PUBLISH the attribute the ordering reads, in both states —
  // an ordering keyed on an attribute nobody emits would pass every assertion above and do nothing.
  const movedPage = renderHtml([
    { id: "10a", title: "Moved", url: "https://example.invalid/10a.md", upper: "| 1.78 | K |", lower: null,
      upperChanged: "2026-08-14", lowerChanged: null, upperKind: "value", lowerKind: null,
      changed: "2026-08-14", moved: hasMoved("value", null) },
    { id: "2a", title: "Only watched", url: "https://example.invalid/2a.md", upper: "| 2 | X |", lower: null,
      upperChanged: "2026-09-09", lowerChanged: null, upperKind: "first", lowerKind: null,
      changed: "2026-09-09", moved: hasMoved("first", null) },
  ], manifest, "2026-09-09");
  assert.ok(movedPage.length > 2000, "positive control: the page must render before any attribute claim");
  assert.match(movedPage, /id="c-10a"[^>]*data-moved="1"/, "a row we saw move must publish data-moved=1");
  assert.match(movedPage, /id="c-2a"[^>]*data-moved="0"/, "a row we only started watching must publish data-moved=0");
  // The control must describe what it now does; the old label promised recency alone.
  assert.doesNotMatch(movedPage, /Most recently updated first/,
    "the ordering no longer ranks by date alone, so the control must not still promise that");

  // --- Empty state, added 2026-08-23. Both KP-78 answers, executed not read. ---
  // A search matching nothing used to leave an empty table under a "0 constants" line, which
  // cannot distinguish "we do not watch this constant" from "you typed a name we file differently".
  assert.match(dated, /id="empty"[^>]*hidden/, "the empty state must ship hidden, not shown by default");

  qEl.value = "not-a-constant";
  qEl.oninput();
  // FIRES: a miss explains itself and offers a route that names what they searched for.
  assert.equal(emptyEl.hidden, false, "a search matching nothing must reveal the empty state");
  assert.equal(emptyqEl.textContent, "“not-a-constant”", "the empty state must quote the term back");
  // A-109, 2026-12-04: the issue the link files must still be COUNTED, and its title must state the
  // search and claim nothing about coverage. Meaning first, through report-rate.mjs's own
  // classifier, so a retitle here that the counter cannot read fails HERE instead of silently
  // moving outside reports into "not an arrival" in npm run reports. The wording pin is last.
  const { arrivalKind } = await import("./report-rate.mjs");
  const filed = (href) => { const u = new URL(href); return { title: u.searchParams.get("title") ?? "", body: u.searchParams.get("body") ?? "" }; };
  // The link must open a NEW issue draft on THIS repository: the href must begin with exactly the
  // draft address built from REPO (Codex r1: the query alone could pass; r2: a pathname check
  // passed on another host). One stated rule, not a parser of URL parts.
  const opensDraft = (href) => href.startsWith(`${REPO}/issues/new?`);
  assert.equal(opensDraft(askEl.href), true, "the empty state's link must open a new issue draft");
  assert.equal(arrivalKind(filed(askEl.href)), "empty-state",
    "the issue the empty state's link files must be counted by report-rate.mjs as an empty-state arrival");
  assert.equal(arrivalKind({ title: "retitled by the reader", body: filed(askEl.href).body }), "empty-state",
    "a reader who retitles that issue must still be counted, by the body's first line");
  assert.doesNotMatch(filed(askEl.href).title, /not tracked|untracked|not watch/i,
    "a search that found nothing cannot show the constant is untracked, so the title must not say so");
  assert.equal(filed(askEl.href).title, "Searched for: not-a-constant",
    "the ask link must prefill with the visitor's own search term");

  // A term carrying markup must reach the link percent-encoded and the page as text, never markup.
  qEl.value = '<img src=x onerror=alert(1)>';
  qEl.oninput();
  assert.doesNotMatch(askEl.href, /<img/, "a hostile term must never reach the href as raw markup");
  assert.match(askEl.href, /%3Cimg/, "positive control: the term must arrive percent-encoded");
  assert.equal(emptyqEl.textContent, '“<img src=x onerror=alert(1)>”',
    "the term is set as TEXT — assigning it as markup would make the filter box an injection point");
  // HONEST LIMIT on the line above. The stub is a plain object, so it does not PARSE markup the way
  // a browser would; swapping textContent for innerHTML fails this assertion because textContent is
  // then never written, not because the stub observed an injection. The detector fires either way,
  // which is what a guard needs to do — but it is evidence that the code still assigns text, not
  // proof that a browser is safe. The real guarantee is that the value never touches an HTML string
  // on any path, which is readable in the four lines above and is why they are kept that short.

  // SILENT half: a search that matches something must hide the empty state again.
  qEl.value = "aug14";
  qEl.oninput();
  assert.equal(emptyEl.hidden, true, "a search that matches must hide the empty state");
  qEl.value = "";
  qEl.oninput();
  assert.equal(emptyEl.hidden, true, "an empty search shows every row, so the empty state stays hidden");

  // --- A-69 (2026-10-13): mark the term where the reader can see it, and say when nothing can be.
  // Executed against the page's own script with a fake DOM that models text nodes, because the rule
  // is about which TEXT is wrapped, never about a string in the source.
  // What a mutation proves, in order: the meaning guards come first and the count line's wording last.
  const created = [];
  const fakeText = (s) => ({ nodeType: 3, textContent: s });
  const fakeEl = (tag, text = "") => {
    const e = { tag, kids: text ? [fakeText(text)] : [], appendChild(n) { this.kids.push(n); return n; } };
    Object.defineProperty(e, "textContent", {
      get() { return this.kids.map((k) => k.textContent).join(""); },
      set(s) { this.kids = s ? [fakeText(String(s))] : []; },
    });
    return e;
  };
  const marksIn = (e) => e.kids.filter((k) => k.tag === "mark").map((k) => k.textContent);
  const markRow = (id, find, texts) => {
    const targets = texts.map((t) => fakeEl("code", t));
    return { id, hidden: false, targets, getAttribute: (k) => (k === "data-find" ? find : ""),
      querySelectorAll: (sel) => (sel === "[data-mark]" ? targets : []) };
  };
  const knot = markRow("c-22a", "tight knot constant 22a 10.02 1.105", ["Tight knot constant", "22a", "| 10.02| [Klotz2026] |", "| 1.105 | [BS1999] |"]);
  const frac = markRow("c-74a", "seshadri 74a \\frac{117}{370} 117/370", ["Seshadri", "74a", "| $\\frac{117}{370}$ |"]);
  const plain = markRow("c-9z", "plain 9z 117/370 <b>x</b>", ["Plain", "9z", "| 117/370 <b>x</b> |"]);
  const mq = el({ value: "" }), mcount = el({ textContent: "" });
  const mnodes = { q: mq, sort: el({ value: "id" }), rows: el({ getElementsByTagName: () => [knot, frac, plain], appendChild() {} }),
    count: mcount, empty: el({ hidden: true }), emptyq: el({ textContent: "" }), emptyask: el({ href: "" }), ...nearStub() };
  new Function("document", script)({
    getElementById: (i) => mnodes[i],
    createElement: (t) => { created.push(t); return fakeEl(t); },
    createTextNode: fakeText,
  });
  const search = (s) => { mq.value = s; mq.oninput(); };

  // (1) FIRES: the pasted value is wrapped in the cell that shows it, and only there.
  search("10.02");
  assert.deepEqual(marksIn(knot.targets[2]), ["10.02"], "the typed value must be marked in the bound cell that shows it");
  assert.equal(knot.targets[2].textContent, "| 10.02| [Klotz2026] |", "marking must not change the text a reader sees");
  assert.deepEqual(marksIn(knot.targets[3]), [], "a cell that does not contain the term must carry no mark");
  assert.equal(frac.hidden, true, "positive control: a row the term does not match is filtered out");
  // (2) Case: the filter ignores case, so the mark must too, and keep the shown text's own case.
  search("TIGHT");
  assert.deepEqual(marksIn(knot.targets[0]), ["Tight"], "a name match must be marked in the shown case");
  assert.deepEqual(marksIn(knot.targets[2]), [], "a new search must clear the previous search's marks");
  // (3) NO FALSE MARK: a match through a typed form the cell does not show marks nothing.
  search("117/370");
  assert.equal(frac.hidden, false, "positive control: the alias-only row must still be found");
  assert.deepEqual(frac.targets.flatMap(marksIn), [], "a row matched only through text it does not show must carry no mark");
  assert.deepEqual(marksIn(plain.targets[2]), ["117/370"], "a row that shows the term is marked beside it");
  // (4) The term is visitor input: markup in it is text inside a mark, never an element.
  search("<b>x</b>");
  assert.deepEqual(marksIn(plain.targets[2]), ["<b>x</b>"], "markup in the term must be marked as text");
  assert.deepEqual([...new Set(created)].filter((t) => t !== "mark" && t !== "wbr"), [], "the script may create mark and wbr elements and nothing else");
  // (5) Clearing the box restores every shipped text with no marks left.
  search("");
  for (const r of [knot, frac, plain]) for (const t of r.targets) {
    assert.deepEqual(marksIn(t), [], "an empty search must leave no mark anywhere");
    assert.ok(t.kids.every((k) => k.nodeType === 3 || k.tag === "wbr"), "an empty search must restore only text and break points");
  }
  // --- A-101 (2026-11-10): long fractions and lists break between numbers, never inside one. The
  // search rebuilds a cell from text, so a <wbr> the page ships would die on the first search unless
  // the script puts it back. Meaning guards first; the exact node pin last.
  const isBreakAfter = (kids, i) => kids[i] && kids[i].nodeType === 3 && /[/,]$/.test(kids[i].textContent) && kids[i + 1] && kids[i + 1].tag === "wbr";
  const breaksIn = (e) => e.kids.filter((k, i) => isBreakAfter(e.kids, i)).length;
  search("");
  assert.equal(breaksIn(plain.targets[2]), 2, "after a search is cleared, the cell must break after both of its slashes (117/370 and </b>)");
  assert.equal(breaksIn(knot.targets[2]), 0, "positive control: a cell with no / or , gets no break point");
  search("117/370");
  const marked = plain.targets[2].kids.find((k) => k.tag === "mark");
  assert.ok(marked && breaksIn(marked) === 1, "a mark that spans a slash must keep the break point inside it");
  assert.equal(plain.targets[2].textContent, "| 117/370 <b>x</b> |", "break points must not change the text a reader copies");
  // Codex r1 (F2): a mark that ENDS or BEGINS on a separator. Ending: the break goes inside the mark,
  // after its slash. Beginning: the mark's own slash still carries the break, and the piece before it
  // gets none.
  search("117/");
  const endMark = plain.targets[2].kids.find((k) => k.tag === "mark");
  assert.ok(endMark && endMark.kids.length === 2 && endMark.kids[1].tag === "wbr", "a mark ending on / must end with its break point");
  search("/370");
  const startMark = plain.targets[2].kids.find((k) => k.tag === "mark");
  assert.ok(startMark && startMark.kids[0].textContent === "/" && startMark.kids[1] && startMark.kids[1].tag === "wbr",
    "a mark beginning with / must carry the break point right after that slash");
  assert.equal(breaksIn(plain.targets[2]) + breaksIn(startMark), 2, "and the cell still has exactly its two break points");
  search("");
  assert.deepEqual(plain.targets[2].kids.map((k) => k.tag || k.textContent), ["| 117/", "wbr", "370 <b>x</", "wbr", "b> |"],
    "exact restored nodes for a cell with two separators");
  // A thousands group is part of one number, and a mark must not hide a comma's neighbours: marking
  // "196" leaves "4," as its own piece, and the break decision still sees the digits beside the comma.
  const grp = markRow("c-65z", "group 65z 4,196,879 (0,1)", ["Group", "65z", "| 4,196,879 (0,1) |"]);
  const gq = el({ value: "" });
  const gnodes = { q: gq, sort: el({ value: "id" }), rows: el({ getElementsByTagName: () => [grp], appendChild() {} }),
    count: el({ textContent: "" }), empty: el({ hidden: true }), emptyq: el({ textContent: "" }), emptyask: el({ href: "" }), ...nearStub() };
  new Function("document", script)({ getElementById: (i) => gnodes[i], createElement: (t) => fakeEl(t), createTextNode: fakeText });
  const wbrAfter = (e) => e.kids.map((k, i) => (k.tag === "wbr" ? e.kids[i - 1].textContent.slice(-2) : null)).filter(Boolean);
  gq.value = "196"; gq.oninput();
  assert.equal(grp.hidden, false, "positive control: the row matches before its break points are asserted");
  assert.deepEqual(wbrAfter(grp.targets[2]), ["0,"], "a thousands group must not break even when a mark splits the number; the tuple comma still breaks");
  gq.value = ""; gq.oninput();
  assert.deepEqual(wbrAfter(grp.targets[2]), ["0,"], "and the same after the search is cleared");
  // (6) The count line, last: it must say when a match has nothing to highlight.
  search("10.02");
  assert.equal(mcount.textContent, "1 constant matching “10.02” — highlighted where it appears");
  search("117/370");
  assert.equal(mcount.textContent, "2 constants matching “117/370” — highlighted where it appears; 1 of them has nothing highlighted");
  search("seshadri 74a");
  assert.equal(mcount.textContent, "1 constant matching “seshadri 74a” — nothing highlighted");
  // (7) Codex r1 coverage: every occurrence is marked, in order, without overlap.
  search("0");
  assert.deepEqual(marksIn(knot.targets[2]), ["0", "0", "0"], "every occurrence in a cell must be marked");
  assert.equal(knot.targets[2].textContent, "| 10.02| [Klotz2026] |", "repeated marks must not change the text");
  // (8) A text whose lowercase form changes length is left unmarked rather than mis-marked.
  const dotted = markRow("c-8z", "İstanbul 8z", ["İstanbul", "8z"]);
  const dq = el({ value: "" }), dcount = el({ textContent: "" });
  const dnodes = { q: dq, sort: el({ value: "id" }), rows: el({ getElementsByTagName: () => [dotted], appendChild() {} }),
    count: dcount, empty: el({ hidden: true }), emptyq: el({ textContent: "" }), emptyask: el({ href: "" }), ...nearStub() };
  new Function("document", script)({ getElementById: (i) => dnodes[i], createElement: (t) => fakeEl(t), createTextNode: fakeText });
  dq.value = "stan"; dq.oninput();
  assert.equal(dotted.hidden, false, "positive control: the row must match before its absent mark is asserted");
  assert.deepEqual(marksIn(dotted.targets[0]), [], "a text whose lowercase form changes length must carry no mark");
  assert.equal(dotted.targets[0].textContent, "İstanbul", "and its text must be untouched");
  // Codex r2: the line must not then say the visible name lacks the term; it says only that nothing
  // was highlighted.
  assert.equal(dcount.textContent, "1 constant matching “stan” — nothing highlighted");

  // --- A-80 (2026-10-13 evening): a ROUNDED number must find its constant, and say how it did.
  // The live page answered "1.5029" (1a lists 1.502862) with "we are not watching it". Executed
  // against the page's own script. Meaning guards first, the wording pins last.
  const rA = markRow("c-1a", "autocorrelation 1a 1.502862 1.292", ["Autocorrelation", "1a", "| $1.502862$ | [T2026] |"]);
  const rB = markRow("c-1b", "other 1b 0.380868", ["Other", "1b", "| 0.380868 |"]);
  const rC = markRow("c-2b", "third 2b 0.380911", ["Third", "2b", "| 0.380911 |"]);
  const rq = el({ value: "" }), rcount = el({ textContent: "" }), rempty = el({ hidden: true }), rask = el({ href: "" });
  const rnodes = { q: rq, sort: el({ value: "id" }), rows: el({ getElementsByTagName: () => [rA, rB, rC], appendChild() {} }),
    count: rcount, empty: rempty, emptyq: el({ textContent: "" }), emptyask: rask, ...nearStub() };
  new Function("document", script)({ getElementById: (i) => rnodes[i], createElement: (t) => fakeEl(t), createTextNode: fakeText });
  const rsearch = (s) => { rq.value = s; rq.oninput(); };
  // (1) FIRES: the rounded value lands on its constant, never on the not-watching empty state.
  rsearch("1.5029");
  assert.equal(rA.hidden, false, "a rounded number must find the constant whose row it rounds");
  assert.equal(rempty.hidden, true, "a rounded number that finds its constant must not say we are not watching it");
  assert.equal(rB.hidden && rC.hidden, true, "positive control: rows the shortened form does not match stay hidden");
  assert.deepEqual(marksIn(rA.targets[2]), ["1.502"], "the shortened form must be marked where the row shows it");
  assert.equal(rnodes.near.hidden, false, "the reader must be told the match was on a shortened form");
  assert.match(rnodes.nearmsg.textContent, /not necessarily the one you meant/, "a shortened match must never read as 'this is yours'");
  assert.equal(opensDraft(rnodes.nearask.href), true, "the near-match link must open a new issue draft");
  assert.equal(arrivalKind(filed(rnodes.nearask.href)), "empty-state",
    "the notice must keep a way to ask, titled so report-rate counts it as an empty-state arrival");
  assert.equal(arrivalKind({ title: "retitled by the reader", body: filed(rnodes.nearask.href).body }), "empty-state",
    "a reader who retitles the near-match issue must still be counted, by the body's first line");
  assert.doesNotMatch(filed(rnodes.nearask.href).title, /not tracked|untracked|not watch/i,
    "a near match cannot show the constant is untracked either");
  assert.equal(filed(rnodes.nearask.href).title, "Searched for: 1.5029 (near matches shown)",
    "the near-match ask names the search and says near matches were shown, so a report can tell the two moments apart");
  // (2) Several constants share the shortened form: the line counts them and still disclaims.
  rsearch("0.38077");
  assert.equal(!rB.hidden && !rC.hidden, true, "both constants matching the shortened form must be shown");
  assert.match(rnodes.nearmsg.textContent, /these are the 2 constants/, "a multi-match must say how many it shows");
  assert.match(rnodes.nearmsg.textContent, /They are not necessarily/, "and disclaim all of them");
  assert.match(rnodes.nearask.href, /title=Searched%20for%3A%200\.38077%20/,
    "a second shortened match must carry ITS term in the ask link, not the first search's (Codex r1)");
  // (2b) A shortened form landing only on an UNRELATED constant (1.50999 shortens to 1.50, which
  // 1a's 1.502862 contains) still disclaims the match and still offers the ask link (manager review).
  rsearch("1.50999");
  assert.equal(rA.hidden, false, "positive control: the shortened form 1.50 matches 1a");
  assert.equal(rnodes.near.hidden, false, "a match on an unrelated constant must still show the notice");
  assert.match(rnodes.nearmsg.textContent, /not necessarily the one you meant/, "and must not read as the reader's constant");
  assert.match(rnodes.nearask.href, /title=Searched%20for%3A%201\.50999%20/, "and must keep the way to ask");
  // (3) SILENT: an exact match never shows the notice.
  rsearch("1.50");
  assert.equal(rnodes.near.hidden, true, "an exact substring match must not show the shortened-match notice");
  // (4) The floor: shortening stops at two decimals, so "0.3999" never falls through to "0.3".
  rsearch("0.3999");
  assert.equal(rB.hidden && rC.hidden && rA.hidden, true, "shortening must stop at two decimals");
  assert.equal(rempty.hidden, false, "below the floor the honest answer is the empty state");
  assert.equal(rnodes.near.hidden, true, "and no shortened-match notice");
  // (5) A number no shortened form matches still gets the empty state and its ask link.
  rsearch("9.87612");
  assert.equal(rempty.hidden, false, "a number found at no length must reveal the empty state");
  assert.equal(filed(rask.href).title, "Searched for: 9.87612", "with the reader's own term in the ask, and no near-match suffix");
  // (6) Wording, last.
  rsearch("1.5029");
  assert.equal(rcount.textContent, "1 constant matching “1.502” — highlighted where it appears");
  assert.equal(rnodes.nearmsg.textContent, "Nothing matches “1.5029” exactly, so this shows the constant matching its first digits, “1.502”. It is not necessarily the one you meant. A number you cite is often rounded, so its last digit can differ from the row: check the row before citing it.");

  // --- A-100 (2026-11-08): a number that sits only in an earlier row of the mirrored table must say
  // so on its card. The walk's case: 0.380868 is in 1b.md two rows above the shown 0.3808585504.
  // Executed against the page's own script. Meaning guards first, wording last.
  const olderRow = (id, find, texts, table, shown) => {
    const q = fakeEl("span");
    const p = { hidden: true, q, querySelectorAll: (sel) => (sel === "[data-older-q]" ? [q] : []) };
    const targets = texts.map((t) => fakeEl("code", t));
    const attrs = { "data-find": find, "data-table": table.join("\n"), "data-shown": shown.join("\n") };
    return { id, hidden: false, targets, p, getAttribute: (k) => attrs[k] || "",
      querySelectorAll: (sel) => (sel === "[data-mark]" ? targets : sel === "[data-older]" ? [p] : []) };
  };
  const o1b = olderRow("c-1b", "erdos minimum overlap 1b | $0.3808585504$ | [x] | $0.380868$ $0.380927$ $0.3808585504$",
    ["Erdos minimum overlap", "1b", "| $0.3808585504$ | [x] |"],
    ["$0.380868$", "$0.380927$", "$0.3808585504$"], ["| $0.3808585504$ | [x] |"]);
  const o2b = olderRow("c-2b", "other 2b | $0.380868$ | [y] | $0.380868$",
    ["Other", "2b", "| $0.380868$ | [y] |"], ["$0.380868$"], ["| $0.380868$ | [y] |"]);
  const onone = markRow("c-3b", "plain 3b 0.380868", ["Plain", "3b", "| 0.4 |"]);
  const oq = el({ value: "" }), ocount = el({ textContent: "" });
  const onodes = { q: oq, sort: el({ value: "id" }), rows: el({ getElementsByTagName: () => [o1b, o2b, onone], appendChild() {} }),
    count: ocount, empty: el({ hidden: true }), emptyq: el({ textContent: "" }), emptyask: el({ href: "" }), ...nearStub() };
  const ocreated = [];
  new Function("document", script)({ getElementById: (i) => onodes[i], createElement: (t) => { ocreated.push(t); return fakeEl(t); }, createTextNode: fakeText });
  const osearch = (s) => { oq.value = s; oq.oninput(); };
  // (1) FIRES on the card whose table holds the number and whose shown rows do not.
  osearch("0.380868");
  assert.equal(o1b.hidden, false, "positive control: the older number must still find 1b");
  assert.equal(o1b.p.hidden, false, "a number found only in an earlier table row must say so on its card");
  assert.equal(o1b.p.q.textContent, "0.380868", "the sentence must quote the reader's own text");
  // (2) PER CARD: a card that shows the number in its last-listed row is marked and stays silent.
  assert.equal(o2b.hidden, false, "positive control: the card that shows the number is found too");
  assert.deepEqual(marksIn(o2b.targets[2]), ["0.380868"], "and marked where it shows it");
  assert.equal(o2b.p.hidden, true, "a card whose shown row holds the number must not say it is only in the table");
  // (3) A no-highlight match that is NOT in the row's table keeps silent (no sentence exists there).
  assert.equal(onone.hidden, false, "positive control: a row matching on text it does not show is found");
  // (4) SILENT on a value in the shown row, even though the table holds it too.
  osearch("0.3808585504");
  assert.equal(o1b.p.hidden, true, "a value in the last-listed row shown must not get the sentence");
  assert.deepEqual(marksIn(o1b.targets[2]), ["0.3808585504"], "positive control: it is marked instead");
  // (5) SILENT on a no-highlight match through other text: name and id typed together.
  osearch("overlap 1b");
  assert.equal(o1b.hidden, false, "positive control: name and id together still find 1b");
  assert.equal(o1b.p.hidden, true, "a match through name and id must not claim a table row");
  // (6) SILENT on A-80's shortened form: the matched term is not the reader's number.
  osearch("0.3808689");
  assert.equal(onodes.near.hidden, false, "positive control: this search took the shortened path");
  assert.equal(o1b.hidden, false, "positive control: the shortened form found 1b");
  assert.equal(o1b.p.hidden, true, "a shortened match must not quote the reader's number as found in the table");
  // (6b) SILENT when the shown row holds the number but no mark was drawn there (a highlight can
  // fail, e.g. on a text whose lowercase form changes length): the shown rows are checked directly.
  const o3c = olderRow("c-3c", "third 3c 0.555", ["Third", "3c", "| İ0.9 |"], ["$0.555$"], ["| $0.555$ | [z] |"]);
  const o3nodes = { ...onodes, q: el({ value: "" }), count: el({ textContent: "" }), ...nearStub(),
    rows: el({ getElementsByTagName: () => [o3c], appendChild() {} }) };
  new Function("document", script)({ getElementById: (i) => o3nodes[i], createElement: (t) => fakeEl(t), createTextNode: fakeText });
  o3nodes.q.value = "0.555"; o3nodes.q.oninput();
  assert.equal(o3c.hidden, false, "positive control: the row is found with nothing highlighted");
  assert.equal(o3c.p.hidden, true, "a number in a shown row must not be called absent from it, highlight or not");
  // (7) Clearing resets, and the quote is set as text only: the script creates no element for it.
  osearch("0.380868");
  osearch("");
  assert.equal(o1b.p.hidden, true, "clearing the box must hide the sentence");
  assert.equal(o1b.p.q.textContent, "", "and empty its quote");
  assert.deepEqual([...new Set(ocreated)].filter((t) => t !== "mark"), [], "the sentence must create no element");
  // (8) The rendered row carries the sentence and both attributes; a row with no table carries none.
  const olderBase = { id: "1b", title: "Erdos minimum overlap", url: "https://example.invalid/1b.md",
    upper: "| $0.3808585504$ | [x] |", lower: null, upperPrev: null, lowerPrev: null,
    upperChanged: "2026-08-02", lowerChanged: null, upperKind: "value", lowerKind: null, changed: "2026-08-02" };
  const olderPage = renderHtml([{ ...olderBase, tableValues: ["$0.380868$", "$0.3808585504$"] }], manifest, "2026-11-08");
  const olderTr = (olderPage.match(/<tr id="c-1b"[\s\S]*?<\/tr>/) || [""])[0];
  assert.ok(olderTr.length > 0, "positive control: the 1b row must render");
  assert.match(olderTr, / data-table="\$0\.380868\$&#10;\$0\.3808585504\$"/, "the row must carry its table values, &#10;-separated");
  assert.match(olderTr, / data-shown="\| \$0\.3808585504\$ \| \[x\] \|"/, "and its shown rows");
  assert.ok(!/\n/.test(olderTr.match(/<tr [^>]*>/)[0]), "the row's opening tag must stay on one line");
  assert.match(olderTr, /<p class="older" data-older hidden>/, "and a sentence hidden until a search fires it");
  const plainPage = renderHtml([{ ...olderBase, tableValues: [] }], manifest, "2026-11-08");
  const plainTr = (plainPage.match(/<tr id="c-1b"[\s\S]*?<\/tr>/) || [""])[0];
  assert.ok(plainTr.length > 0, "positive control: the table-less row must render");
  assert.doesNotMatch(plainTr, /data-older|data-table=|data-shown=/, "a row with no table values must carry no sentence and no attribute");
  // Wording, last: listing position only.
  assert.ok(olderTr.includes("” appears in a table row of this constant's mirrored file, but not in the last-listed rows shown here. <a href=\"https://github.com/u00dxk2/bounds-ledger/blob/main/ledger/teorth-optimizationproblems/constants/1b.md\">Read the file</a> before citing it."),
    "the sentence's wording, and its link to our mirrored copy");

  // --- A-45 (2026-12-03): a value this ledger pinned two or more changes ago must still find its row,
  // and the card must say why it matched. The measured case: 81a's 2.288513, pinned 2026-07-24, then
  // 2.288490, then 2.28105*. Meaning guards first (it is searchable, the sentence fires, it stays
  // silent where another answer exists), wording and exact values last.
  const v81 = [
    { sha: "a", date: "2026-07-24", claims: [{ id: "pin:81a:U", expect: "| 2.288513 | [old] |" }, { id: "C-1", expect: "| 9.87654 | [hand] |" }] },
    { sha: "b", date: "2026-08-23", claims: [{ id: "pin:81a:U", expect: "| 2.288490 | [mid] |" }] },
    { sha: "c", date: "2026-08-23", claims: [{ id: "pin:81a:U", expect: "| 2.288490 | [mid, text edit] |" }] },
    { sha: "c2", date: "2026-09-01", claims: [{ id: "pin:81a:U", expect: "Status: pending 9.87654" }] },
    { sha: "d", date: "2026-12-01", claims: [{ id: "pin:81a:U", expect: "| 2.28105* | [new] |" }] },
  ];
  const past81 = pastPinnedCells(v81);
  const pv81 = pinnedValuesFor("81a", "| 2.28105* | [new] |", null, past81);
  assert.ok(pv81.includes("2.288513"), "a value pinned TWO changes back must be kept for the search");
  assert.ok(!pv81.includes("2.28105*"), "the cell shown now must not be listed as a past one");
  assert.ok(![...past81.keys()].includes("C-1"), "a hand claim's history is not read here");
  assert.ok(!pv81.some((v) => v.includes("9.87654")), "a pin expect that does not begin with a pipe must not enter the search whole (Codex r1)");
  // The REAL row-building path carries it (Codex r1: a test that sets pinnedValues by hand cannot see
  // buildRows drop the history).
  const built81 = buildRows([{ id: "pin:81a:U", statement: "Last-listed upper-bound table row for Brun's constant (81a.md)",
    url: "https://example.invalid/81a.md", expect: "| 2.28105* | [new] |" }], { withDates: false, history: past81, reports: [], audits: { audits: [] } });
  assert.ok(built81.length === 1 && built81[0].pinnedValues.includes("2.288513"), "buildRows must hand the past pinned cells to the row");
  const row81 = { id: "81a", title: "Brun's constant", url: "https://example.invalid/81a.md",
    upper: "| 2.28105* | [new] |", lower: null, upperPrev: "| 2.288490 | [mid] |", lowerPrev: null,
    upperChanged: "2026-12-01", lowerChanged: null, upperKind: "value", lowerKind: null, changed: "2026-12-01",
    tableValues: [], pinnedValues: pv81 };
  assert.ok(findKey(row81).includes("2.288513"), "the row's search text must carry the value two changes back");
  assert.ok(!findKey({ ...row81, pinnedValues: [] }).includes("2.288513"), "positive control: without the past values it is absent, as measured on 2026-12-03");
  const page81 = renderHtml([row81], manifest, "2026-12-03");
  const tr81 = (page81.match(/<tr id="c-81a"[\s\S]*?<\/tr>/) || [""])[0];
  assert.ok(tr81.length > 0, "positive control: the 81a row must render");
  assert.match((tr81.match(/data-find="([^"]*)"/) || [, ""])[1], /2\.288513/, "the BUILT row's data-find must carry it");
  assert.match(tr81, /<p class="older" data-pinned-line hidden>/, "and a pinned-value sentence hidden until a search fires it");
  assert.doesNotMatch(tr81, /data-older |data-table=/, "a row with no table values carries no table sentence");
  assert.ok(!/\n/.test(tr81.match(/<tr [^>]*>/)[0]), "the row's opening tag must stay on one line");
  // The fake DOM below uses these names, so prove the rendered card and the shipped script use them too
  // (Codex r1: renaming the span in pinnedLine() alone left this block green while the real card went silent).
  assert.ok(tr81.includes("<span data-pinned-q></span>"), "the rendered sentence must carry the quote span the script fills");
  for (const s of ["'[data-pinned-line]'", "'[data-pinned-q]'", "lines('data-pinned')"]) assert.ok(script.includes(s), `the shipped script must read ${s}`);
  const PINNED_TAIL = ((tr81.match(/<span data-pinned-q><\/span>([\s\S]*?)<\/p>/) || [, ""])[1]).replace(/<[^>]+>/g, "");
  assert.ok(PINNED_TAIL.length > 0, "positive control: the rendered sentence's text after the quote must be readable");
  const pinnedPara = ((tr81.match(/<p class="older" data-pinned-line hidden>[\s\S]*?<\/p>/) || [""])[0]).replace(/<[^>]+>/g, "");
  assert.ok(pinnedPara.length > 0, "positive control: the whole rendered paragraph must be readable");
  assert.doesNotMatch(pinnedPara, /\b(improved|superseded|older|newer|record)\b/i, "the pinned sentence says listing position only, anywhere in its paragraph (Codex r2)");
  // Executed against the page's own script.
  const pinRow = (id, find, texts, pinnedVals, shown, table = null) => {
    const q2 = fakeEl("span");
    const p2 = { hidden: true, q: q2, querySelectorAll: (sel) => (sel === "[data-pinned-q]" ? [q2] : []) };
    Object.defineProperty(p2, "textContent", { get() { return "“" + q2.textContent + PINNED_TAIL; } });
    let p = null;
    if (table) { const q = fakeEl("span"); p = { hidden: true, q, querySelectorAll: (sel) => (sel === "[data-older-q]" ? [q] : []) }; }
    const targets = texts.map((t) => fakeEl("code", t));
    const attrs = { "data-find": find, "data-pinned": pinnedVals.join("\n"), "data-shown": shown.join("\n"), ...(table ? { "data-table": table.join("\n") } : {}) };
    return { id, hidden: false, targets, p, p2, getAttribute: (k) => attrs[k] || "",
      querySelectorAll: (sel) => (sel === "[data-mark]" ? targets : sel === "[data-pinned-line]" ? [p2] : sel === "[data-older]" && p ? [p] : []) };
  };
  const pr81 = pinRow("c-81a", "brun's constant 81a | 2.28105* | [new] | 2.288490 2.288513 2.288490",
    ["Brun's constant", "81a", "| 2.28105* | [new] |"], ["2.288513", "2.288490"], ["| 2.28105* | [new] |"]);
  const pr1b = pinRow("c-1b", "erdos 1b | $0.3808585504$ | [x] | $0.380868$ $0.380868$",
    ["Erdos", "1b", "| $0.3808585504$ | [x] |"], ["$0.380868$"], ["| $0.3808585504$ | [x] |"], ["$0.380868$", "$0.3808585504$"]);
  const pq = el({ value: "" });
  const pans = fakeEl("div"); pans.hidden = true;
  const pnodes = { q: pq, sort: el({ value: "id" }), rows: el({ getElementsByTagName: () => [pr81, pr1b], appendChild() {} }),
    count: el({ textContent: "" }), empty: el({ hidden: true }), emptyq: el({ textContent: "" }), emptyask: el({ href: "" }), answer: pans, ...nearStub() };
  new Function("document", script)({ getElementById: (i) => pnodes[i], createElement: (t) => fakeEl(t), createTextNode: fakeText });
  const psearch = (s) => { pq.value = s; pq.oninput(); };
  // (1) FIRES: the value two changes back finds its row and the card says why.
  psearch("2.288513");
  assert.equal(pr81.hidden, false, "positive control: the value two changes back must find 81a");
  assert.equal(pr81.p2.hidden, false, "a match through a value this ledger pinned earlier must say so on its card");
  assert.equal(pr81.p2.q.textContent, "2.288513", "the sentence must quote the reader's own text");
  assert.equal(pr1b.hidden, true, "and another row must not match it");
  // The phone answer line carries the showing sentence (Codex r1: the e2 branch had no test).
  assert.equal(pans.hidden, false, "the answer line must show for a pinned-value match");
  assert.ok(pans.kids.length === 1 && pans.kids[0].textContent.includes("“2.288513" + PINNED_TAIL), "and carry the pinned sentence with the reader's text");
  // (2) SILENT on the value shown now: it is highlighted instead.
  psearch("2.28105");
  assert.equal(pr81.hidden, false, "positive control: the shown value finds 81a");
  assert.equal(pr81.p2.hidden, true, "a value in the shown row must not get the pinned sentence");
  // (3) The table sentence wins when the value is still in the mirrored file.
  psearch("0.380868");
  assert.equal(pr1b.p.hidden, false, "positive control: the table sentence fires for a value still in the file");
  assert.equal(pr1b.p2.hidden, true, "and the pinned sentence stays silent beside it");
  // (4) SILENT on a shortened (A-80) match: the matched term is not the reader's number.
  psearch("2.2885139");
  assert.equal(pnodes.near.hidden, false, "positive control: this search took the shortened path");
  assert.equal(pr81.p2.hidden, true, "a shortened match must not quote the reader's number as pinned");
  // (5) Clearing resets.
  psearch("2.288513");
  psearch("");
  assert.equal(pr81.p2.hidden, true, "clearing the box must hide the pinned sentence");
  assert.equal(pr81.p2.q.textContent, "", "and empty its quote");
  // Exact values and wording, last.
  assert.deepEqual(pv81, ["2.288513", "2.288490"], "the past cells, oldest first, without duplicates");
  assert.ok(tr81.includes(" data-pinned=\"2.288513&#10;2.288490\""), "the row's pinned attribute, &#10;-separated");
  // The WHOLE paragraph, from its opening tag: a span moved out of it, or words added before the quote,
  // both change this string (Codex r2).
  assert.ok(tr81.includes("<p class=\"older\" data-pinned-line hidden>“<span data-pinned-q></span>” appears in an earlier pin this ledger kept for this constant, but not in the last-listed rows shown here now. <a href=\"https://github.com/u00dxk2/bounds-ledger/blob/main/ledger/teorth-optimizationproblems/constants/81a.md\">Read the file</a> before citing it.</p>"),
    "the pinned sentence's whole paragraph, its wording, and its link to our mirrored copy");

  // --- A-104 (2026-11-14): the answer line under the search box. Executed against the page's own
  // script. Meaning guards first (what the line may and may not say, when it shows), exact text last.
  const OLDER_TAIL = "” appears in a table row of this constant's mirrored file, but not in the last-listed rows shown here. Read the file before citing it.";
  const ansRow = (id, name, idText, when, find, older = null, cells = []) => {
    const targets = [fakeEl("a", name), fakeEl("a", idText), ...cells.map((c) => fakeEl("code", c))];
    const attrs = { "data-find": find, "data-when": when };
    let p = null;
    if (older) {
      const q = fakeEl("span");
      p = { hidden: true, q, querySelectorAll: (sel) => (sel === "[data-older-q]" ? [q] : []) };
      Object.defineProperty(p, "textContent", { get() { return "“" + this.q.textContent + OLDER_TAIL; } });
      attrs["data-table"] = older.table.join("\n");
      attrs["data-shown"] = older.shown.join("\n");
    }
    return { id, hidden: false, targets, p, getAttribute: (k) => attrs[k] || "",
      querySelectorAll: (sel) => (sel === "[data-mark]" ? targets : sel === "[data-older]" && p ? [p] : []) };
  };
  const W_SOFA = `${UPPER_LABEL}: value changed 2026-10-28 · ${LOWER_LABEL}: tracked since 2026-07-24 — no movement seen yet`;
  const W_SOFA2 = `${UPPER_LABEL}: tracked since 2026-09-03 — no movement seen yet · ${LOWER_LABEL}: not pinned`;
  const W_1B = `${UPPER_LABEL}: tracked since 2026-07-24 — no movement seen yet · ${LOWER_LABEL}: tracked since 2026-07-24 — no movement seen yet`;
  const HOSTILE = '<img src=x onerror="alert(1)">Evil & co';
  const W_HOSTILE_LABEL = `${UPPER_LABEL}: value changed <b onclick="x()">2026</b> & "q" · ${LOWER_LABEL}: not pinned`;
  const aRows = [
    ansRow("c-41a", "Moving sofa", "41a", W_SOFA, "moving sofa 41a | $2.2195$ |"),
    ansRow("c-41b", "Ambidextrous sofa", "41b", W_SOFA2, "ambidextrous sofa 41b"),
    ansRow("c-5k", "Knot trio one", "5k", W_SOFA2, "knot trio one 5k"),
    ansRow("c-6k", "Knot trio two", "6k", W_SOFA2, "knot trio two 6k"),
    ansRow("c-7k", "Knot trio three", "7k", W_SOFA2, "knot trio three 7k"),
    ansRow("c-8k", "Knot four", "8k", W_SOFA2, "knot four 8k"),
    ansRow("c-9q", HOSTILE, "9q", W_HOSTILE_LABEL, "evil & co 9q"),
    ansRow("c-1b", "Erdos minimum overlap", "1b", W_1B, "erdos minimum overlap 1b | $0.3808585504$ | [x] | $0.380868$ $0.3808585504$",
      { table: ["$0.380868$", "$0.3808585504$"], shown: ["| $0.3808585504$ | [x] |"] }, ["| $0.3808585504$ | [x] |"]),
    // Codex r1: a fraction typed in slash form matches through data-find only. The card shows neither
    // a highlight nor the older-row sentence (that guard reads the LaTeX form), so the line must stay silent.
    ansRow("c-74a", "Seshadri", "74a", W_1B, "seshadri 74a | $\\frac{117}{370}$ | 117/370 177/560",
      { table: ["$\\frac{177}{560}$", "$\\frac{117}{370}$"], shown: ["| $\\frac{117}{370}$ |"] }, ["| $\\frac{117}{370}$ |"]),
    // The shortened form 1.502 is highlighted in the NAME here. Since r3 the letter rule hides this too:
    // A-80 fires only on a typed number with no letter, so the w===v guard is kept but is subsumed.
    ansRow("c-1a", "Rounded 1.502862", "1a", W_SOFA2, "rounded 1.502862 1a | 1.502862 |", null, ["| 1.502862 |"]),
    // Codex r3: a number inside a constant's NAME (30a, "... pattern 1324"), shown rows holding neither.
    ansRow("c-30a", "Stanley-Wilf limit for the pattern 1324", "30a", W_SOFA2, "stanley-wilf limit for the pattern 1324 30a | 13.5 | | 10.27 |",
      null, ["| 13.5 |", "| 10.27 |"]),
    ansRow("c-10c", "Six standard deviations suffice", "10c", W_SOFA, "six standard deviations suffice 10c | 4.1 |", null, ["| 4.1 |"]),
    // A name carrying Arabic-Indic digits, so the any-script digit rule has a row to refuse.
    ansRow("c-31a", "Pattern ١٣ case", "31a", W_SOFA2, "pattern ١٣ case 31a", null, ["| 1 |"]),
    // Codex r2: the typed number sits only in a comment about an earlier bound, inside a shown cell.
    ansRow("c-38a", "Comment case", "38a", W_SOFA, "comment case 38a | 2.6273856 | [x] | improves the earlier 2.625622 bound |",
      null, ["| 2.6273856 | [x] | improves the earlier 2.625622 bound |"]),
  ];
  const ansEl = fakeEl("div"); ansEl.hidden = true;
  const aq = el({ value: "" });
  const anodes = { q: aq, sort: el({ value: "id" }), rows: el({ getElementsByTagName: () => aRows, appendChild() {} }),
    count: el({ textContent: "" }), empty: el({ hidden: true }), emptyq: el({ textContent: "" }), emptyask: el({ href: "" }), answer: ansEl, ...nearStub() };
  const acreated = [];
  new Function("document", script)({ getElementById: (i) => anodes[i], createElement: (t) => { acreated.push(t); return fakeEl(t); }, createTextNode: fakeText });
  const asearch = (s) => { aq.value = s; aq.oninput(); };
  const lines = () => ansEl.kids.map((p) => p.textContent);
  // (1) FIRES for one to three matches, one line per shown row, in row order.
  asearch("sofa");
  assert.equal(ansEl.hidden, false, "two matches must show the answer line");
  assert.equal(ansEl.kids.length, 2, "one line per matching constant");
  // (2) THE LISTING-POSITION WORDING: every line carries both sides' "(last listed)" labels, so it can
  // never read as "this is the current value" (manager review, round 3).
  for (const l of lines()) assert.equal((l.match(/\(last listed\):/g) || []).length, 2, "each line must label both sides as last listed");
  // (3) ITS ONLY OWN WORDS SAY HOW IT MATCHED: name, id in brackets, "matched in its name", a dash,
  // then the row's own labels (orchestrator answer to the r5 consult: state the match, never imply it).
  assert.equal(lines()[0], "Moving sofa (41a), matched in its name — " + W_SOFA, "the line must be the name, the id, how it matched, and the row's own labels, nothing else");
  // (4) The banned promise words (the freshness line's check above) on the line's OWN words: only the
  // framing is checked, because the copied card labels legitimately include "bound unchanged".
  for (const l of lines()) {
    const own = l.replace(W_SOFA, "").replace(W_SOFA2, "");
    assert.doesNotMatch(own, /\b(held|holds|steady|current|up to date|unchanged|guaranteed|certified)\b/i, "the answer line's own words must not promise the numbers held");
  }
  // (5) Each name links to its own card.
  assert.equal(ansEl.kids[0].kids[0].tag, "a", "the line must open with a link");
  assert.equal(ansEl.kids[0].kids[0].href, "#c-41a", "the link must go to the matching card");
  // (6) THREE is the most it shows; SILENT for more than three matches, for none, and for an empty box.
  asearch("trio");
  assert.equal(ansEl.hidden, false, "exactly three matches must still show the line");
  assert.equal(ansEl.kids.length, 3, "one line for each of the three");
  asearch("knot");
  assert.equal(aRows.filter((r) => !r.hidden).length, 4, "positive control: four constants match");
  assert.equal(ansEl.hidden, true, "more than three matches must hide the line");
  assert.equal(ansEl.kids.length, 0, "and leave it empty");
  asearch("zzzz");
  assert.equal(ansEl.hidden, true, "no match must hide the line");
  asearch("sofa"); asearch("");
  assert.equal(ansEl.hidden, true, "an empty box must hide the line");
  assert.equal(ansEl.kids.length, 0, "and clear it");
  // (7) A HOSTILE NAME is text: the link's text is the name exactly and no element beyond the
  // script's own is ever created.
  asearch("evil");
  assert.equal(ansEl.kids[0].kids[0].textContent, HOSTILE + " (9q)", "a name carrying markup must stay text");
  assert.equal(ansEl.kids[0].kids[1].nodeType, 3, "a label carrying markup must arrive as one text node");
  assert.equal(ansEl.kids[0].kids[1].textContent, ", matched in its name — " + W_HOSTILE_LABEL, "and read exactly as written");
  assert.deepEqual([...new Set(acreated)].filter((t) => !["mark", "wbr", "p", "a"].includes(t)), [], "the line may create p and a elements and nothing else");
  // (8) AN OLDER NUMBER never reads as the shown row: the card's older-row sentence rides on the line.
  asearch("0.380868");
  assert.equal(ansEl.hidden, false, "positive control: the older number finds 1b and shows the line");
  assert.equal(lines()[0], "Erdos minimum overlap (1b) — " + W_1B + " “0.380868" + OLDER_TAIL, "an older-row match must carry the card's older-row sentence");
  assert.ok(!lines()[0].includes("matched in its name"), "an older-row entry must not claim a name match");
  // (8g) Codex r5: a number WORD in a name ("six" on 10c) gets an entry, and the entry says the match
  // was in the name, so its dates read as the constant's, not as the typed word's.
  asearch("six");
  assert.equal(lines()[0], "Six standard deviations suffice (10c), matched in its name — " + W_SOFA, "a name match must say it matched in the name");
  // (8d) Codex r3, placed first so a mutation dropping the letter rule trips THIS guard: a typed number
  // highlighted in a constant's NAME must get no line; the same constant looked up by a word does.
  asearch("1324");
  assert.ok(marksIn(aRows.find((r) => r.id === "c-30a").targets[0]).length > 0, "positive control: the number is highlighted in the name");
  assert.equal(ansEl.hidden, true, "a typed number highlighted in a name must not admit the row's dates");
  asearch("wilf");
  assert.equal(ansEl.kids.length, 1, "positive control: the same constant looked up by a word gets its line");
  // (8f) Codex r4: letters added to the number ("pattern 1324") must not reopen the route; nor does an
  // id lookup carrying a digit ("30a"). Any digit, of any script, keeps the line to the older-row path.
  asearch("pattern 1324");
  assert.ok(marksIn(aRows.find((r) => r.id === "c-30a").targets[0]).length > 0, "positive control: the mixed query is highlighted in the name");
  assert.equal(ansEl.hidden, true, "a query carrying a digit must not admit a row through its name, letters or not");
  asearch("30a");
  assert.equal(aRows.find((r) => r.id === "c-30a").hidden, false, "positive control: the id finds 30a");
  assert.equal(ansEl.hidden, true, "an id lookup carries a digit and gets no line; the card answers it");
  asearch("pattern ١٣");
  assert.equal(aRows.find((r) => r.id === "c-31a").hidden, false, "positive control: the other-script digits find their row");
  assert.ok(marksIn(aRows.find((r) => r.id === "c-31a").targets[0]).length > 0, "positive control: and are highlighted in its name");
  assert.equal(ansEl.hidden, true, "a digit from another script counts as a digit");
  // (8e) A WORD highlighted only inside a cell (a reference or a comment) admits nothing either: only a
  // name or id highlight counts as a lookup. Placed here so a mutation counting every highlight trips it.
  asearch("improves");
  assert.ok(marksIn(aRows.find((r) => r.id === "c-38a").targets[2]).length > 0, "positive control: the word is highlighted in a cell");
  assert.equal(ansEl.hidden, true, "a word highlighted only in a cell must not admit the row's dates");
  // (8c) Codex r2, placed first so a mutation admitting any highlight trips THIS guard: a number
  // highlighted only in a comment about an earlier bound must get no line.
  asearch("2.625622");
  assert.ok(marksIn(aRows.find((r) => r.id === "c-38a").targets[2]).length > 0, "positive control: the comment carries the highlight");
  assert.equal(ansEl.hidden, true, "a highlight inside a cell's comment must not admit the row's dates");
  asearch("0.3808585504");
  assert.equal(aRows.find((r) => r.id === "c-1b").hidden, false, "positive control: the shown-row number finds 1b");
  assert.ok(marksIn(aRows.find((r) => r.id === "c-1b").targets[2]).length > 0, "positive control: it is highlighted in the shown cell");
  assert.equal(ansEl.hidden, true, "a number highlighted in a bound cell gets no line; the card answers it");
  // (8b) Codex r1: a row found only through text its card does not show gets no line, because the line
  // could not say whether the typed number is a shown row.
  asearch("177/560");
  assert.equal(aRows.find((r) => r.id === "c-74a").hidden, false, "positive control: the slash-form fraction finds 74a");
  assert.equal(ansEl.hidden, true, "a match through text the card does not show must not get a dated line");
  asearch("overlap 1b");
  assert.equal(aRows.find((r) => r.id === "c-1b").hidden, false, "positive control: name and id typed together find 1b");
  assert.equal(ansEl.hidden, true, "nor must a match with nothing highlighted on the card");
  // (9) A shortened (A-80) match keeps its own notice and gets no line, EVEN WHEN the shortened form is
  // highlighted in a shown row (1.5029 typed, 1.502 marked in 1.502862): the row may not be the one meant.
  asearch("1.5029");
  assert.equal(anodes.near.hidden, false, "positive control: this search took the shortened path");
  assert.ok(marksIn(aRows.find((r) => r.id === "c-1a").targets[2]).length > 0, "positive control: the shortened form is highlighted in the shown row");
  assert.equal(ansEl.hidden, true, "a shortened match must not show the answer line");
  // (10) THE ATTRIBUTE EQUALS THE CARD: each side's text after the label is exactly the date line the
  // cell shows, for every kind the page prints.
  const whenOf = (tr, nth) => {
    const spans = [...tr.matchAll(/<span class="when[^"]*">(?:<a [^>]*>)?([^<]*)(?:<\/a>)?<\/span>/g)].map((m) => m[1]);
    return spans[nth];
  };
  for (const [kind, changed] of [["value", "2026-08-02"], ["text", "2026-08-03"], ["expression", "2026-08-04"], ["first", "2026-07-24"], [null, "2026-07-25"]]) {
    const pg = renderHtml([{ ...olderBase, tableValues: [], lower: "| $0.37$ | [y] |", lowerChanged: null, lowerKind: null,
      upperKind: kind, upperChanged: changed }], manifest, "2026-11-14");
    const tr = (pg.match(/<tr id="c-1b"[\s\S]*?<\/tr>/) || [""])[0];
    const attr = (tr.match(/ data-when="([^"]*)"/) || [])[1];
    assert.ok(attr, `the row must carry data-when (kind ${kind})`);
    const decoded = attr.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    assert.equal(decoded, `${UPPER_LABEL}: ${whenOf(tr, 0)} · ${LOWER_LABEL}: ${whenOf(tr, 1)}`, `data-when must repeat the cells' own date lines (kind ${kind})`);
  }
  // (11) The banned promise words over the WHOLE line as the real label code writes it, for every kind
  // (Codex r1: checking only the framing would let a promise added to whenLabel() pass). The one exempt
  // phrase is the card's own "— bound unchanged", which says the bound held across a text edit.
  for (const kind of ["value", "text", "expression", "first", null]) {
    const wl = whenLine({ upper: "x", lower: "y", upperChanged: "2026-08-02", lowerChanged: null, upperKind: kind, lowerKind: null });
    const full = "Name (1a), matched in its name — " + wl + " “0.1" + OLDER_TAIL;
    assert.doesNotMatch(full.replace(/— bound unchanged/g, ""), /\b(held|holds|steady|current|up to date|unchanged|guaranteed|certified)\b/i,
      `the answer line, built from the real labels, must not promise the numbers held (kind ${kind})`);
  }
  const unpinned = renderHtml([{ ...olderBase, tableValues: [] }], manifest, "2026-11-14");
  assert.match(unpinned, / data-when="Upper-bound row \(last listed\): value changed 2026-08-02 · Lower-bound row \(last listed\): not pinned"/,
    "a side with no pinned row must say not pinned, as its cell does");
  const olderText = ((olderTr.match(/<p class="older"[^>]*>([\s\S]*?)<\/p>/) || [, ""])[1]).replace(/<[^>]*>/g, "");
  assert.ok(olderText.includes("Read the file before citing it."), "positive control: the sentence's own text was read");
  assert.doesNotMatch(olderText, /supersed|older|newer|record|previous|current/i,
    "the visible sentence must make no movement or record claim");

  // --- Search by the number you cited, added 2026-09-01. Both KP-78 answers.
  // The page's headline asks "is the number you cited still current?" and until today the filter
  // matched only the constant's name and its id — so the one reader who arrives holding a STALE
  // value, the reader most likely to have found something worth telling us, was the reader the
  // search could not serve.

  // FIRES: the haystack carries the current bound cells AND the previously-pinned one.
  // NOTE the word: PREVIOUSLY PINNED, not superseded. `prevExpect` is the row that used to be
  // last-listed. Upstream appending a row below the one we pin changes it while superseding
  // nothing — 8 of 8 live cases on 2026-09-01 were appends or restructures. That distinction is
  // why this value is searchable and never displayed.
  const moved = {
    id: "71a", title: "Fourier Entropy-Influence",
    upper: "| $C_{71} > 6.521845710923046575$ | [New] |",
    lower: null,
    upperPrev: "| $C_{71} > 6.514326913930565372$ | [Old] |",
    lowerPrev: null,
  };
  const key = findKey(moved);
  assert.ok(key.length > 20, "positive control: the haystack must be built before any absence is asserted");
  assert.ok(key.includes("6.521845710923046575"), "the current pinned value must be searchable");
  assert.ok(key.includes("6.514326913930565372"), "the previously-pinned value must be searchable — the whole point");
  assert.ok(key.includes("6.5143"), "a truncated citation must hit, since matching is on substrings");
  assert.ok(key.includes("fourier entropy-influence") && key.includes("71a"),
    "name and id must keep working — this extends the haystack, it does not replace it");

  // --- Hand-curated aliases, added 2026-09-05. Both KP-78 answers, and a real fixture.
  // The case that motivated it: upstream rewrote 1b's Haugland cell from 0.380927 to 0.380926, so
  // the older value — which the mirrored table no longer contains and which was never a GENERATED
  // pin — left the haystack the same day. A reader holding it got the empty state.
  const aliasClaims = [
    { id: "C-2", url: "https://raw.githubusercontent.com/teorth/optimizationproblems/main/constants/1b.md", searchAliases: ["0.380927"] },
    { id: "C-9", url: "https://www.erdosproblems.com/36" },
    { id: "C-3", url: "https://raw.githubusercontent.com/teorth/optimizationproblems/main/constants/2a.md", searchAliases: ["9.99887766"] },
  ];
  const alias1b = aliasesFor("1b", aliasClaims);
  assert.deepEqual(alias1b, ["0.380927"],
    "the alias must be collected for the constant its claim's URL names");
  assert.deepEqual(aliasesFor("2a", aliasClaims), ["9.99887766"],
    "positive control: a DIFFERENT constant collects its own alias, so the match is on the url and not on returning the first list it finds");
  assert.deepEqual(aliasesFor("47a", aliasClaims), [],
    "a constant with no aliased claim collects nothing — no phantom value");

  // FIRES: the alias reaches the haystack.
  const aliased = findKey({ id: "1b", title: "Erdos minimum overlap", upper: "| $0.380926$ | [H2016] |", lower: null, upperPrev: null, lowerPrev: null, aliases: alias1b });
  assert.ok(aliased.includes("0.380926"), "positive control: the CURRENT value is in the haystack before any claim about the old one");
  assert.ok(aliased.includes("0.380927"), "the aliased value a reader is holding must be searchable — the whole point");

  // --- Typed-notation aliases: radicals and powers, added 2026-09-08. The fraction fix served
  // the reader holding 117/370 and left the reader holding sqrt(2) or 10^-335 on the empty
  // state. Both KP-78 answers, plus the two things that must NOT happen.
  //
  // FIRES: a radical and a power both reach the haystack in the form a reader types.
  const radicalRow = findKey({ id: "24a", title: "Komlos discrepancy", upper: null, lower: "| $1+\\sqrt{2}$ | [B1981] |", upperPrev: null, lowerPrev: null, aliases: [] });
  assert.ok(radicalRow.includes("\\sqrt{2}"), "positive control: the LaTeX radical is in the haystack before any claim about its ascii form");
  assert.ok(radicalRow.includes("sqrt(2)"), "a reader typing sqrt(2) must find the row — the whole point");
  assert.ok(radicalRow.includes("sqrt2"), "and a reader typing sqrt2, since the filter is a substring match and neither spelling contains the other");

  const powerRow = findKey({ id: "57b", title: "Bloch", upper: null, lower: "| $\\dfrac{1}{2}+10^{-335}$ | [X] |", upperPrev: null, lowerPrev: null, aliases: [] });
  assert.ok(powerRow.includes("10^{-335}"), "positive control: the LaTeX power is in the haystack first");
  assert.ok(powerRow.includes("10^-335"), "a reader typing 10^-335 must find the row, sign included");

  // SILENT — and this is the half that keeps the page honest. A radical whose argument is not
  // digits gets NO alias: inventing a form nobody holds is worse than the gap (the fraction
  // rule's own reasoning). And NO ARITHMETIC: 1+sqrt(2) must never enter as 2.414, a number no
  // source asserts and no pin backs.
  const symbolicRow = findKey({ id: "20c", title: "Symbolic", upper: "| $\\psi_n \\le c\\sqrt{\\log n}$ | [X] |", lower: null, upperPrev: null, lowerPrev: null, aliases: [] });
  assert.ok(symbolicRow.includes("\\sqrt{\\log n}"), "positive control: the symbolic radical IS in the haystack, so the silence below is about the alias and not a missing fixture");
  assert.doesNotMatch(symbolicRow, /sqrt\(/, "a non-numeric radical must contribute no ascii alias — it would match nothing anybody holds");
  assert.doesNotMatch(radicalRow, /2\.41|3\.41/, "NO ARITHMETIC: the alias transliterates notation, it never computes a decimal the ledger does not assert");

  // SILENT: a row with no aliases contributes nothing, and never the word undefined.
  const unaliased = findKey({ id: "2a", title: "Crouzeix", upper: "| $2$ | [X] |", lower: null, upperPrev: null, lowerPrev: null, aliases: [] });
  assert.ok(unaliased.includes("crouzeix"), "positive control: the unaliased row still builds a haystack");
  assert.doesNotMatch(unaliased, /undefined|null/, "an absent alias list must contribute nothing, not the word undefined");

  // THE SEAM: an alias is a SEARCH string and must never become a displayed value. If it leaked
  // into the visible row a reader would read 0.380927 as something this ledger asserts, which it
  // is not — nobody pinned it and upstream no longer lists it.
  const aliasPage = renderHtml(
    [{ id: "1b", title: "Erdos minimum overlap", url: "https://example.invalid/1b.md", upper: "| $0.380926$ | [H2016] |", lower: null, upperChanged: null, lowerChanged: null, upperKind: null, lowerKind: null, upperPrev: null, lowerPrev: null, changed: null, reports: [], tableValues: [], aliases: ["0.380927"] }],
    { commit: "deadbee", fetchedAt: "2026-09-05" }, "2026-09-05", 1);
  const visible1b = aliasPage.replace(/<[^>]*>/g, " ");
  assert.ok(aliasPage.includes("0.380927"), "positive control: the alias IS emitted, into the search attribute");
  assert.ok(!visible1b.includes("0.380927"),
    "an alias must never reach the visible page — it is a search string, not a value this ledger publishes");

  // SILENT: a row with no earlier pin contributes no phantom previous value.
  const still = findKey({ id: "2a", title: "Crouzeix", upper: "| $2$ | [X] |", lower: null, upperPrev: null, lowerPrev: null });
  assert.ok(still.includes("crouzeix") && still.includes("2a"), "positive control: the unmoved row still builds a haystack");
  assert.doesNotMatch(still, /undefined|null/, "an absent previous value must contribute nothing, not the word null");

  // THE SEAM, and it is the assertion that actually protects the feature. Everything above tests
  // findKey in isolation; the review of 3145ed9 showed that reverting the row template to the old
  // name-and-id expression left every one of those assertions passing while no visitor could
  // search by any number at all. So parse the attribute back OUT of the rendered page — never
  // re-derive it by calling findKey again, which is what made the first version blind.
  const wasPage = renderHtml([{
    ...moved, url: "https://example.invalid/71a.md",
    upperChanged: "2026-08-02", lowerChanged: null, upperKind: "value", lowerKind: null, changed: "2026-08-02",
  }], manifest, "2026-09-01");
  assert.ok(wasPage.length > 2000, "positive control: the page must render before any absence is asserted");
  const emitted = wasPage.match(/<tr id="c-71a" data-find="([^"]*)"/);
  assert.ok(emitted, "the rendered row must carry a data-find attribute — the filter reads this and nothing else");
  assert.ok(emitted[1].includes("6.521845710923046575"), "the emitted attribute must carry the current value");
  assert.ok(emitted[1].includes("6.514326913930565372"),
    "the emitted attribute must carry the previously-pinned value — the whole point, and the half a findKey-only test cannot see");

  // --- F-2 rotation 9 (2026-10-12): a label recording an observed change links upstream's history
  // of that file, pinned to the mirrored sha. Read back OUT of the rendered page, through renderHtml,
  // so the call site is what is tested and not only the helper (2026-09-22). The guards carrying the
  // meaning run first and the exact-markup pin last, so each mutation names the property it broke.
  const histRow = {
    ...moved, url: "https://raw.githubusercontent.com/teorth/optimizationproblems/main/constants/71a.md",
    lower: "| $C_{71} \\ge 1$ | [Low] |",
    upperChanged: "2026-08-02", lowerChanged: "2026-07-24", upperKind: "expression", lowerKind: "first", changed: "2026-08-02",
  };
  const histPage = renderHtml([histRow], manifest, "2026-10-12");
  const histHref = `https://github.com/teorth/optimizationproblems/commits/${manifest.sha}/constants/71a.md`;
  assert.ok(histPage.includes('<tr id="c-71a"') && histPage.includes("bound cell edited 2026-08-02"),
    "positive control: the row and its observed-change label must render before the link is asserted");
  assert.ok(!/optimizationproblems\/commits\/main\//.test(histPage),
    "the history link must be pinned to the mirrored sha, never `main`, or it drifts after the next upstream edit");
  assert.ok(histPage.includes(`<a href="${histHref}"`),
    "a label recording an observed change must link upstream's history of that file — the F-2 rotation 9 fix");
  const histCite = (histPage.match(/<details class="cite">[\s\S]*?<code>([\s\S]*?)<\/code>/) || [])[1];
  assert.ok(histCite && histCite.includes("bound cell edited 2026-08-02"),
    "positive control: the cite block must carry the dated label before link markup is asserted absent from it");
  assert.ok(!histCite.includes("&lt;a") && !histCite.includes("<a"),
    "the plain-text citation must never carry link markup — the link belongs at the HTML call site, not in whenLabel()");
  assert.ok(histPage.includes("tracked since 2026-07-24 — no movement seen yet</span>"),
    "a first-pin label records no observed change and must stay unlinked");
  assert.equal(historyUrl("https://example.invalid/71a.md", manifest.sha), null,
    "a URL that is not upstream's raw constants path must get no link, never a guessed one");
  assert.equal(historyUrl(histRow.url, "main"), null, "a ref that is not a 40-hex sha must get no link");
  // Codex review r1 finding 4: the cases above link only an UPPER `expression` label, so dropping
  // the lower call site's argument, or linking one kind only, passed them. Every observed kind, on
  // the LOWER side too.
  for (const [k, word] of [["value", "value changed"], ["text", "text edited"], ["expression", "bound cell edited"]]) {
    const lowPage = renderHtml([{ ...histRow, upperKind: "first", upperChanged: "2026-07-24", lowerKind: k, lowerChanged: "2026-09-26" }], manifest, "2026-10-12");
    assert.ok(lowPage.includes(`${word} 2026-09-26`), `positive control: the lower ${k} label must render`);
    assert.ok(lowPage.includes(`<a href="${histHref}" title="upstream's history of this file, at the commit this ledger mirrors">${word} 2026-09-26`),
      `a LOWER-bound ${k} label must link upstream's history too`);
  }
  assert.ok(histPage.includes(`<a href="${histHref}" title="upstream's history of this file, at the commit this ledger mirrors">bound cell edited 2026-08-02</a>`),
    "exact markup of the linked label");

  // --- F-2 rotation 10 (2026-10-12): a shown bound cell reads upstream's citation anchor as its
  // link text, display only. Through renderHtml, so the call site is tested. Meaning first, exact
  // markup last; the non-matching shapes are the narrowness guard the review asked for.
  const anchorRow = {
    ...moved, id: "79a",
    upper: '| $10^{143}$ | <a href="#Bru2002">[Bru2002]</a> and <a href="#Bru2002-b">[Bru2002-b]</a> | x |',
    lower: '| $1$ | <a href="https://example.invalid/r">[Ext]</a> <a href="#K" title="t">[Attr]</a> |',
    upperChanged: null, lowerChanged: null, upperKind: null, lowerKind: null, changed: "",
  };
  const anchorPage = renderHtml([anchorRow], manifest, "2026-10-12");
  const anchorTr = (anchorPage.match(/<tr id="c-79a"[\s\S]*?<\/tr>/) || [""])[0];
  // A-101 adds <wbr> after each / and , in a shown cell; these pins compare the text, so drop them.
  const shownCells = [...anchorTr.matchAll(/<td data-label="[^"]*"><code data-mark>([\s\S]*?)<\/code>/g)].map((m) => m[1].replaceAll("<wbr>", ""));
  assert.equal(shownCells.length, 2, "positive control: both shown bound cells must render before their contents are asserted");
  assert.ok(!shownCells[0].includes("&lt;a href"), "a shown bound cell must not print an upstream citation anchor as markup");
  assert.ok(shownCells[0].includes("[Bru2002]") && shownCells[0].includes("[Bru2002-b]"),
    "the anchor's link text, the source key, must stay in the shown cell");
  assert.ok(shownCells[1].includes("&lt;a href=&quot;https://example.invalid/r&quot;&gt;[Ext]&lt;/a&gt;")
    && shownCells[1].includes("&lt;a href=&quot;#K&quot; title=&quot;t&quot;&gt;[Attr]&lt;/a&gt;"),
    "an anchor of any other shape (external href, extra attribute) must stay verbatim, never be guessed at");
  // These two are equality pins, NOT red-armable guards against this change: findKey() and
  // citation() read only the bound VALUE cell through boundCell(), and the anchors live in the
  // citation column, so the transform cannot reach either (a mutation feeding displayCell into
  // data-find left this selftest green, 2026-10-12). They pin that the two stay as they were.
  assert.ok(anchorTr.includes(`data-find="${esc(findKey(anchorRow))}"`), "the search haystack must equal findKey() of the raw row");
  assert.ok(anchorPage.includes(`<code>${esc(citation(anchorRow, manifest.sha))}</code>`), "the plain-text citation must equal citation() of the raw row");
  // Codex review r5 (d): a MATCHING anchor on the LOWER side too.
  const lowAnchorTr = (renderHtml([{ ...anchorRow, lower: '| $1$ | <a href="#Low1">[Low1]</a> |' }], manifest, "2026-10-12").match(/<tr id="c-79a"[\s\S]*?<\/tr>/) || [""])[0];
  const lowShown = [...lowAnchorTr.matchAll(/<td data-label="[^"]*"><code data-mark>([\s\S]*?)<\/code>/g)].map((m) => m[1].replaceAll("<wbr>", ""));
  assert.ok(lowShown.length === 2 && lowShown[1].includes("[Low1]") && !lowShown[1].includes("&lt;a href"),
    "a LOWER-bound cell must read a matching anchor as its link text too");
  assert.equal(shownCells[0], esc('| $10^{143}$ | [Bru2002] and [Bru2002-b] | x |'), "exact shown cell: the pin with each anchor replaced by its link text");

  // --- A-101 (2026-11-10): the shipped page carries a break point after each / and , in a bound
  // cell, so a long exact fraction or tuple breaks between numbers. Meaning first, the exact pin last.
  const a101Row = { ...anchorRow, upper: "| $1126728298914655736634696330762614467/37384537381450758925419573570384691200$ | [X] |",
    lower: "| $(0.029930188727091613,2.789342409403121)$ | [Y] |" };
  const a101Tr = (renderHtml([a101Row], manifest, "2026-10-12").match(/<tr id="c-79a"[\s\S]*?<\/tr>/) || [""])[0];
  const a101Cells = [...a101Tr.matchAll(/<td data-label="[^"]*"><code data-mark>([\s\S]*?)<\/code>/g)].map((m) => m[1]);
  assert.equal(a101Cells.length, 2, "positive control: both bound cells render before their break points are asserted");
  assert.ok(a101Cells[0].includes("4467/<wbr>3738"), "a fraction must be breakable at its slash, between numerator and denominator");
  assert.ok(a101Cells[1].includes("613,<wbr>2.78"), "a tuple must be breakable after each comma");
  assert.ok(!/\d<wbr>\d/.test(a101Cells.join("")), "no break point may fall between two digits");
  assert.equal(a101Cells[0].replaceAll("<wbr>", ""), esc(displayCell(a101Row.upper)), "break points add nothing to the shown text");
  assert.ok(!breakable("| $4,196,879$ |").includes("<wbr>"), "a thousands-grouped number must not break at its commas (65a)");
  assert.ok(breakable("$(0,1)$ and 12,3456").includes("0,<wbr>1") && breakable("12,3456").includes(",<wbr>"),
    "positive control: a comma that is not a three-digit group still breaks");
  assert.equal(breakable("a/b,c&amp;d"), "a/<wbr>b,<wbr>c&amp;d", "exact: one wbr after each / and comma, none inside an entity");

  // --- PLAIN TITLES ON THE INDEX AND IN THE CITATION (2026-11-05, round 2). The constant pages got
  // plain-text titles that morning, but the index row and the citation, the one text a reader pastes
  // elsewhere, still printed upstream's LaTeX source: "Bounds Ledger — Sphere packing density in
  // $\mathbf{R}^4$ (36a)". The pins above compare against citation() and findKey() themselves, so they
  // stay green whatever the title becomes; these read the RENDERED row. Meaning first, the exact
  // equality last, so each mutation names the property it broke.
  const texTitle = "Sphere packing density in $\\mathbf{R}^4$";
  const texRow = { ...anchorRow, id: "36a", title: texTitle };
  const texTr = (renderHtml([texRow], manifest, "2026-11-05").match(/<tr id="c-36a"[\s\S]*?<\/tr>/) || [""])[0];
  const texCite = (texTr.match(/<code>([^<]*)<\/code><\/details>/) || [, ""])[1];
  const citeTitleLine = texCite.split("\n")[0];
  assert.ok(citeTitleLine.includes("Sphere packing density") && citeTitleLine.includes("(36a)"),
    "positive control: the cite block's title line must render before markup is asserted absent from it");
  assert.ok(!/[$\\]/.test(citeTitleLine), `the citation's title line must carry no LaTeX source: ${citeTitleLine}`);
  const heading = (texTr.match(/<th scope="row">([\s\S]*?)<\/th>/) || [, ""])[1];
  const labels = [...texTr.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]).filter((l) => l.includes("Sphere packing"));
  assert.ok(heading.includes("Sphere packing density") && labels.length >= 4,
    "positive control: the row heading and its four title-bearing labels must render before they are judged");
  assert.ok(!/[$\\]/.test(heading.replace(/aria-label="[^"]*"/g, "")), `the row heading must show the plain title: ${heading}`);
  for (const l of labels) assert.ok(!/[$\\]/.test(l), `an accessible label must name the plain title: ${l}`);
  const texFind = (texTr.match(/data-find="([^"]*)"/) || [, ""])[1];
  assert.ok(texFind.includes("sphere packing density in r⁴"), "the search haystack must hold the plain title, so a reader typing R⁴ finds the row");
  assert.ok(texFind.includes(esc("$\\mathbf{r}^4$")), "the search haystack must still hold the raw title, so a pasted LaTeX title finds the row");
  assert.equal(citeTitleLine, "Bounds Ledger — Sphere packing density in R⁴ (36a)", "exact citation title line");

  // --- Search by the SLASH form of a fraction, added 2026-09-07. Both KP-78 answers, and read
  // back out of the rendered attribute for the same reason the seam above exists.
  // Measured on the live page before the fix: 13 of 115 rows carried a \frac{a}{b} whose plain
  // a/b form was absent from data-find, so a reader holding 117/370 off Gal2025 and typing it
  // into the filter got the empty state while the value sat in that very row.
  const fracRow = {
    id: "74a", title: "10-point multi-point Seshadri constant",
    upper: String.raw`| $\frac{1}{\sqrt{10}}$ | [Gal2025] |`,
    lower: String.raw`| $\frac{117}{370}$ | [Gal2025] |`,
    upperPrev: null, lowerPrev: null, url: "https://example.invalid/74a.md",
    upperChanged: null, lowerChanged: null, upperKind: "value", lowerKind: "value", changed: "",
  };
  const fracPage = renderHtml([fracRow], manifest, "2026-09-07");
  assert.ok(fracPage.length > 2000, "positive control: the page must render before any absence is asserted");
  const fracEmitted = fracPage.match(/<tr id="c-74a" data-find="([^"]*)"/);
  assert.ok(fracEmitted, "positive control: the fraction row must carry a data-find attribute at all");
  assert.ok(fracEmitted[1].includes("117/370"),
    "the emitted attribute must carry the SLASH form a reader types — this is the whole fix, and " +
    "it is the half that a test reading only the LaTeX cell cannot see");
  // The negative half: a fraction with no digits-only slash form must NOT invent one. \frac{1}{\sqrt{10}}
  // has no form a reader would type, and emitting "1/sqrt{10}" would put a string in the haystack
  // that matches nothing anybody holds.
  assert.ok(!/1\/\\?sqrt/.test(fracEmitted[1]),
    "a non-numeric fraction must not be given a fabricated slash form");

  // --- Search by a value we never pinned, added 2026-09-04. Both KP-78 answers.
  // The 09-01 work above covers values that moved WHILE WE WATCHED. It missed the commoner case:
  // a value already superseded in upstream's table when we first pinned the constant. Measured
  // that morning against the live page, "0.380876" (Erdős minimum overlap, the value
  // erdosproblems.com has shown since January) and "246" (bounded prime gap) each returned ZERO
  // rows, although both sit in tables this ledger mirrors. Those are the readers the page exists
  // for, and it turned them away with a not-tracked message.
  //
  // Fixtured rather than read from the live mirror on purpose: an assertion keyed to upstream's
  // current bytes would fail the day upstream edits a table, which is a fact about them and not
  // a regression here. The live values were verified by hand and recorded in the commit body.
  const tmpRoot = mkdtempSync(join(tmpdir(), "bl-tv-"));
  try {
    mkdirSync(join(tmpRoot, "ledger", "teorth-optimizationproblems", "constants"), { recursive: true });
    writeFileSync(join(tmpRoot, "ledger", "teorth-optimizationproblems", "constants", "fx.md"), [
      "# Fixture constant",
      "",
      "| Bound | Reference |",
      "| --- | --- |",
      "| $0.380876$ | [Old2026] |",
      "| $0.380868$ | [New2026] |",
      "",
      "Prose mentioning 12345 outside any table.",
    ].join("\n"));

    // FIRES: a value two rows above the pinned one is extracted.
    const vals = tableValuesFor("fx", tmpRoot);
    assert.ok(vals.length > 0, "positive control: the extractor must return something before any absence is asserted");
    assert.ok(vals.some((v) => v.includes("0.380876")), "a value we never pinned must still be extracted — the whole point");
    assert.ok(vals.some((v) => v.includes("0.380868")), "the pinned value must survive extraction too");

    // SILENT: the separator row, the header row and prose outside the table contribute nothing.
    assert.ok(!vals.some((v) => v.includes("---")), "a separator row must not enter the haystack");
    assert.ok(!vals.some((v) => v === "bound"), "a header cell must not enter the haystack");
    assert.ok(!vals.some((v) => v.includes("12345")), "prose outside a table row must not enter the haystack");
    assert.deepEqual(tableValuesFor("no-such-constant", tmpRoot), [],
      "a constant with no mirrored file must yield an empty list, never throw");
  } finally {
    rmSync(tmpRoot, { recursive: true, force: true });
  }

  // THE SEAM again, for this half: read the value back OUT of the rendered attribute. findKey
  // passing in isolation is exactly what the 3145ed9 review showed can coexist with a template
  // that emits none of it.
  const withTable = { ...moved, tableValues: ["$9.991234$"], url: "https://example.invalid/71a.md",
    upperChanged: "2026-08-02", lowerChanged: null, upperKind: "value", lowerKind: null, changed: "2026-08-02" };
  const tablePage = renderHtml([withTable], manifest, "2026-09-04");
  assert.ok(tablePage.length > 2000, "positive control: the page must render before any absence is asserted");
  const tableEmitted = tablePage.match(/<tr id="c-71a" data-find="([^"]*)"/);
  assert.ok(tableEmitted, "the rendered row must still carry a data-find attribute");
  assert.ok(tableEmitted[1].includes("9.991234"),
    "the emitted attribute must carry a table value we never pinned — the half a findKey-only test cannot see");

  // AND IT MUST NOT BE VISIBLE, for the same reason a previously-pinned value must not be: it is
  // a row in upstream's table, not a record we assert anything about. Searchable, never displayed.
  // A-100 added data-table and data-shown beside data-find: attributes the filter reads, never text.
  const tableVisible = tablePage.replace(/ data-(?:find|table|shown)="[^"]*"/g, "");
  assert.ok(!tableVisible.includes("9.991234"),
    "a table value must never be rendered as text — the haystack asserts nothing, the page would");

  // THE PREVIOUS VALUE MUST NOT BE VISIBLE. It is a listing position we used to pin, not a
  // superseded record, and displaying it beside the current value asserts a movement. Refuted on
  // Brun's constant before 3145ed9 was pushed: both values are still in upstream's table and are
  // explicitly not comparable. Strip the attribute before looking, or this assertion trivially
  // fails on the haystack it is not talking about.
  const visible = wasPage.replace(/ data-(?:find|table|shown)="[^"]*"/g, "");
  assert.ok(visible.includes("6.521845710923046575"), "positive control: the CURRENT value is visible on the page");
  assert.ok(!visible.includes("6.514326913930565372"),
    "a previously-pinned value must never be rendered as text — searchable, never displayed");
  assert.doesNotMatch(visible, /used to read|until then|was previously|the bound was/i,
    "the page must make no claim that a pinned row was superseded");

  // The filter glue, EXECUTED against the page's own script rather than read — same discipline as
  // the ordering test above, and now fed from the EMITTED attribute rather than from findKey.
  const findScript = wasPage.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.ok(/data-find/.test(findScript), "positive control: the extracted script must be the filter, not an empty match");
  const findTr = (id, hay) => ({ id, hidden: false, querySelectorAll: () => [], getAttribute: (k) => (k === "data-find" ? hay : "") });
  const findTrs = [findTr("71a", emitted[1]), findTr("2a", still)];
  const fNodes = {
    q: el({ value: "" }), sort: el({ value: "id" }),
    rows: el({ getElementsByTagName: () => findTrs, appendChild: () => {} }),
    count: el({ textContent: "" }), empty: el({ hidden: true }),
    emptyq: el({ textContent: "" }), emptyask: el({ href: "" }), ...nearStub(),
  };
  new Function("document", findScript)({ getElementById: (i) => fNodes[i] });
  fNodes.q.value = "6.5143";
  fNodes.q.oninput();
  assert.equal(findTrs[0].hidden, false, "searching a SUPERSEDED value must reveal the row that replaced it");
  assert.equal(findTrs[1].hidden, true, "and must hide every row that has nothing to do with it");

  // --- Value-vs-text change labelling, added 2026-08-24. Both KP-78 answers, on the shape that
  // caused it. Upstream escaped a backslash in six pages, two pinned rows changed byte-wise, no
  // number moved, and the page dated both to that day in the same words it uses for a record
  // movement. These assertions are what stop that wording coming back.
  const rowAt = (bound, tail) => `| ${bound} | ${tail} |`;

  // FIRES: the bound cell's numerals changed, so this is a value change.
  assert.equal(
    changeKind(rowAt("$2.371339$", "[Prev2024]"), rowAt("$2.371177$", "[Prev2024]")),
    "value",
    "a changed bound must read as a value change"
  );

  // SILENT: escaping around the mathematics moved and no numeral did — 2026-08-24's actual case.
  assert.equal(
    changeKind(rowAt("$3$", "$d^*(C_n^3)$"), rowAt("$3$", "$d^\*(C_n^3)$")),
    "text",
    "an escaping-only edit must read as a text edit, not a value change"
  );

  // The reason the comparison is confined to the FIRST cell, asserted so a future simplification to
  // whole-row comparison fails here rather than on the page. A changed citation year is not a moved
  // bound, and calling it one overclaims in the direction that misleads a reader.
  assert.equal(
    changeKind(rowAt("$857.567$", "[HMR2019] degree 8"), rowAt("$857.567$", "[HMR2019] degree 12")),
    "text",
    "a changed citation detail with a fixed bound must stay a text edit"
  );

  // BL-R4 (2026-10-05): "bound unchanged" is asserted only when the bound cells are byte-identical
  // (no normalization of any kind; round 3 deleted it). The digit-multiset comparison called an operand swap and a sign
  // flip "text", and the page then printed "bound unchanged" over a changed bound.
  assert.notEqual(changeKind(rowAt("$1/2$", "x"), rowAt("$2/1$", "x")), "text", "an operand swap must not read as bound unchanged");
  assert.notEqual(changeKind(rowAt("$-3$", "x"), rowAt("$3$", "x")), "text", "a sign change must not read as bound unchanged");
  assert.notEqual(changeKind(rowAt("$1.292$", "x"), rowAt("$1.292*$", "x")), "text", "an added marker in the bound cell must not read as bound unchanged (1a:L, ce5a57c)");
  assert.equal(changeKind(rowAt("$1/2$", "x"), rowAt("$2/1$", "x")), "expression", "same numerals, different expression: say only that the cell was edited");
  assert.equal(changeKind(rowAt("$2/\\log \\gamma_{1}$", "x"), rowAt("$2/\\log \\gamma\\_{1}$", "x")), "expression", "an escape-only edit to the bound cell claims only that the cell was edited (8a:L, d834f10; round 3 removed all normalization)");
  // Round 2 (Codex r1 on 19f7566): two more lossy routes to "text", both now refused.
  assert.notEqual(changeKind("| $\\|\\|A\\|\\|_2 \\le 0.41$ | [B] |", "| $\\|\\|A\\|\\|_2 \\le 0.42$ | [B] |"), "text", "an escaped pipe must not truncate the bound before it is compared");
  assert.equal(changeKind("| $\\|\\|A\\|\\|_2 \\le 0.41$ | [B] |", "| $\\|\\|A\\|\\|_2 \\le 0.42$ | [B] |"), "value", "a number after an escaped pipe that moved is a value change");
  assert.notEqual(changeKind(rowAt("$\\sin h(1)$", "x"), rowAt("$\\sinh(1)$", "x")), "text", "whitespace can end a LaTeX command, so removing it can merge two bounds");
  assert.equal(changeKind(rowAt("$3 $", "x"), rowAt("$3$", "x")), "expression", "whitespace is no longer normalized away: a whitespace-only edit claims only that the cell was edited");
  // Round 3 (Codex r2 on 800ca94): inside a code span a backslash is literal, so removing it merged
  // a subscript with an escaped underscore. "Unchanged" now needs byte-identical bound cells.
  assert.notEqual(changeKind(rowAt("`$a_1$`", "x"), rowAt("`$a\\_1$`", "x")), "text", "a backslash inside a code span is content, not an escape");
  assert.ok(!/unchanged/.test(whenLabel("2026-10-05", "expression")), "the expression wording must not assert the bound held");
  assert.match(whenLabel("2026-10-05", "expression"), /2026-10-05/, "the expression wording still discloses the date");
  assert.equal(hasMoved("expression", "first"), true, "an edited bound cell is something we observed happen to the row");
  assert.equal(movementDate("2026-09-01", "expression", "2026-09-09", "first"), "2026-09-01", "an edited bound cell dates the row's movement");

  // A pin with no previous version gets no verdict at all — the honest answer, and separate from
  // the "first pinned" case, which is decided in changeFor where the parent read actually succeeded.
  assert.equal(changeKind(null, rowAt("$3$", "x")), null, "a pin with no prior version gets no verdict");

  // A non-pipe row falls back to comparing everything rather than nothing: comparing nothing would
  // silently report every such row as unchanged.
  assert.equal(boundCell("0.380868"), "0.380868", "a non-table row compares whole");
  assert.equal(boundCell("| $3$ | src |").trim(), "$3$", "a table row compares its first cell");

  // The three wordings a reader sees. The `first` case WAS the page's single worst documented
  // misreading — most pins carry the bootstrap date, which is when tracking started and not a day
  // anything moved — and it was reworded 2026-09-06 (A-42 instance 3) to claim only what we saw.
  assert.match(whenLabel("2026-08-23", "value"), /^value changed 2026-08-23$/, "value wording");
  assert.match(whenLabel("2026-08-24", "text"), /bound unchanged$/, "text wording must say the bound held");
  // The two halves that CARRY the fix go FIRST, and the exact-match pin goes last. Order is
  // load-bearing here and it cost a red-arm to learn: with the equality assertion first, EVERY
  // mutation trips it and short-circuits, so the two semantic guards below could never fire — they
  // would have been decorative, the "pass condition that cannot be reached" defect, shipped inside
  // the very commit that fixes an unsupportable claim. Semantic first means a mutation that drops
  // the date trips the date guard by name, and one that reintroduces "unchanged" trips that guard by
  // name, each saying WHICH property broke rather than only that the string differs.
  assert.match(whenLabel("2026-07-24", "first"), /2026-07-24/, "the first-pin date must still be disclosed");
  assert.ok(!/unchanged/.test(whenLabel("2026-07-24", "first")), "the first-pin label must not assert the RECORD was unchanged");
  assert.match(whenLabel("2026-07-24", "first"), /^tracked since 2026-07-24 — no movement seen yet$/, "first-pin wording claims only our watching");
  assert.match(whenLabel("2026-08-01", null), /^last changed 2026-08-01$/, "an unknown kind keeps the neutral wording");

  // Both document links a reader can click must land on something that RENDERS. Fires when either
  // reverts to a raw/relative form; silent on the blob form. The pass-through leg matters as much as
  // the rewrite: readable() is display-only and must not touch a hand claim's arbitrary URL.
  assert.equal(readable("https://raw.githubusercontent.com/teorth/optimizationproblems/main/constants/1a.md"),
    "https://github.com/teorth/optimizationproblems/blob/main/constants/1a.md", "raw source URL must become the rendered blob view");
  assert.equal(readable("https://en.wikipedia.org/wiki/Chromatic_number"),
    "https://en.wikipedia.org/wiki/Chromatic_number", "a non-raw URL passes through untouched");
  assert.equal(readable(null), null, "a row with no pinned URL must not crash the transform");
  assert.ok(!/href="ledger\/teorth-optimizationproblems/.test(html),
    "the constant-name link must not point at the Pages-served .md, which browsers show as raw text");
  assert.ok(!/href="https:\/\/raw\.githubusercontent\.com[^"]*">source/.test(html),
    "the source link must not hand a reader the checker's raw URL");
  assert.equal((html.match(/href="https:\/\/github\.com\/u00dxk2\/bounds-ledger\/blob\/main\/ledger\/[^"]*" data-mark>/g) || []).length, rows.length,
    "every row's name must link to our mirror copy in a form that renders");
  assert.ok(html.includes('href="https://github.com/teorth/optimizationproblems/blob/main/constants/10a.md">source'),
    "a raw-URL row must render its source link as the blob view");
  assert.ok(html.includes('href="https://example.invalid/2a.md">source'),
    "a non-raw URL must reach the page untouched — readable() is a rewrite, not a rule about hosts");

  // Every generated page must be reachable FROM the table. We shipped 114 of them on 2026-09-02
  // with nothing linking to them, which is the same as not shipping them. The per-id loop is also
  // the wrong-row control: a template that emitted one constant's href on every row would satisfy
  // the count assertion and fail here.
  // Counts the dedicated PAGE link, not every c/ href: since 2026-09-14 an audited row carries a second
  // link to the same page (its "read against its cited source" badge), so "one c/ href per row" is no
  // longer true of real output and a count built on it would break the day an audit fixture joins.
  assert.equal((html.match(/href="c\/[^"]+\.html" aria-label="The page for /g) || []).length, rows.length,
    "every row must link to its own constant page, or the pages are unreachable from the table");
  for (const id of [...html.matchAll(/<tr id="c-([^"]+)"/g)].map((m) => m[1])) {
    assert.ok(html.includes(`href="c/${id}.html"`),
      `row ${id} must link to c/${id}.html, not to another row's page`);
  }

  // Self-contained: no third-party asset can be fetched at render time.
  // The page's own canonical <link> (2026-11-21) names an address and loads nothing, so exactly that one
  // tag is set aside; every other absolute src/href is still judged.
  const canonTag = `<link rel="canonical" href="${SITE}">`;
  assert.equal(html.split(canonTag).length, 2, "positive control: the canonical tag being set aside must occur exactly once");
  const externals = html.replace(canonTag, "").match(/(?:src|href)="https?:\/\/[^"]+"/g) || [];
  const badHost = externals.filter((h) => !/github\.com|example\.invalid/.test(h));
  assert.deepEqual(badHost, [], `page must fetch nothing at runtime; found ${badHost.join(", ")}`);

  // A-53 (b) THROUGH THE ENTRY POINT (2026-10-01): cli() is what the CLI runs, so this proves the
  // refusal is WIRED, not only that the helper works. Deleting cli()'s refuseDroppedAudits call makes
  // the first case go on to compare index.html and return 0 instead. The refusal runs before the
  // slow composition, so both cases return without reading git history.
  {
    const dir = join(ROOT, "tmp", `a53-site-selftest-${process.pid}`);
    mkdirSync(dir, { recursive: true });
    const errs = [];
    const origErr = console.error;
    console.error = (...a) => errs.push(a.join(" "));
    try {
      const real = JSON.parse(readFileSync(join(ROOT, "continuity", "depth-audit.json"), "utf8"));
      const good = real.audits.find((a) => a && a.leg === "value-vs-source");
      writeFileSync(join(dir, "drops.json"), JSON.stringify({ audits: [good, { ...good, id: "T-SRP", source: "ledger/x.md" }] }));
      writeFileSync(join(dir, "nopage.json"), JSON.stringify({ audits: [good, { ...good, id: "T-SPG", constant: "zz9" }] }));
      assert.equal(cli({ check: true, storePath: join(dir, "drops.json") }), 1, "cli() must refuse a store holding a droppable entry");
      assert.ok(errs.some((l) => l.includes("T-SRP: source is not an http(s) URL")), "…naming it");
      assert.equal(cli({ check: true, storePath: join(dir, "nopage.json") }), 1, "cli() must refuse an entry whose constant has no page");
      assert.ok(errs.some((l) => l.includes('T-SPG: constant "zz9" names no page')), "…naming it");
      assert.equal(cli({ check: true, storePath: join(dir, "absent.json") }), 1, "cli() must refuse an absent store");
    } finally {
      console.error = origErr;
      rmSync(dir, { recursive: true, force: true });
    }
  }

  console.log("render-site selftest: PASS (renders names, both pinned rows and the upstream sha; marks a missing side 'not pinned'; ids sort numerically and exclude hand claims; never asserts a record — checked after proving the page is non-empty; table content is escaped not injected; every row carries its own prefilled report link, with a hostile constant name percent-encoded before attribute-escaping and no raw markup reaching the href; no third-party asset referenced; a row publishes the LATER of its two dates as a sort key, an undated row publishes an empty one rather than a guess, and the page's own reorder script, extracted and executed against a stub DOM, puts newest first, undated last, and restores id order; a search matching nothing reveals an empty state that quotes the term back as TEXT and prefills a report link with it, and hides again on a match; a changed bound reads as a value change while an escaping-only edit and a changed citation detail both read as text edits with the bound held, a pin with no prior version gets no verdict, and all four reader-facing wordings are pinned; every row carries a c-prefixed id and a permalink that targets that row's OWN id in document order, with the landed row visibly marked; the filter haystack carries current AND previously-pinned bound values so a truncated stale citation matches, a row with no earlier pin contributes no phantom value, it also carries every value cell in the constant's mirrored tables — proven on a fixture where a value two rows above the pinned one is extracted while separators, headers and prose outside the table are not, and proven ABSENT from the visible page — the attribute is read back OUT of the rendered row rather than re-derived, a previously-pinned value is proven searchable and proven ABSENT from the visible page, and the page's own filter script, extracted and executed against the emitted attribute, reveals the right row and hides the rest; a row we filed an upstream report against discloses it and links the report, an unfiled row carries none and the count drops to zero when the record is emptied, the label reads open with no date for an open report, a neighbouring id inherits nothing, a hostile url reaches the page escaped, and neither the disclosure nor its explanatory prose claims our report caused anything; every row links to its OWN constant page, so a one-href-fits-all template passes the count and fails the per-id check; and every row's citation hands out that constant's canonical c/<id>.html address while the in-table anchor is proven absent from the cite blocks and proven still present as the row permalink, so the two address forms cannot swap jobs; on the card layout the row links and cite summary carry a px min-height of at least 44 and no such rule reaches the desktop table, and the copy-citation script, extracted and executed against a two-block stub DOM, is inserted by script rather than markup into every block, copies the block's exact text and says Copied, on a refused, throwing or absent clipboard selects the block and never claims a copy, and lets only the latest press write the line)");
}

// Entry-point guard — review finding F2. Without it, ANY importer of renderHtml/buildRows runs the
// selftest or WRITES index.html as an import side effect. Latent today because nothing imports this
// module, but the defect class is proven live in this codebase: the commit that introduced this
// file also had to add this same guard to lookup.mjs after import-executes-CLI bit it, and the new
// module repeated the shape it had just fixed. Guarding it now rather than after it bites twice.
// THE ENTRY POINT AS A FUNCTION (2026-10-01), so the selftest can drive the A-53 refusal through the
// same path the CLI takes — the wiring, not only the helper. Returns the exit code; never exits.
export function cli({ check = false, storePath = DEFAULT_AUDIT_STORE } = {}) {
  // A-53 (b): an audit entry the index badge would silently drop stops the render before anything is
  // composed or written. The page ids come from the claims alone, so this runs before the slow,
  // git-reading composition. Same call as render-constant-pages' main; see refuseDroppedAudits.
  // A-108 (Codex r2): the mirror folder's names and shapes, before anything is composed (shared rule).
  const mirrorWhy = mirrorFolderRefusal(join(ROOT, "ledger", "teorth-optimizationproblems", "constants"));
  if (mirrorWhy) { console.log(`RESULT: FAIL — render-site: refusing — ${mirrorWhy} (scripts/lib/mirror-shape.mjs); nothing was composed or written. ${RESNAP_STOPPED}`); return 1; }
  const pinned = JSON.parse(readFileSync(join(ROOT, "ledger", "claims.json"), "utf8"));
  if (refuseDroppedAudits("render-site", { storePath, pageIds: new Set(constantIds(pinned)) })) return 1;
  const { html, claims, manifest } = buildIndexHtml();

  if (check) {
    let current = "";
    try { current = readFileSync(OUT, "utf8"); } catch { /* missing counts as stale */ }
    if (current.replace(/\r\n/g, "\n") !== html.replace(/\r\n/g, "\n")) {
      console.error("RESULT: FAIL — index.html is stale. Re-run `node scripts/render-site.mjs` and commit it.");
      return 1;
    }
    console.log(`RESULT: PASS — index.html matches committed state (${buildRows(claims, { withDates: false }).length} constants @ ${String(manifest.sha).slice(0, 7)})`);
    return 0;
  }
  writeFileSync(OUT, html);
  console.log(`wrote index.html — ${buildRows(claims, { withDates: false }).length} constants @ ${String(manifest.sha).slice(0, 7)}`);
  return 0;
}

const entry = process.argv[1] ? pathToFileURL(realpathSync(process.argv[1])).href : null;
const isMain = entry === import.meta.url;

if (isMain) {
  if (process.argv.includes("--selftest")) {
    await selftest();
  } else {
    // Every composing step lives in buildIndexHtml(), which the selftest drives against a throwaway
    // repo. The date it shows is the MIRROR's fetch date, not "now". Two reasons, and the second is
    // the load-bearing one. (1) It is what the reader actually needs: the page reflects upstream as
    // of when we fetched it, not as of when the HTML was rendered. (2) "now" would make `--check`
    // fail the day after any regeneration — a permanently-red alarm, which carries as much
    // information as a permanently-green one and is this repo's founding defect. Keyed to fetchedAt,
    // the page is stable until the mirror itself moves, which is exactly when it SHOULD be regenerated.
    process.exit(cli({ check: process.argv.includes("--check") }));
  }
} else if (process.argv[1]?.endsWith("render-site.mjs")) {
  console.error("render-site: COULD NOT RUN — invoked as main but module identity did not match");
  process.exit(2);
}
