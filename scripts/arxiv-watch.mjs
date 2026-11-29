#!/usr/bin/env node
// arxiv-watch.mjs — the newer-result watcher for the second watched area (Small Ramsey Numbers,
// Table Ia). It asks one question a reader of ramsey.html cannot easily ask alone: has a paper
// posted to arXiv since the survey revision we mirror claimed a bound that beats a value we show?
//
// usage: arxiv-watch.mjs --fetch [--out <dir>]   ask arXiv for the math.CO papers whose abstract says
//                                                 "Ramsey", submitted in the window, and write them to
//                                                 <dir>/papers.json only if the distinct ids returned
//                                                 reconcile with the total arXiv states (at most 1,000)
//        arxiv-watch.mjs --check [--control] [--out <dir>]
//                                                 judge <dir>/verdicts.json against papers.json and the table;
//                                                 --control judges a hand-made set and makes no coverage claim
//        arxiv-watch.mjs --selftest              network-free; both answers of the comparison and of the
//                                                 main refusals
//
// <dir> defaults to tmp/arxiv-watch/<MT date>/, and tmp/ is gitignored ON PURPOSE: a candidate is an
// UNVERIFIED claim about someone else's paper, and this repo is public. Keeping candidates out of
// ledger/, commits, CI output and bus posts is a RULE for whoever runs this (AGENTS.md), not something
// the script can enforce: --out accepts any directory. What the script does enforce: judge() prints no
// paper id, pair, quote or claimed value. Its lines are fixed text, counts it computed, the ledger's own
// revision and revision date, one validated date from papers.json (the window end) and, on a --from run,
// the caller's --from date after it validated as a real date (2026-10-31); an unparsable
// input file gets a fixed line; --check also prints the paths it was given. See THE OUTPUT RULE above
// judge() for how the selftest checks this, and what it cannot.
//
// THE WINDOW starts at the revision date the ledger records for the survey (revisionDate in
// ledger/ejc-ds1/section-2-1.json) and ends at the end of the current UTC day, because arXiv's
// submittedDate is UTC. THE QUERY is cat:math.CO AND abs:Ramsey. What it cannot see is printed as its
// blindTo line at the start of every fetch, and the query is never widened until something turns up.
//
// THE SPLIT OF WORK. The fetch is mechanical. Deciding what a paper claims is a READING, done outside
// this script by a reader who saves one verdict per paper into verdicts.json:
//   { "papers": [ { "id": "2409.15709", "version": 2, "class": "bears" | "unrelated",
//                   "claims": [ { "k": 5, "l": 5, "side": "upper", "value": 46, "quote": "…" } ],
//                   "incomplete": "<only when a source could not be read>" } ] }
// The reader is asked to report only what the paper STATES; the script cannot check that a quote is
// really from the paper, only that it contains the claimed value. Whether a stated bound BEATS the value
// we show is computed here, from ledger/ejc-ds1/section-2-1.json as it is on disk, so a reader never
// supplies that judgement. --check refuses to call a run complete unless papers.json RECORDS this
// watcher's query, revision and window start, and a window end equal to the UTC date of its own
// fetchedAt (recorded fields, not proof of where the file came from), every fetched id (each distinct)
// has exactly one verdict, and no reading is marked incomplete. The verdict-for-every-paper rule is the
// manager's 2026-10-15 condition; refusing a reading flagged incomplete was added after Codex r1, because
// a blocked source would otherwise pass as "nothing found". Neither rule checks the reading's accuracy.
//
// FINAL VERDICT per paper, derived:
//   claims-a-better-bound  at least one stated bound is STRONGER than a value we show: it beats a range,
//                          or contradicts an exact value. A weaker bound never counts.
//   mentions-only          class "bears", but nothing stated is stronger than what we show
//   unrelated              class "unrelated", and no claims
//
// THE SECOND AREA (--area constants, 2026-10-16): the constants mirrored from teorth/optimizationproblems
// under ledger/teorth-optimizationproblems/. Every flag above takes --area; without it the area is ramsey
// and that path is unchanged. Its window starts at the mirror's fetch date (manifest.json fetchedAt), since
// the mirror has no revision date of its own, unless --from YYYY-MM-DD moves the start EARLIER (2026-10-31,
// W-17's gap; never later, and --check must be given the same --from, see resolveFrom); its query is CONSTANTS_QUERY, which reaches only papers whose
// abstract names one of four automated-discovery systems (CONSTANTS_BLIND_TO says what that misses). The
// value each claim is compared with is the BEST row on that side of the table (the smallest upper bound, the
// largest lower bound), never the last-listed row, because upstream does not keep rows in order (1a). A
// side the script cannot rank is UNJUDGED and every claim on it is counted "to read by hand": a side with
// a row marked unverified ("*", README asterisk convention) or a row that is not a decimal (symbolic cells
// such as $K_{DR}+10^{-26}$, which defeat numeric ranking). A shown decimal is a rounding to its last
// printed place, with or without "\dots" or "\approx" (only a bare integer or an "= decimal" identity is
// exact), so a claim that differs from it by at most one unit of that place, on EITHER side, is also
// counted to read by hand rather than called a candidate or weaker. All comparisons are exact decimal
// arithmetic on the printed strings (Codex r1). Readers name a constant by its file id (1a, 46a…); the script
// refuses an id the mirror does not carry.
//
// Exit codes for --check: 0 complete · 1 complete AND at least one candidate, or (constants) at least one
// stated bound to read by hand (something to read)
//             · 2 could not read (a missing or unparsable file) · 3 refused (incomplete, malformed, off
//             the watcher's recorded population, or not reconciling). --fetch: 0 fetched · 2 arXiv
//             unreachable (a network failure, a non-2xx answer, or a body that dies mid-read) · 3
//             refused (a feed it cannot judge complete). Any other uncaught error, such as a failure to
//             write papers.json, exits 2.

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { isEntryModule } from "./lib/entry-module.mjs";
import { LEDGER } from "./extract-ds1.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://export.arxiv.org/api/query";
const PAGE = 200;
const MAX_PAPERS = 1000;
export const QUERY = "cat:math.CO AND abs:Ramsey";
export const BLIND_TO = [
  "papers not listed (even as a cross-list) in math.CO, e.g. cs.DM- or math.PR-only",
  "papers whose abstract never says \"Ramsey\" (a title-only or body-only mention)",
  "results announced anywhere but arXiv (a journal, a talk, a personal page)",
  "a bound on a row this table does not carry (k > 10 or l > 15), which is recorded but never a candidate",
  "anything the reader misreads: verdicts are a reading, and this script checks their shape and arithmetic, not their truth",
];
export const CLASSES = ["bears", "unrelated"];
export const VERDICTS = ["claims-a-better-bound", "mentions-only", "unrelated"];

const mtDate = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver" }).format(d);
const defaultOut = () => join(ROOT, "tmp", "arxiv-watch", mtDate());

// ---------- the table ----------

// The value each comparison is made against, per (k, l): one lower and one upper value, with the key
// the survey credits where it credits one. ramsey.html prints Table Ib's newer upper bound BESIDE Table
// Ia's (render-ramsey.mjs keeps both per entry); for the comparison this takes the better (smaller) of
// the two, since a claim that only beats Table Ia's figure is not newer than what the page shows.
// Comparing against Table Ia alone makes the first run's verdicts report 19 false candidates, all
// Table Ib values one paper restates (measured 2026-10-15 by disabling this merge and re-running
// --check; 2605.26815). Where Table Ib's value wins, the ref is the label "Table Ib" rather than a key.
export function shownValues(doc) {
  const shown = new Map();
  for (const c of doc.tableIa) {
    const lower = c.exact ?? c.lower;
    const upper = c.exact ?? c.upper;
    shown.set(`${c.k},${c.l}`, {
      k: c.k, l: c.l, exact: c.exact !== undefined,
      lower: lower ?? null, lowerRef: c.lowerRef ?? c.ref ?? null,
      upper: upper ?? null, upperRef: c.upperRef ?? c.ref ?? null,
    });
  }
  for (const c of doc.tableIb ?? []) {
    const key = `${c.k},${c.l}`;
    const row = shown.get(key) ?? { k: c.k, l: c.l, exact: false, lower: null, lowerRef: null, upper: null, upperRef: null };
    if (Number.isInteger(c.upper) && (row.upper === null || c.upper < row.upper)) { row.upper = c.upper; row.upperRef = "Table Ib"; }
    shown.set(key, row);
  }
  return shown;
}

// beats | equals | weaker | contradicts | not-carried. R(k, l) = R(l, k), so the key is normalised.
export function compare(shown, claim) {
  const [k, l] = claim.k <= claim.l ? [claim.k, claim.l] : [claim.l, claim.k];
  const row = shown.get(`${k},${l}`);
  if (!row) return { comparison: "not-carried", ours: null, ref: null };
  const ours = claim.side === "lower" ? row.lower : row.upper;
  const ref = claim.side === "lower" ? row.lowerRef : row.upperRef;
  if (ours === null) return { comparison: "not-carried", ours: null, ref: null };
  if (claim.value === ours) return { comparison: "equals", ours, ref };
  // Direction first: a bound on the far side of ours is weaker and compatible even on an exact row
  // (R(4, 5) <= 26 beside R(4, 5) = 25). Only a STRONGER bound beats a range or contradicts an exact value.
  const stronger = claim.side === "lower" ? claim.value > ours : claim.value < ours;
  if (!stronger) return { comparison: "weaker", ours, ref };
  return { comparison: row.exact ? "contradicts" : "beats", ours, ref };
}

// ---------- the constants area ----------

export const CONSTANTS_DIR = join(ROOT, "ledger", "teorth-optimizationproblems", "constants");
export const CONSTANTS_MANIFEST = join(ROOT, "ledger", "teorth-optimizationproblems", "manifest.json");
export const CONSTANTS_QUERY = '(abs:AlphaEvolve OR abs:ThetaEvolve OR abs:"TTT-Discover" OR abs:OpenEvolve)';
export const CONSTANTS_BLIND_TO = [
  "every paper whose abstract does not name AlphaEvolve, ThetaEvolve, TTT-Discover or OpenEvolve, which is most human-written work on these constants (a per-constant query map is the next step, not built)",
  "papers submitted before this run's window start that upstream has not credited yet",
  "results announced anywhere but arXiv (a GitHub repository, a blog, a talk): 1a's smallest listed upper bound cites a repository",
  "a bound on a constant this mirror does not carry, which a reader cannot record as a claim",
  "anything the reader misreads: verdicts are a reading, and this script checks their shape and arithmetic, not their truth",
];

const DEC = "-?\\d+(?:\\.\\d+)?";
const PLAIN_CELL = new RegExp(`^(${DEC})\\s*(\\\\dots|\\\\ldots)?$`);
const TAIL_CELL = new RegExp(`(=|\\\\approx)\\s*(${DEC})\\s*(\\\\dots|\\\\ldots)?$`);
const fracLen = (digits) => (digits.split(".")[1] ?? "").length;
const unitOf = (digits) => 10 ** -fracLen(digits);

// EXACT DECIMALS (Codex r1 on 48b17e2): every comparison is made on the decimal strings, scaled to
// BigInt, never on Number. "1.74999999999999999999" and "1.75" are one double; they are not one bound.
const toDec = (s) => { const neg = s.startsWith("-"); const [i, f = ""] = s.replace(/^-/, "").split("."); return { n: BigInt(`${neg ? "-" : ""}${i}${f}`), scale: f.length }; };
const scaled = (d, scale) => d.n * 10n ** BigInt(scale - d.scale);
const cmpDec = (a, b) => { const s = Math.max(a.scale, b.scale); const x = scaled(a, s), y = scaled(b, s); return x < y ? -1 : x > y ? 1 : 0; };
// |a - b| <= u, exactly
const withinDec = (a, b, u) => { const s = Math.max(a.scale, b.scale, u.scale); const d = scaled(a, s) - scaled(b, s); return (d < 0n ? -d : d) <= scaled(u, s); };

// One bound cell -> { value, half, digits, exact } (digits: the printed decimal; exact: false when the
// printed decimal is a rounding, true only for a bare integer or an "= decimal" identity; half: one unit
// in the last printed place when not exact, else 0), or { unjudged } when the script cannot rank it.
// Never a guess: anything else is unjudged. value and half are Numbers for reading only; comparisons
// use digits.
// approx: the cell printed "\approx" or "\dots", so its bound is the expression, not the decimal, and
// even a claim EQUAL to the printed digits is not shown to be the same bound (Codex r2).
const cellOf = (digits, exact, approx = false) => ({ value: Number(digits), half: exact ? 0 : unitOf(digits), digits, exact, approx });
export function parseBoundCell(raw) {
  const cell = String(raw).trim();
  if (cell.includes("*")) return { unjudged: "unverified" };
  const inner = /^\$[^$]*\$$/.test(cell) ? cell.slice(1, -1).trim() : cell;
  const plain = inner.match(PLAIN_CELL);
  // A decimal with fractional digits is itself a rounding to its last printed place (1b's 0.380868 is
  // 0.380867675827 at more digits; found by the first live run, 2026-10-16), so it carries one unit too.
  // A bare integer is exact.
  if (plain) return cellOf(plain[1], !plain[2] && !plain[1].includes("."), !!plain[2]);
  // A strict or perturbed expression ("< X", "X - \delta", "o(1)") is not the decimal it ends on.
  if (/[<>]|\\[lg]eq?\b|\\[lg]t\b|\\delta|\\epsilon|\\varepsilon|o\(/.test(inner)) return { unjudged: "symbolic" };
  const tail = inner.match(TAIL_CELL);
  if (tail) return cellOf(tail[2], tail[1] === "=" && !tail[3], tail[1] !== "=" || !!tail[3]);
  return { unjudged: "symbolic" };
}

const firstCell = (line) => line.replace(/^\|/, "").split(/(?<!\\)\|/)[0];

// id -> { title, upper, lower }, each side { value, half } for its best row, { unjudged } when any row
// on it cannot be ranked, or null when the file has no such table. Same section and row rules as
// extract-pins.mjs (HTML comments dropped, header and separator lines skipped).
export function parseConstant(body) {
  const clean = body.replace(/<!--[\s\S]*?-->/g, "");
  const title = clean.match(/^# (.+)$/m)?.[1]?.trim() ?? null;
  const out = { title };
  for (const [side, header] of [["upper", "Known upper bounds"], ["lower", "Known lower bounds"]]) {
    const m = clean.match(new RegExp(`^## ${header}\\s*$([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, "m"));
    const lines = m ? m[1].split("\n").map((l) => l.trim()).filter((l) => l.startsWith("|")) : [];
    const isSep = (l) => l.replace(/^\|/, "").replace(/\|$/, "").split("|").every((c) => /^[-: ]*$/.test(c));
    const rows = lines.slice(1).filter((l) => !isSep(l));
    if (!rows.length) { out[side] = null; continue; }
    let best = null;
    for (const r of rows) {
      const p = parseBoundCell(firstCell(r));
      if (p.unjudged) { best = { unjudged: p.unjudged }; break; }
      const c = best ? cmpDec(toDec(p.digits), toDec(best.digits)) : 0;
      // On a tie the tighter print wins (exact, then more digits), so row order cannot widen the interval (Codex r2).
      const tighter = best && c === 0 && (p.exact && !best.exact || p.exact === best.exact && fracLen(p.digits) > fracLen(best.digits));
      if (!best || (side === "upper" ? c < 0 : c > 0) || tighter) best = p;
    }
    out[side] = best;
  }
  return out;
}

export function constantsShown(dir = CONSTANTS_DIR) {
  const shown = new Map();
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".md")).sort()) shown.set(f.slice(0, -3), parseConstant(readFileSync(join(dir, f), "utf8")));
  return shown;
}

// equals | weaker | beats | within-precision | unjudged
// THE RULE (changed shape after Codex r1, the second rounding defect in one day): a shown value that is
// not exact is the interval [printed - one unit, printed + one unit]. A claim is EQUAL only when its
// decimal equals the printed one exactly; anywhere else inside the interval, on EITHER side, it is
// WITHIN-PRECISION (to read by hand), because the true value may sit on either side of a rounding (5b's
// 4/7 ~ 0.5714 is below 4/7, so 0.57142 is stronger though it exceeds the print). Only a claim outside
// the interval is called BEATS or WEAKER.
export function compareConstant(shown, claim) {
  const row = shown.get(claim.constant);
  const s = row ? row[claim.side] : null;
  // No table on that side (none in the mirror today) is read by hand like an unrankable one, so a
  // claim never drops out of the printed counts.
  if (!s || s.unjudged) return { comparison: "unjudged" };
  const v = toDec(claim.value);
  const p = toDec(s.digits);
  const c = cmpDec(v, p);
  // A plain printed decimal IS upstream's stated bound, so equal digits are the same bound. A print after
  // "\approx" or "\dots" stands for an expression: equal digits there are read by hand (Codex r2, 5b's
  // 4/7 ~ 0.5714: a paper stating C <= 0.5714 is below 4/7).
  // A STRICT claim ("<" or ">") at the shown value is stronger than it (27b: "< 12" means at most 11 for an
  // integer constant); it is read by hand rather than ranked (Codex r3, I1).
  if (c === 0) return { comparison: s.approx || claim.relation === "<" || claim.relation === ">" ? "within-precision" : "equals" };
  const unit = s.exact ? { n: 0n, scale: 0 } : { n: 1n, scale: fracLen(s.digits) };
  if (withinDec(v, p, unit)) return { comparison: "within-precision" };
  const stronger = claim.side === "lower" ? c > 0 : c < 0;
  return { comparison: stronger ? "beats" : "weaker" };
}

// The window's end is the UTC date at fetch time: arXiv's submittedDate is UTC, so an end built from
// the Mountain Time date drops everything submitted after UTC midnight on a Denver evening (Codex r1).
export const windowEnd = (now = new Date()) => now.toISOString().slice(0, 10);

// ---------- the fetch ----------

const unescapeXml = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? unescapeXml(m[1]).replace(/\s+/g, " ").trim() : null;
};

// Returns { total, entries } or throws on a feed it cannot read. total is null when the feed does not
// state it, which the caller treats as unreadable, never as zero.
export function parseFeed(xml) {
  if (typeof xml !== "string" || !xml.includes("<feed")) throw new Error("not an Atom feed");
  const t = xml.match(/<opensearch:totalResults[^>]*>\s*(\d+)\s*<\/opensearch:totalResults>/);
  const total = t ? Number(t[1]) : null;
  const entries = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1];
    const idUrl = tag(e, "id");
    const idm = idUrl && idUrl.match(/arxiv\.org\/abs\/(.+?)v(\d+)$/);
    if (!idm) throw new Error(`an entry carries an id this parser cannot read: ${JSON.stringify(idUrl)}`);
    const categories = [...e.matchAll(/<category[^>]*term="([^"]+)"/g)].map((c) => c[1]);
    entries.push({
      id: idm[1], version: Number(idm[2]),
      title: tag(e, "title"), published: tag(e, "published"), updated: tag(e, "updated"),
      categories, abstract: tag(e, "summary"),
    });
  }
  return { total, entries };
}

const yyyymmdd = (iso) => iso.replace(/-/g, "");
export function queryUrl(from, to, start, query = QUERY) {
  const q = `${query} AND submittedDate:[${yyyymmdd(from)}0000 TO ${yyyymmdd(to)}2359]`;
  return `${API}?search_query=${encodeURIComponent(q)}&start=${start}&max_results=${PAGE}&sortBy=submittedDate&sortOrder=ascending`;
}

// Pages through the window. Refuses (throws) a total it cannot read, a total past MAX_PAPERS, and a
// fetch whose unique ids do not reconcile with the total the API stated.
export async function fetchWindow(from, to, { fetchImpl = fetch, pause = () => new Promise((r) => setTimeout(r, 3100)), query = QUERY } = {}) {
  const byId = new Map();
  let total = null;
  for (let start = 0; ; start += PAGE) {
    if (start > 0) await pause(); // arXiv asks for three seconds between calls
    let res;
    try {
      res = await fetchImpl(queryUrl(from, to, start, query), { headers: { "user-agent": "bounds-ledger arxiv-watch (+https://github.com/u00dxk2/bounds-ledger)" } });
    } catch {
      throw Object.assign(new Error("arXiv API could not be reached (network failure)"), { unreachable: true });
    }
    if (!res.ok) throw Object.assign(new Error(`arXiv API HTTP ${res.status}`), { unreachable: true });
    let body;
    try {
      body = await res.text();
    } catch {
      throw Object.assign(new Error("arXiv API response could not be read (network failure)"), { unreachable: true });
    }
    const page = parseFeed(body);
    if (page.total === null) throw new Error("the feed states no totalResults, so completeness cannot be judged");
    if (total === null) total = page.total;
    else if (page.total !== total) throw new Error(`totalResults moved between pages (${total} then ${page.total})`);
    if (total > MAX_PAPERS) throw new Error(`${total} papers in the window exceeds the ${MAX_PAPERS} this watcher will page through`);
    for (const e of page.entries) byId.set(e.id, e);
    if (page.entries.length === 0 || start + PAGE >= total) break;
  }
  if (byId.size !== total) throw new Error(`fetched ${byId.size} unique paper(s) but the API stated ${total}`);
  return { total, papers: [...byId.values()] };
}

// ---------- the check ----------

// Judges a verdicts document against the fetched papers. Returns { code, lines, tally }.
// `expect` ({ query, revision, from }) is compared with the query, revision and window that papers.json
// RECORDS; a mismatch is refused (Codex r1). That checks recorded fields, not which query really produced
// the file. null marks a CONTROL set, which makes no coverage claim and says so.
// THE OUTPUT RULE (changed shape after Codex r1 and r2 both found input text reaching stdout): every
// line judge() returns is fixed text plus integers the script computed, the ledger's own revision and
// revision date, and ONE value taken from papers.json, its window end, printed only after it validated as
// a date equal to the UTC date of the file's fetchedAt. Since 2026-10-31 a coverage line may also carry the
// caller's --from date and the mirror's fetch date, each printed only after it validated as a real date
// (Codex r3 on the --from work: this comment had said nothing but the above could be printed). No other
// string from papers.json or verdicts.json is interpolated, so no paper id, pair, quote or claimed value is printed. The selftest checks every
// line it emits against an exact shape (OUTPUT_SHAPES) and, for known fixtures, the exact expected lines,
// so a value substituted into a number slot is caught too (Codex r3). Shapes replaced the r2-era search
// for forbidden content, which a pattern list can miss; they check syntax, the exact lines check values.
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// THE --from START (constants area only, 2026-10-31; W-17's gap). The constants window opens at the mirror's
// fetch date, so a resnap starts a new window and the days between two runs can go unsearched (2026-10-17 to
// 2026-10-27 did). --from moves the start EARLIER, never later: a later start would search less than the
// default and hide that it did. --check must be given the same --from, and refuses a papers.json whose start
// differs, so a run is judged against the window its caller says it searched. A missing value is refused,
// never read as "no flag" (argValue returns null for both).
// A real calendar date written YYYY-MM-DD, and nothing else (not null, not a number, not 2026-02-30).
export const isRealDate = (s) => {
  if (typeof s !== "string" || !ISO_DATE.test(s)) return false;
  const t = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === s;
};

export function resolveFrom(arg, mirrorFrom) {
  if (arg === null || arg === undefined) return { from: mirrorFrom };
  if (!isRealDate(arg)) return { error: "--from takes a real date written YYYY-MM-DD" };
  if (arg > mirrorFrom) return { error: "--from may only start the window earlier than the mirror's fetch date, never later" };
  return { from: arg };
}

// Every line judge() may return, exactly: {N} is a script-computed integer, {D} a validated date.
export const OUTPUT_SHAPES = [
  "REFUSED — papers.json holds no papers array",
  "REFUSED — papers.json holds {N} paper(s), which is not the integer total it records",
  "REFUSED — papers.json was fetched with a different query than this watcher's",
  "REFUSED — papers.json was fetched against a different survey revision than the ledger mirrors",
  "REFUSED — papers.json's window does not start at the mirrored revision's date",
  "REFUSED — papers.json's window end is not a date on or after its start",
  "REFUSED — papers.json's window end is not the UTC date of its own fetchedAt",
  "REFUSED — a fetched paper lacks a string id or a positive integer version",
  "REFUSED — papers.json lists {N} paper(s) but only {N} distinct id(s)",
  "REFUSED — verdicts.json holds no papers array",
  "REFUSED — verdict #{N} names a paper this run did not fetch",
  "REFUSED — verdict #{N} is a second verdict for one paper (more than one verdict)",
  "REFUSED — verdict #{N} read a different version than the fetch listed",
  "REFUSED — verdict #{N}: its class is not one of bears / unrelated",
  "REFUSED — verdict #{N}: no claims array (write [] for none)",
  "REFUSED — verdict #{N}: class unrelated but claim(s) recorded",
  'REFUSED — verdict #{N}: class bears with no claims needs a one-line "why"',
  'REFUSED — verdict #{N}: "incomplete" must say why the reading could not be finished',
  "REFUSED — verdict #{N}: a claim is malformed (positive integers k, l, value; side lower or upper)",
  "REFUSED — verdict #{N}: a claim carries no quoted line",
  "REFUSED — verdict #{N}: a claim's quoted line does not contain the claimed value",
  "REFUSED — {N} of {N} fetched paper(s) have no verdict, so this run is NOT complete",
  "REFUSED — {N} reading(s) are marked incomplete (a source that could not be read), so this run is NOT complete",
  "coverage: this watcher's query · submitted {D} to {D} (UTC dates) · survey revision {N}",
  "CONTROL set: not a window run, so this makes no coverage claim",
  "papers fetched: {N} · verdicts: {N} · every fetched id has exactly one verdict",
  "  claims-a-better-bound: {N}",
  "  mentions-only: {N}",
  "  unrelated: {N}",
  "parts reconcile: {N} + {N} + {N} = {N}",
  "candidate bound(s) beating or contradicting a value we show: {N} (details stay in verdicts.json, never printed)",
  "stated bounds EQUAL to a value we show: {N} · WEAKER than it: {N}",
  "stated bounds on rows this table does not carry: {N}",
  // the constants area (--area constants)
  "REFUSED — papers.json was fetched against a different mirror than the ledger holds",
  "REFUSED — papers.json's window does not start at the mirror's fetch date",
  "REFUSED — papers.json's window does not start at the --from date given to --check",
  "REFUSED — the expected window start is not a real date on or before the population's own start date",
  "REFUSED — verdict #{N}: a claim is malformed (a constant id this mirror carries, side lower or upper, a decimal value written as a string, a relation matching the side)",
  "RESULT: UNREADABLE — papers.json does not exist in the --out directory (exit 2)",
  "RESULT: UNREADABLE — verdicts.json does not exist in the --out directory (exit 2)",
  "RESULT: UNREADABLE — papers.json is not valid JSON (exit 2)",
  "RESULT: UNREADABLE — verdicts.json is not valid JSON (exit 2)",
  "coverage: this watcher's constants query · submitted {D} to {D} (UTC dates), from the mirror's fetch date",
  "coverage: this watcher's constants query · submitted {D} to {D} (UTC dates), from a --from start before the mirror's fetch date ({D})",
  "stated bounds on sides this script cannot rank (an unverified or symbolic row): {N} (to read by hand)",
  "stated bounds within the printed precision of a value we show: {N} (to read by hand)",
];
const SHAPE_RES = OUTPUT_SHAPES.map((s) => new RegExp("^" + s.split(/(\{N\}|\{D\})/).map((p) => (p === "{N}" ? "\\d+" : p === "{D}" ? "\\d{4}-\\d{2}-\\d{2}" : p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("") + "$"));
export const isShapedLine = (line) => SHAPE_RES.some((re) => re.test(line));

const positiveInt = (n) => Number.isSafeInteger(n) && n >= 1;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const DECIMAL_STRING = new RegExp(`^${DEC}$`);
export const numberTokens = (text) => (String(text).match(/[-\u2212]?\d+(?:(?:\.|,|\{,\}|\\,|\\ |\u2009|\u202f)\d+)*/g) ?? []).map((t) => t.replace(/^\u2212/, "-"));

// What differs between the two areas inside judge(): the refusal wording for a mismatched population,
// the claim's shape, the comparison, and the coverage line. Everything else is shared.
export const AREAS = {
  ramsey: {
    revisionRefusal: "papers.json was fetched against a different survey revision than the ledger mirrors",
    startRefusal: "papers.json's window does not start at the mirrored revision's date",
    malformed: "a claim is malformed (positive integers k, l, value; side lower or upper)",
    validClaim: (c) => [c.k, c.l, c.value].every(positiveInt) && ["lower", "upper"].includes(c.side),
    quoteHas: (quote, value) => new RegExp(`(^|[^0-9])${value}([^0-9]|$)`).test(quote),
    compare: (shown, c) => compare(shown, c),
    coverage: (expect, to) => `coverage: this watcher's query · submitted ${expect.from} to ${to} (UTC dates) · survey revision ${expect.revision}`,
  },
  constants: {
    revisionRefusal: "papers.json was fetched against a different mirror than the ledger holds",
    startRefusal: "papers.json's window does not start at the mirror's fetch date",
    fromRefusal: "papers.json's window does not start at the --from date given to --check",
    malformed: "a claim is malformed (a constant id this mirror carries, side lower or upper, a decimal value written as a string, a relation matching the side)",
    // relation is REQUIRED (Codex r3, I1): <= or < for an upper bound, >= or > for a lower one.
    validClaim: (c, shown) => !!c && typeof c.constant === "string" && shown.has(c.constant) && ["lower", "upper"].includes(c.side) && typeof c.value === "string" && DECIMAL_STRING.test(c.value)
      && (c.side === "upper" ? ["<=", "<"] : [">=", ">"]).includes(c.relation),
    // A STATED RULE, not a matcher (changed shape after Codex r1 and r2 both beat the token regex): the
    // quote is split into whole number tokens, a sign then digits joined by ".", ",", "{,}", "\,", "\ " or
    // a thin space, so "1.50\,286" and "1{,}5" are ONE token each. The value must equal a token exactly
    // (a unicode minus read as "-"). Anything else is refused, and the reader appends "[= value]".
    quoteHas: (quote, value) => numberTokens(quote).includes(value),
    compare: (shown, c) => compareConstant(shown, c),
    // The start is named for what it is: the mirror's fetch date, or a --from start before it (2026-10-31).
    coverage: (expect, to) => (fromMoved(expect)
      ? `coverage: this watcher's constants query · submitted ${expect.from} to ${to} (UTC dates), from a --from start before the mirror's fetch date (${expect.mirrorFrom})`
      : `coverage: this watcher's constants query · submitted ${expect.from} to ${to} (UTC dates), from the mirror's fetch date`),
  },
};

// True when the caller's expected start is a --from date, not the population's own start date.
const fromMoved = (expect) => typeof expect?.mirrorFrom === "string" && expect.from !== expect.mirrorFrom;

export function judge(papersDoc, verdictsDoc, shown, expect = null, areaName = "ramsey") {
  const area = AREAS[areaName];
  const refuse = (why) => ({ code: 3, lines: [`REFUSED — ${why}`], tally: null });
  const papers = Array.isArray(papersDoc?.papers) ? papersDoc.papers : null;
  if (!papers) return refuse("papers.json holds no papers array");
  if (!Number.isSafeInteger(papersDoc.total) || papers.length !== papersDoc.total) return refuse(`papers.json holds ${papers.length} paper(s), which is not the integer total it records`);
  let windowTo = null;
  // judge() reads its expectation ONCE, into a plain copy, and every check and every printed line below uses
  // only that copy (Codex r3: a getter returned one date to the check and another to the coverage line). So the
  // rule below is a statement about the copy, which is what gets printed.
  if (expect) expect = { query: expect.query, revision: expect.revision, from: expect.from, mirrorFrom: expect.mirrorFrom };
  if (expect) {
    if (papersDoc.query !== expect.query) return refuse("papers.json was fetched with a different query than this watcher's");
    if (papersDoc.revision !== expect.revision) return refuse(area.revisionRefusal);
    // The judgement boundary holds the --from invariant itself, as ONE stated rule (Codex r1 #3, #4; r2 found
    // the first version routed through resolveFrom, whose null-means-default let a missing start through, so
    // the shape changed rather than gaining a clause): expect.from is ALWAYS a real date string, and when the
    // population's own start is given, it is a real date too and expect.from is not after it. Checked before
    // either date is interpolated; anything else is refused.
    if (!isRealDate(expect.from) || (expect.mirrorFrom !== undefined && (!isRealDate(expect.mirrorFrom) || expect.from > expect.mirrorFrom))) return refuse("the expected window start is not a real date on or before the population's own start date");
    if (fromMoved(expect) && !area.fromRefusal) return refuse(area.startRefusal);
    if (papersDoc.window?.from !== expect.from) return refuse(fromMoved(expect) ? area.fromRefusal : area.startRefusal);
    const fetchedAt = new Date(papersDoc.fetchedAt);
    const to = papersDoc.window?.to;
    if (typeof to !== "string" || !ISO_DATE.test(to) || to < expect.from) return refuse("papers.json's window end is not a date on or after its start");
    if (Number.isNaN(fetchedAt.getTime()) || windowEnd(fetchedAt) !== to) return refuse("papers.json's window end is not the UTC date of its own fetchedAt");
    windowTo = to;
  }
  if (!papers.every((p) => typeof p?.id === "string" && p.id && Number.isSafeInteger(p.version) && p.version >= 1)) return refuse("a fetched paper lacks a string id or a positive integer version");
  const fetched = new Map(papers.map((p) => [p.id, p]));
  if (fetched.size !== papers.length) return refuse(`papers.json lists ${papers.length} paper(s) but only ${fetched.size} distinct id(s)`);
  const verdicts = Array.isArray(verdictsDoc?.papers) ? verdictsDoc.papers : null;
  if (!verdicts) return refuse("verdicts.json holds no papers array");

  const seen = new Set();
  const tally = Object.fromEntries(VERDICTS.map((v) => [v, 0]));
  let candidates = 0;
  let notCarried = 0;
  let equals = 0;
  let weaker = 0;
  let incomplete = 0;
  let unjudged = 0;
  let withinPrecision = 0;
  for (const [i, v] of verdicts.entries()) {
    const at = `verdict #${i + 1}`;
    const p = fetched.get(v?.id);
    if (!p) return refuse(`${at} names a paper this run did not fetch`);
    if (seen.has(v.id)) return refuse(`${at} is a second verdict for one paper (more than one verdict)`);
    seen.add(v.id);
    if (v.version !== p.version) return refuse(`${at} read a different version than the fetch listed`);
    if (!CLASSES.includes(v.class)) return refuse(`${at}: its class is not one of ${CLASSES.join(" / ")}`);
    const claims = Array.isArray(v.claims) ? v.claims : null;
    if (!claims) return refuse(`${at}: no claims array (write [] for none)`);
    if (v.class === "unrelated" && claims.length) return refuse(`${at}: class unrelated but claim(s) recorded`);
    if (v.class === "bears" && !claims.length && !(typeof v.why === "string" && v.why.trim())) return refuse(`${at}: class bears with no claims needs a one-line "why"`);
    if (v.incomplete !== undefined) {
      if (typeof v.incomplete !== "string" || !v.incomplete.trim()) return refuse(`${at}: "incomplete" must say why the reading could not be finished`);
      incomplete++;
    }
    let beats = false;
    for (const c of claims) {
      if (!area.validClaim(c, shown)) return refuse(`${at}: ${area.malformed}`);
      if (typeof c.quote !== "string" || !c.quote.trim()) return refuse(`${at}: a claim carries no quoted line`);
      if (!area.quoteHas(c.quote, c.value)) return refuse(`${at}: a claim's quoted line does not contain the claimed value`);
      const r = area.compare(shown, c);
      if (r.comparison === "not-carried") notCarried++;
      if (r.comparison === "unjudged") unjudged++;
      if (r.comparison === "within-precision") withinPrecision++;
      if (r.comparison === "equals") equals++;
      if (r.comparison === "weaker") weaker++;
      if (r.comparison === "beats" || r.comparison === "contradicts") { beats = true; candidates++; }
    }
    tally[v.class === "unrelated" ? "unrelated" : beats ? "claims-a-better-bound" : "mentions-only"]++;
  }
  const missing = papers.filter((p) => !seen.has(p.id)).length;
  if (missing) return refuse(`${missing} of ${papers.length} fetched paper(s) have no verdict, so this run is NOT complete`);
  if (incomplete) return refuse(`${incomplete} reading(s) are marked incomplete (a source that could not be read), so this run is NOT complete`);
  // With ids distinct, every verdict naming a distinct fetched id and none missing, the tally sums to the
  // fetch by construction; it is printed as the reconcile line, not re-checked by a guard that could never fire.
  const sum = VERDICTS.reduce((s, k) => s + tally[k], 0);
  const lines = [
    expect ? area.coverage(expect, windowTo) : "CONTROL set: not a window run, so this makes no coverage claim",
    `papers fetched: ${papers.length} · verdicts: ${verdicts.length} · every fetched id has exactly one verdict`,
    ...VERDICTS.map((k) => `  ${k}: ${tally[k]}`),
    `parts reconcile: ${VERDICTS.map((k) => tally[k]).join(" + ")} = ${sum}`,
    `candidate bound(s) beating or contradicting a value we show: ${candidates} (details stay in verdicts.json, never printed)`,
    `stated bounds EQUAL to a value we show: ${equals} · WEAKER than it: ${weaker}`,
    ...(areaName === "constants"
      ? [
          `stated bounds on sides this script cannot rank (an unverified or symbolic row): ${unjudged} (to read by hand)`,
          `stated bounds within the printed precision of a value we show: ${withinPrecision} (to read by hand)`,
        ]
      : [`stated bounds on rows this table does not carry: ${notCarried}`]),
  ];
  const toHand = unjudged + withinPrecision;
  return { code: candidates || toHand ? 1 : 0, lines, tally, equals, weaker, candidates, notCarried, unjudged, withinPrecision };
}

// ---------- main ----------

function argValue(args, flag) {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : null;
}

// The population each area's run is tied to: the query, the revision papers.json must record, and the
// window start. Ramsey's are the survey revision and its date; the constants' are the mirror's upstream
// sha and the UTC date of its fetchedAt (manifest.json).
function population(areaName) {
  if (areaName === "constants") {
    const m = JSON.parse(readFileSync(CONSTANTS_MANIFEST, "utf8"));
    const mirrorFrom = m.fetchedAt.slice(0, 10);
    return { query: CONSTANTS_QUERY, revision: m.sha, from: mirrorFrom, blindTo: CONSTANTS_BLIND_TO, shown: () => constantsShown(),
      describe: (from, to) => (from === mirrorFrom
        ? `window: submitted ${from} to ${to}, UTC dates (from the mirror's fetch date in ledger/teorth-optimizationproblems/manifest.json)`
        : `window: submitted ${from} to ${to}, UTC dates (start set by --from, earlier than the mirror's fetch date ${mirrorFrom} in ledger/teorth-optimizationproblems/manifest.json)`),
      out: () => join(defaultOut(), "constants") };
  }
  const doc = JSON.parse(readFileSync(LEDGER, "utf8"));
  return { query: QUERY, revision: doc.source.revision, from: doc.source.revisionDate, blindTo: BLIND_TO, shown: () => shownValues(doc),
    describe: (from, to) => `window: submitted ${from} to ${to}, UTC dates (from revision ${doc.source.revision} of the survey, its revisionDate in the ledger)`,
    out: defaultOut };
}

async function main(args) {
  if (args[0] === "--selftest") return selftest();
  const areaName = argValue(args, "--area") ?? "ramsey";
  if (!AREAS[areaName]) { console.error(`usage: --area takes ${Object.keys(AREAS).join(" or ")}`); return 2; }
  const pop = population(areaName);
  const out = argValue(args, "--out") ?? pop.out();
  // --from (constants only): resolved once, so --fetch and --check apply the same rule.
  let resolved = { from: pop.from };
  if (args.includes("--from")) {
    if (areaName !== "constants") { console.error("usage: --from applies to --area constants only"); return 2; }
    // Codex r1 #1 and #2: one --from only (argValue reads the first), and never beside --control, which
    // judges with no window and would print COMPLETE for a start nobody checked.
    if (args.filter((a) => a === "--from").length > 1) { console.error("usage: --from may be given once"); return 2; }
    if (args.includes("--control")) { console.error("usage: --from cannot be combined with --control, which checks no window"); return 2; }
    resolved = resolveFrom(argValue(args, "--from") ?? "", pop.from);
    if (resolved.error) { console.error(`usage: ${resolved.error}`); return 2; }
  }

  if (args[0] === "--fetch") {
    const from = resolved.from;
    // ONE timestamp for both the window end and fetchedAt: a fetch that crosses UTC midnight would
    // otherwise record two dates, and --check would refuse its own file (Codex r3).
    const startedAt = new Date();
    const to = windowEnd(startedAt);
    console.log(pop.describe(from, to));
    console.log(`query: ${pop.query}`);
    console.log(`blindTo: ${pop.blindTo.join("; ")}`);
    let got;
    try {
      got = await fetchWindow(from, to, { query: pop.query });
    } catch (err) {
      console.log(`RESULT: ${err.unreachable ? "UNREACHABLE" : "REFUSED"} — ${err.message} (exit ${err.unreachable ? 2 : 3})`);
      return err.unreachable ? 2 : 3;
    }
    mkdirSync(out, { recursive: true });
    const file = join(out, "papers.json");
    writeFileSync(file, JSON.stringify({ fetchedAt: startedAt.toISOString(), window: { from, to, dates: "UTC" }, query: pop.query, revision: pop.revision, total: got.total, papers: got.papers }, null, 2) + "\n");
    // The constants a reader may name, by id and title (upstream's own titles; no values, so a reader
    // is never told what we show).
    if (areaName === "constants") writeFileSync(join(out, "constants.json"), JSON.stringify([...pop.shown()].map(([id, c]) => ({ id, title: c.title })), null, 2) + "\n");
    // The constants area names a fixed label, never the --out path (Codex r4, I4); Ramsey as at the merge-base.
    console.log(`RESULT: FETCHED — ${got.total} paper(s), every one listed in ${areaName === "constants" ? "papers.json in the --out directory" : file} (exit 0)`);
    return 0;
  }

  if (args[0] === "--check") {
    const pf = join(out, "papers.json");
    const vf = join(out, "verdicts.json");
    // The constants area prints a fixed file LABEL, never the path: --out is caller text and could carry
    // a paper id or a value (Codex r3, I4). The Ramsey lines keep the paths they printed at the merge-base.
    const label = (f) => (areaName === "constants" ? `${f === pf ? "papers.json" : "verdicts.json"}` : f);
    const where = areaName === "constants" ? " in the --out directory" : "";
    for (const f of [pf, vf]) if (!existsSync(f)) { console.log(`RESULT: UNREADABLE — ${label(f)} does not exist${where} (exit 2)`); return 2; }
    // A JSON.parse error message can quote the file's text, so an unparsable file gets a fixed line.
    const parsed = [];
    for (const f of [pf, vf]) {
      try { parsed.push(JSON.parse(readFileSync(f, "utf8"))); } catch { console.log(`RESULT: UNREADABLE — ${label(f)} is not valid JSON (exit 2)`); return 2; }
    }
    const expect = args.includes("--control") ? null : { query: pop.query, revision: pop.revision, from: resolved.from, mirrorFrom: pop.from };
    const r = judge(parsed[0], parsed[1], pop.shown(), expect, areaName);
    for (const line of r.lines) console.log(line);
    if (r.code === 3) { console.log("RESULT: REFUSED (exit 3)"); return 3; }
    if (areaName === "constants" && r.code === 1) console.log("RESULT: COMPLETE — candidates, or bounds the script cannot rank, to verify by reading the paper (exit 1)");
    else console.log(r.code === 1 ? "RESULT: COMPLETE — candidates to verify by reading the paper (exit 1)" : "RESULT: COMPLETE — no candidate (exit 0)");
    return r.code;
  }

  console.error("usage: node scripts/arxiv-watch.mjs --fetch | --check [--control] [--out <dir>] | --selftest, each with [--area ramsey | constants]; --area constants also takes [--from YYYY-MM-DD] on --fetch and --check");
  return 2;
}

// ---------- selftest (KP-78: each refusal fires, and stays silent on the legal case) ----------

function selftest() {
  const doc = JSON.parse(readFileSync(LEDGER, "utf8"));
  const shown = shownValues(doc);
  let failed = 0;
  const check = (label, ok) => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}`); };

  // The comparison is computed from the committed table, both directions.
  check("R(5, 5) <= 46 EQUALS the shown upper bound, credited to AnM4 (positive control)", (() => { const r = compare(shown, { k: 5, l: 5, side: "upper", value: 46 }); return r.comparison === "equals" && r.ours === 46 && r.ref === "AnM4"; })());
  check("R(5, 5) <= 45 BEATS the shown upper bound", compare(shown, { k: 5, l: 5, side: "upper", value: 45 }).comparison === "beats");
  check("R(4, 6) <= 40 EQUALS Table Ib's upper bound (Table Ia prints 41; the page shows both)", (() => { const r = compare(shown, { k: 4, l: 6, side: "upper", value: 40 }); return r.comparison === "equals" && r.ours === 40 && r.ref === "Table Ib"; })());
  check("R(7, 10) <= 2200 is WEAKER than Table Ib's 2119, though it would beat Table Ia's 2826", compare(shown, { k: 7, l: 10, side: "upper", value: 2200 }).comparison === "weaker");
  check("R(5, 5) >= 44 BEATS the shown lower bound", compare(shown, { k: 5, l: 5, side: "lower", value: 44 }).comparison === "beats");
  check("R(5, 5) >= 42 is WEAKER than the shown lower bound", compare(shown, { k: 5, l: 5, side: "lower", value: 42 }).comparison === "weaker");
  check("R(6, 4) is read as R(4, 6) (symmetric key)", compare(shown, { k: 6, l: 4, side: "upper", value: 40 }).comparison === "equals");
  check("R(4, 5) <= 24 CONTRADICTS the exact value 25", compare(shown, { k: 4, l: 5, side: "upper", value: 24 }).comparison === "contradicts");
  check("R(4, 5) >= 26 CONTRADICTS the exact value 25", compare(shown, { k: 4, l: 5, side: "lower", value: 26 }).comparison === "contradicts");
  check("R(4, 5) <= 26 is WEAKER than the exact value 25, never a contradiction", compare(shown, { k: 4, l: 5, side: "upper", value: 26 }).comparison === "weaker");
  check("R(4, 5) >= 24 is WEAKER than the exact value 25, never a contradiction", compare(shown, { k: 4, l: 5, side: "lower", value: 24 }).comparison === "weaker");
  check("the window ends on the UTC date: 05:22Z on 10-16 is 10-16, though it is still 10-15 in Denver", windowEnd(new Date("2026-10-16T05:22:16Z")) === "2026-10-16");
  check("R(3, 16) is NOT CARRIED (outside the table)", compare(shown, { k: 3, l: 16, side: "lower", value: 80 }).comparison === "not-carried");

  // The feed parser: two entries, a stated total, ids with versions.
  const entry = (id, v, title, cats) => `<entry><id>http://arxiv.org/abs/${id}v${v}</id><published>2026-05-01T00:00:00Z</published><updated>2026-05-02T00:00:00Z</updated><title>${title}</title><summary>An abstract &amp; more.</summary>${cats.map((c) => `<category term="${c}"/>`).join("")}</entry>`;
  const feed = (total, entries) => `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">${total === null ? "" : `<opensearch:totalResults xmlns:opensearch="http://a9.com/-/spec/opensearch/1.1/">${total}</opensearch:totalResults>`}${entries.join("")}</feed>`;
  const two = feed(2, [entry("2605.00001", 1, "Upper bounds on small Ramsey numbers", ["math.CO"]), entry("2605.00002", 3, "Canonical Ramsey for simplices", ["math.CO", "math.MG"])]);
  const parsed = parseFeed(two);
  check("parseFeed reads the total, two ids, their versions and categories", parsed.total === 2 && parsed.entries.length === 2 && parsed.entries[1].version === 3 && parsed.entries[1].categories.includes("math.MG") && parsed.entries[0].abstract === "An abstract & more.");
  check("parseFeed reports a MISSING total as null, never 0", parseFeed(feed(null, [])).total === null);
  let threw = false; try { parseFeed("<html>rate limited</html>"); } catch { threw = true; }
  check("parseFeed refuses a body that is not a feed", threw);

  // The judge: the legal case, then each refusal.
  const papersDoc = { total: 3, papers: [{ id: "2409.15709", version: 2 }, { id: "2605.00001", version: 1 }, { id: "2605.00002", version: 3 }] };
  const good = { papers: [
    { id: "2409.15709", version: 2, class: "bears", claims: [{ k: 5, l: 5, side: "upper", value: 46, quote: "We prove that R(5,5) ≤ 46." }] },
    { id: "2605.00001", version: 1, class: "bears", claims: [{ k: 4, l: 6, side: "upper", value: 39, quote: "we show R(4,6) <= 39" }] },
    { id: "2605.00002", version: 3, class: "unrelated", claims: [] },
  ] };
  const g = judge(papersDoc, good, shown);
  check("judge: a complete run tallies 1 better / 1 mentions-only / 1 unrelated, exit 1 for the one candidate", g.code === 1 && g.tally["claims-a-better-bound"] === 1 && g.tally["mentions-only"] === 1 && g.tally.unrelated === 1);
  check("judge: the positive control (credited paper, value equal to ours) is mentions-only, counted as one EQUAL claim, not a candidate", (() => { const r = judge({ total: 1, papers: [papersDoc.papers[0]] }, { papers: [good.papers[0]] }, shown); return r.code === 0 && r.tally["mentions-only"] === 1 && r.equals === 1 && r.candidates === 0; })());
  check("judge: the no-bound fixture is classed unrelated", (() => { const r = judge({ total: 1, papers: [papersDoc.papers[2]] }, { papers: [good.papers[2]] }, shown); return r.code === 0 && r.tally.unrelated === 1; })());
  const without = (i) => ({ papers: good.papers.filter((_, j) => j !== i) });
  const edit = (i, patch) => ({ papers: good.papers.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  // Each refusal must fire for ITS OWN reason: a mutation that disables one guard must not be masked
  // by a different guard refusing the same input (found by red-arming, 2026-10-15).
  const refusals = [
    ["a fetched paper with no verdict", papersDoc, without(2), "have no verdict"],
    ["a verdict for a paper the run did not fetch", papersDoc, { papers: [...good.papers, { id: "9999.99999", version: 1, class: "unrelated", claims: [] }] }, "did not fetch"],
    ["two verdicts for one paper", papersDoc, { papers: [...good.papers, good.papers[2]] }, "more than one verdict"],
    ["a verdict read on a different version", papersDoc, edit(0, { version: 1 }), "read a different version"],
    ["a reading marked incomplete", papersDoc, edit(1, { incomplete: "the PDF would not open" }), "marked incomplete"],
    ["an empty incomplete note", papersDoc, edit(1, { incomplete: " " }), "must say why"],
    ["a claim with a non-positive index", papersDoc, edit(1, { claims: [{ k: -4, l: 6, side: "upper", value: 39, quote: "R(4,6) <= 39" }] }), "malformed"],
    ["papers.json listing one id twice", { total: 3, papers: [papersDoc.papers[0], papersDoc.papers[0], papersDoc.papers[2]] }, good, "distinct id"],
    ["papers.json with a paper missing its version", { total: 3, papers: [{ id: "2409.15709" }, papersDoc.papers[1], papersDoc.papers[2]] }, good, "positive integer version"],
    ["a class outside bears / unrelated", papersDoc, edit(2, { class: "maybe" }), "is not one of"],
    ["an unrelated paper carrying a claim", papersDoc, edit(2, { claims: good.papers[0].claims }), "class unrelated but"],
    ["a bears paper with no claims and no why", papersDoc, edit(0, { claims: [] }), "needs a one-line"],
    ["a claim with no quoted line", papersDoc, edit(1, { claims: [{ k: 4, l: 6, side: "upper", value: 40, quote: " " }] }), "no quoted line"],
    ["a quote that does not contain the claimed value", papersDoc, edit(1, { claims: [{ k: 4, l: 6, side: "upper", value: 40, quote: "we show R(4,6) <= 401" }] }), "does not contain the claimed value"],
    ["papers.json whose count does not match its own total", { total: 4, papers: papersDoc.papers }, good, "not the integer total it records"],
  ];
  for (const [label, pd, vd, reason] of refusals) {
    const r = judge(pd, vd, shown);
    check(`judge REFUSES ${label}`, r.code === 3 && r.lines[0].includes(reason));
  }
  // Coverage: a WINDOW run is tied to this watcher's query, revision, window start and a window end that
  // is the UTC date of its own fetchedAt.
  const expect = { query: QUERY, revision: doc.source.revision, from: doc.source.revisionDate };
  const windowDoc = { ...papersDoc, fetchedAt: "2026-10-16T05:22:16.835Z", query: QUERY, revision: doc.source.revision, window: { from: doc.source.revisionDate, to: "2026-10-16" } };
  check("judge accepts a window run fetched with this watcher's query, revision and window", judge(windowDoc, good, shown, expect).code === 1);
  const HOSTILE = "math/0301234v1 R(5,5)<=45";
  const windowRefusals = [
    ["a different query", { query: "cat:math.CO AND abs:Schur" }, "different query"],
    ["a different survey revision", { revision: 17 }, "different survey revision"],
    ["a window that starts elsewhere", { window: { from: "2026-06-01", to: "2026-10-16" } }, "does not start"],
    ["a window end that is not a date", { window: { from: doc.source.revisionDate, to: HOSTILE } }, "not a date on or after"],
    ["a window end that is not its fetch's UTC date", { window: { from: doc.source.revisionDate, to: "2026-10-15" } }, "UTC date of its own fetchedAt"],
    ["a total that is not an integer", { total: HOSTILE }, "not the integer total"],
  ];
  for (const [label, patch, reason] of windowRefusals) {
    const r = judge({ ...windowDoc, ...patch }, good, shown, expect);
    check(`judge REFUSES a window run with ${label}`, r.code === 3 && r.lines[0].includes(reason));
  }
  check("a CONTROL check says it makes no coverage claim", judge(papersDoc, good, shown, null).lines[0].startsWith("CONTROL set"));

  // THE OUTPUT RULE, pinned: every line judge() returns on every fixture above, hostile ones included,
  // matches one exact shape in OUTPUT_SHAPES: its fixed text must be exact, {D} admits only YYYY-MM-DD and
  // {N} only digits. A shape cannot tell a computed count from some other integer in a {N} slot (Codex r4);
  // the exact-lines fixtures below are what check values.
  const emitted = [
    ...refusals.map(([, pd, vd]) => judge(pd, vd, shown)),
    ...windowRefusals.map(([, patch]) => judge({ ...windowDoc, ...patch }, good, shown, expect)),
    judge(windowDoc, good, shown, expect), judge(papersDoc, good, shown, null),
    judge({ total: 1, papers: [papersDoc.papers[0]] }, { papers: [good.papers[0]] }, shown),
    judge(papersDoc, { papers: [{ id: HOSTILE, version: 1, class: "unrelated", claims: [] }] }, shown),
    judge(papersDoc, edit(2, { class: HOSTILE }), shown),
  ].flatMap((r) => r.lines);
  const unshaped = emitted.filter((line) => !isShapedLine(line));
  check(`every one of ${emitted.length} emitted line(s) matches an exact OUTPUT_SHAPES entry (${unshaped.length} do not)`, emitted.length > 20 && unshaped.length === 0);
  check("the shape rule fires on a line that carries input text", !isShapedLine(`REFUSED — papers.json holds 3 paper(s), which is not the integer total ${HOSTILE}`) && isShapedLine("REFUSED — papers.json holds 3 paper(s), which is not the integer total it records"));

  // Exact lines for a known fixture: shapes check syntax only, so a claimed value printed into a number
  // slot would pass them (Codex r3). Every value here is derived from the fixture by hand: 3 papers, one
  // candidate (R(4,6) <= 39 beats Table Ib's 40), one equal claim (R(5,5) <= 46), nothing weaker or uncarried.
  const exact = judge(windowDoc, good, shown, expect).lines;
  const expected = [
    `coverage: this watcher's query · submitted ${doc.source.revisionDate} to 2026-10-16 (UTC dates) · survey revision ${doc.source.revision}`,
    "papers fetched: 3 · verdicts: 3 · every fetched id has exactly one verdict",
    "  claims-a-better-bound: 1",
    "  mentions-only: 1",
    "  unrelated: 1",
    "parts reconcile: 1 + 1 + 1 = 3",
    "candidate bound(s) beating or contradicting a value we show: 1 (details stay in verdicts.json, never printed)",
    "stated bounds EQUAL to a value we show: 1 · WEAKER than it: 0",
    "stated bounds on rows this table does not carry: 0",
  ];
  check("a known window fixture prints exactly the expected lines, values included", JSON.stringify(exact) === JSON.stringify(expected));
  check("judge stays SILENT on a bears paper with no claims but a stated why", judge({ total: 1, papers: [papersDoc.papers[0]] }, { papers: [{ ...good.papers[0], claims: [], why: "a survey of asymptotic bounds, no small value" }] }, shown).code === 0);

  // ---- the constants area ----
  // Cell parser: a decimal only when the cell IS one; everything else is unjudged, never guessed.
  // Compared on the fields the comparison USES (the printed digits and the two flags), never on the
  // floating-point value/half, which are for reading only and differ across Node builds (CI red on
  // 4724ede: 10 ** -5 did not equal the literal 1e-5 on the runner).
  const cell = (raw, want) => { const p = parseBoundCell(raw); return JSON.stringify({ digits: p.digits, exact: p.exact, approx: p.approx, unjudged: p.unjudged }) === JSON.stringify(want); };
  check("cell: a plain decimal is a rounding, one unit in its last place", cell("$1.502862$", { digits: "1.502862", exact: false, approx: false }));
  check("cell: a bare integer is exact", cell("12", { digits: "12", exact: true, approx: false }));
  check("cell: \"= decimal\" with no \\dots is exact", cell("$1/2=0.5$", { digits: "0.5", exact: true, approx: false }));
  check("cell: \"= decimal\\dots\" is a rounding, one unit in its last place", cell("$\\pi/2 = 1.5707963\\dots$", { digits: "1.5707963", exact: false, approx: true }));
  check("cell: \"\\approx decimal\" is a rounding, one unit in its last place", cell("$\\sinh(\\pi/2) \\approx 2.30130$", { digits: "2.30130", exact: false, approx: true }));
  check("cell: an asterisk (unverified) is UNJUDGED", cell("$1.292*$", { unjudged: "unverified" }));
  check("cell: a symbolic cell is UNJUDGED", cell("$K_{DR} + 10^{-26}$", { unjudged: "symbolic" }));
  check("cell: a strict bound ending in \\approx is UNJUDGED, not the decimal it ends on", cell("$< \\dfrac{\\pi}{2} \\approx 1.57080$", { unjudged: "symbolic" }));
  check("cell: a perturbed bound ending in \\approx is UNJUDGED", cell("$\\pi/2-\\delta$ with $\\delta\\approx 0.00013$", { unjudged: "symbolic" }));
  check("cell: text after the closing $ is UNJUDGED", cell("$3.65$ (unpublished)", { unjudged: "symbolic" }));

  // A 1a-shaped table: upper rows out of order (the best is not the last), lower side with an unverified row.
  const constFixture = (lowerTail) => `# Fixture constant

## Known upper bounds

| Bound | Reference | Comments |
| ----- | --------- | -------- |
| $\\pi/2 = 1.5707963\\dots$ | [A] | |
| $1.503133$ | [B] | |
| $1.503871$ | [C] | |
| $1.502862$ | [D] | |

## Known lower bounds

| Bound | Reference | Comments |
| ----- | --------- | -------- |
| $1$ | Trivial | |
| $1.2802$ | [E] | |
${lowerTail}
## References
`;
  const fx = parseConstant(constFixture("| $1.292*$ | [F] | Unverified |\n"));
  check("the shown upper value is the BEST row (1.502862), not the last-listed or first one", fx.upper.digits === "1.502862" && fx.upper.exact === false);
  check("a side with an unverified row is UNJUDGED (the 1a lower-bound case)", fx.lower.unjudged === "unverified");
  const fxOk = parseConstant(constFixture(""));
  check("without the unverified row the lower side ranks, best = largest (1.2802)", fxOk.lower.digits === "1.2802");
  const cshown = new Map([["fx", fxOk], ["fu", fx], ["fr", { title: "r", upper: parseBoundCell("$\\sinh(\\pi/2) \\approx 2.30130$"), lower: null }]]);
  const cmp = (constant, side, value) => compareConstant(cshown, { constant, side, value }).comparison;
  check("constants: an upper claim equal to the best row EQUALS", cmp("fx", "upper", "1.502862") === "equals");
  check("constants: an upper claim equal to a non-best row (1.503133) is WEAKER", cmp("fx", "upper", "1.503133") === "weaker");
  check("constants: an upper claim below the best row BEATS", cmp("fx", "upper", "1.5028") === "beats");
  check("constants: a lower claim above the best row BEATS", cmp("fx", "lower", "1.29") === "beats");
  check("constants: a lower claim below the best row is WEAKER", cmp("fx", "lower", "1.28") === "weaker");
  check("constants: a claim on an unverified side is UNJUDGED", cmp("fu", "lower", "1.3") === "unjudged");
  check("constants: a claim on a side with no table is UNJUDGED, never dropped", cmp("fr", "lower", "1") === "unjudged");
  check("constants: a stronger claim inside a rounded value's last unit is WITHIN-PRECISION", cmp("fr", "upper", "2.301295") === "within-precision");
  check("constants: a stronger claim outside that unit BEATS", cmp("fr", "upper", "2.3012") === "beats");
  check("constants: more digits of the same rounded value are WITHIN-PRECISION, not a candidate (1b: 0.380867675827 vs 0.380868)", cmp("fx", "upper", "1.5028615") === "within-precision");
  // Codex r1 on 48b17e2, one case per finding.
  const one = (cellText, side, value) => compareConstant(new Map([["k", { title: "k", [side]: parseBoundCell(cellText) }]]), { constant: "k", side, value }).comparison;
  check("r1 #1: a claim past a rounded print but inside its unit is WITHIN-PRECISION, never WEAKER (5b: 4/7 ~ 0.5714, claim 0.57142)", one("$4/7 \\approx 0.5714$", "upper", "0.57142") === "within-precision");
  check("r1 #2: exact decimals — 1.74999999999999999999 BEATS an exact 7/4 = 1.75 (one double, two bounds)", one("$7/4 = 1.75$", "upper", "1.74999999999999999999") === "beats");
  check("r1 #2: exact decimals — 1.750 EQUALS 1.75", one("$7/4 = 1.75$", "upper", "1.750") === "equals");
  check("r1 #3: the quote must hold the value as a whole token — \"1\" is NOT in \"C >= 1.7\"", !AREAS.constants.quoteHas("C >= 1.7", "1") && AREAS.constants.quoteHas("C >= 1.7", "1.7") && AREAS.constants.quoteHas("bound 1.", "1"));
  check("r1 #3: a minus sign is part of the token — \"1\" is NOT in \"x = -1\"", !AREAS.constants.quoteHas("x = -1", "1") && AREAS.constants.quoteHas("x = -1", "-1"));
  // Codex r2 on b9950c2, one case per finding.
  check("r2 #1: \"1.50\\,286\" is ONE token: neither \"286\" nor \"1.50286\" is in it, \"[= 1.50286]\" is", !AREAS.constants.quoteHas("C ≤ 1.50\\,286", "286") && !AREAS.constants.quoteHas("C ≤ 1.50\\,286", "1.50286") && AREAS.constants.quoteHas("C ≤ 1.50\\,286 [= 1.50286]", "1.50286"));
  check("r2 #1: \"1{,}5\" is ONE token, so \"5\" is not in it; a unicode minus reads as \"-\"", !AREAS.constants.quoteHas("C = 1{,}5", "5") && AREAS.constants.quoteHas("C ≥ −0.5", "-0.5") && !AREAS.constants.quoteHas("C ≥ −0.5", "0.5"));
  check("r2 #2: a claim EQUAL to the digits of an \\approx print is WITHIN-PRECISION, not EQUAL (5b: C <= 0.5714 is below 4/7)", one("$4/7 \\approx 0.5714$", "upper", "0.5714") === "within-precision");
  check("r2 #2: a claim equal to a PLAIN printed decimal stays EQUAL (that decimal is upstream's stated bound)", one("$0.380868$", "upper", "0.380868") === "equals");
  const tie = (rows) => parseConstant(`# t\n\n## Known upper bounds\n\n| Bound | Reference |\n| --- | --- |\n${rows.map((r) => `| ${r} | [X] |`).join("\n")}\n\n## References\n`).upper;
  check("r2 #3: on equal values the tighter print wins whatever the row order (exact 3/2 = 1.5 over plain 1.5)", tie(["$1.5$", "$3/2 = 1.5$"]).exact === true && tie(["$3/2 = 1.5$", "$1.5$"]).exact === true);
  check("constants: a bare integer stays exact, so a stronger integer BEATS", (() => { const m = new Map([["i", { title: "i", upper: parseBoundCell("12"), lower: null }]]); return compareConstant(m, { constant: "i", side: "upper", value: "11" }).comparison === "beats"; })());

  // The live mirror, read as committed: the two points the 10-16 review asked about, on 1a itself.
  const live = constantsShown();
  // Until the 2026-10-18 resnap to 46dbf03 (an upstream sha) 1a's upper side ranked and showed 1.502862.
  // Upstream then added two asterisked upper rows (EinsteinArena, Atris), so by this watcher's own rule
  // the side was UNJUDGED. At the 2026-10-26 resnap to e95af44 (an upstream sha) upstream removed both
  // asterisks after an independent replay, so the side ranks again and its best row is Atris's
  // 1.5027434868, below the EinsteinArena row listed above it. The live check follows the mirror; the
  // lower-side check below keeps a live UNJUDGED side, and the out-of-order fixture above still tests
  // best-row-not-last-listed without depending on upstream.
  // At the 2026-11-29 resnap to 6c948db (an upstream sha) upstream listed eight asterisked upper rows
  // after the Atris row ([Pat2026] 1.5027433522* through [Kir2026] 1.502664613439360*), so by the same
  // rule the side is UNJUDGED again, as it was from 10-18 to 10-26.
  check("mirror: 1a's upper side is UNJUDGED (asterisked upper rows listed after Atris since the 11-29 resnap)", live.get("1a")?.upper?.unjudged === "unverified");
  check("the constants query reaches the arXiv URL, the Ramsey query does not", decodeURIComponent(queryUrl("2026-09-26", "2026-10-16", 0, CONSTANTS_QUERY)).includes(CONSTANTS_QUERY) && !decodeURIComponent(queryUrl("2026-09-26", "2026-10-16", 0)).includes("AlphaEvolve"));
  check("mirror: 1a's lower side is UNJUDGED (its 1.292* row is marked unverified)", live.get("1a")?.lower?.unjudged === "unverified");
  check("mirror: every constant file parsed, and some sides rank and some do not", live.size >= 100 && [...live.values()].some((c) => c.upper?.value !== undefined) && [...live.values()].some((c) => c.upper?.unjudged));

  // judge(), constants area: the legal case, the constants-only refusals, and exact lines.
  const cPapers = { total: 3, papers: [{ id: "2601.16175", version: 2 }, { id: "2610.00001", version: 1 }, { id: "2610.00002", version: 1 }] };
  const cGood = { papers: [
    { id: "2601.16175", version: 2, class: "bears", claims: [{ constant: "fx", side: "upper", relation: "<=", value: "1.502862", quote: "we obtain C ≤ 1.502862" }] },
    { id: "2610.00001", version: 1, class: "bears", claims: [{ constant: "fx", side: "upper", relation: "<=", value: "1.5028", quote: "a new upper bound of 1.5028" }, { constant: "fu", side: "lower", relation: ">=", value: "1.3", quote: "C ≥ 1.3" }] },
    { id: "2610.00002", version: 1, class: "unrelated", claims: [] },
  ] };
  const cj = judge(cPapers, cGood, cshown, null, "constants");
  check("constants judge: 1 better / 1 mentions-only / 1 unrelated, exit 1", cj.code === 1 && cj.tally["claims-a-better-bound"] === 1 && cj.tally["mentions-only"] === 1 && cj.tally.unrelated === 1 && cj.unjudged === 1);
  check("constants judge: the positive control (credited paper, best value) is mentions-only, one EQUAL claim, exit 0", (() => { const r = judge({ total: 1, papers: [cPapers.papers[0]] }, { papers: [cGood.papers[0]] }, cshown, null, "constants"); return r.code === 0 && r.tally["mentions-only"] === 1 && r.equals === 1 && r.candidates === 0; })());
  check("constants judge: a claim only on an unrankable side exits 1 (to read by hand), never 0", (() => { const r = judge({ total: 1, papers: [cPapers.papers[1]] }, { papers: [{ ...cGood.papers[1], claims: [cGood.papers[1].claims[1]] }] }, cshown, null, "constants"); return r.code === 1 && r.candidates === 0 && r.unjudged === 1; })());
  check("constants judge: the no-bound fixture is classed unrelated", (() => { const r = judge({ total: 1, papers: [cPapers.papers[2]] }, { papers: [cGood.papers[2]] }, cshown, null, "constants"); return r.code === 0 && r.tally.unrelated === 1; })());
  const cEdit = (i, patch) => ({ papers: cGood.papers.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const cRefusals = [
    ["a constant id the mirror does not carry", cEdit(0, { claims: [{ constant: "99z", side: "upper", relation: "<=", value: "1.5", quote: "1.5" }] }), "a constant id this mirror carries"],
    ["a value written as a number, not a string", cEdit(0, { claims: [{ constant: "fx", side: "upper", relation: "<=", value: 1.5, quote: "1.5" }] }), "a constant id this mirror carries"],
    ["a value that is not a decimal", cEdit(0, { claims: [{ constant: "fx", side: "upper", relation: "<=", value: "3/2", quote: "3/2" }] }), "a constant id this mirror carries"],
    ["a quote holding the value only as a prefix of a longer number", cEdit(0, { claims: [{ constant: "fx", side: "upper", relation: "<=", value: "1.5028", quote: "we get 1.50286" }] }), "does not contain the claimed value"],
    ["a quote holding the value only as a suffix of a longer number", cEdit(0, { claims: [{ constant: "fx", side: "upper", relation: "<=", value: "1.5028", quote: "we get 11.5028" }] }), "does not contain the claimed value"],
    ["a quote holding the value only after a decimal point", cEdit(0, { claims: [{ constant: "fx", side: "upper", relation: "<=", value: "5028", quote: "we get 1.5028" }] }), "does not contain the claimed value"],
  ];
  for (const [label, vd, reason] of cRefusals) {
    const r = judge(cPapers, vd, cshown, null, "constants");
    check(`constants judge REFUSES ${label}`, r.code === 3 && r.lines[0].includes(reason));
  }
  // Codex r3 on 67e2b40, one case per finding.
  check("r3 I1: a claim with no relation is REFUSED", (() => { const r = judge(cPapers, cEdit(0, { claims: [{ constant: "fx", side: "upper", value: "1.502862", quote: "C ≤ 1.502862" }] }), cshown, null, "constants"); return r.code === 3 && r.lines[0].includes("a relation matching the side"); })());
  check("r3 I1: a relation on the wrong side (\">=\" on an upper claim) is REFUSED", (() => { const r = judge(cPapers, cEdit(0, { claims: [{ constant: "fx", side: "upper", relation: ">=", value: "1.502862", quote: "C ≤ 1.502862" }] }), cshown, null, "constants"); return r.code === 3 && r.lines[0].includes("a relation matching the side"); })());
  check("r3 I1: a STRICT claim at the shown value (27b: \"< 12\") is WITHIN-PRECISION and exits 1, never EQUAL", (() => {
    const m = new Map([["i", { title: "i", upper: parseBoundCell("12"), lower: null }]]);
    const r = judge({ total: 1, papers: [{ id: "2610.00009", version: 1 }] }, { papers: [{ id: "2610.00009", version: 1, class: "bears", claims: [{ constant: "i", side: "upper", relation: "<", value: "12", quote: "strictly less than 12" }] }] }, m, null, "constants");
    return compareConstant(m, { constant: "i", side: "upper", relation: "<", value: "12" }).comparison === "within-precision" && r.code === 1 && r.equals === 0 && r.withinPrecision === 1;
  })());
  check("r3 I7: the tie rule compares digit counts, so the longer of two \\ldots prints wins in either order", tie(["$1.17628\\ldots$", "$1.176280\\ldots$"]).digits === "1.176280" && tie(["$1.176280\\ldots$", "$1.17628\\ldots$"]).digits === "1.176280");
  // r4: units of 10^-400 and 10^-401 are both 0 as floating point, so only a digit-count tie rule picks the longer print.
  const long = (n) => `1.5${"0".repeat(n)}`;
  check("r4 I7: on prints whose float units underflow to 0, the longer still wins in either order", tie([`$${long(400)}\\ldots$`, `$${long(401)}\\ldots$`]).digits === long(401) && tie([`$${long(401)}\\ldots$`, `$${long(400)}\\ldots$`]).digits === long(401));
  const cExpect = { query: CONSTANTS_QUERY, revision: "a".repeat(40), from: "2026-09-26" };
  const cWindow = { ...cPapers, fetchedAt: "2026-10-16T15:40:00.000Z", query: CONSTANTS_QUERY, revision: cExpect.revision, window: { from: "2026-09-26", to: "2026-10-16" } };
  check("constants judge accepts a window run with this watcher's query, mirror and window", judge(cWindow, cGood, cshown, cExpect, "constants").code === 1);
  const cWindowRefusals = [
    ["a Ramsey query", { query: QUERY }, "different query"],
    ["a different mirror sha", { revision: "b".repeat(40) }, "a different mirror than the ledger holds"],
    ["a window that starts before the mirror's fetch date", { window: { from: "2026-04-24", to: "2026-10-16" } }, "the mirror's fetch date"],
  ];
  for (const [label, patch, reason] of cWindowRefusals) {
    const r = judge({ ...cWindow, ...patch }, cGood, cshown, cExpect, "constants");
    check(`constants judge REFUSES a window run with ${label}`, r.code === 3 && r.lines[0].includes(reason));
  }
  check("a Ramsey window run is REFUSED by the constants judge, and a constants one by the Ramsey judge", judge(windowDoc, good, cshown, cExpect, "constants").code === 3 && judge(cWindow, cGood, shown, expect, "ramsey").code === 3);
  // --from (2026-10-31, W-17's gap): the start may move EARLIER, never later, and --check must be given it.
  check("resolveFrom: no --from is the mirror's fetch date", resolveFrom(null, "2026-10-28").from === "2026-10-28");
  check("resolveFrom: an earlier real date is accepted", resolveFrom("2026-09-26", "2026-10-28").from === "2026-09-26");
  check("resolveFrom: the mirror's own date is accepted", resolveFrom("2026-10-28", "2026-10-28").from === "2026-10-28");
  check("resolveFrom REFUSES a start later than the mirror's fetch date", /earlier than the mirror's fetch date/.test(resolveFrom("2026-10-29", "2026-10-28").error ?? ""));
  check("resolveFrom REFUSES a date not written YYYY-MM-DD", /real date/.test(resolveFrom("2026-9-26", "2026-10-28").error ?? ""));
  check("resolveFrom REFUSES a date that does not exist (02-30)", /real date/.test(resolveFrom("2026-02-30", "2026-10-28").error ?? ""));
  check("resolveFrom REFUSES an empty value (a --from with nothing after it)", /real date/.test(resolveFrom("", "2026-10-28").error ?? ""));
  const fExpect = { ...cExpect, from: "2026-09-01", mirrorFrom: "2026-09-26" };
  const fWindow = { ...cWindow, window: { from: "2026-09-01", to: "2026-10-16" } };
  const fOk = judge(fWindow, cGood, cshown, fExpect, "constants");
  check("constants judge accepts a window that starts at the --from date given to --check", fOk.code === 1
    && fOk.lines[0] === "coverage: this watcher's constants query · submitted 2026-09-01 to 2026-10-16 (UTC dates), from a --from start before the mirror's fetch date (2026-09-26)");
  const fOther = judge(fWindow, cGood, cshown, { ...fExpect, from: "2026-09-10" }, "constants");
  check("constants judge REFUSES a window whose start is not the --from date given to --check", fOther.code === 3 && fOther.lines[0].includes("the --from date given to --check"));
  const fNoFlag = judge(fWindow, cGood, cshown, { ...cExpect, mirrorFrom: "2026-09-26" }, "constants");
  check("constants judge REFUSES a --from window checked WITHOUT --from (the mirror's start is expected)", fNoFlag.code === 3 && fNoFlag.lines[0].includes("the mirror's fetch date"));
  const fSame = judge(cWindow, cGood, cshown, { ...cExpect, mirrorFrom: "2026-09-26" }, "constants");
  check("with mirrorFrom recorded and no --from, the coverage line still names the mirror's fetch date", fSame.code === 1 && fSame.lines[0].endsWith("from the mirror's fetch date"));
  // Codex r1 #3, #4: judge() holds the invariant itself, and refuses before interpolating either date.
  const fLater = judge({ ...cWindow, window: { from: "2026-09-27", to: "2026-10-16" } }, cGood, cshown, { ...cExpect, from: "2026-09-27", mirrorFrom: "2026-09-26" }, "constants");
  check("constants judge REFUSES an expected start later than the population's own start", fLater.code === 3 && fLater.lines[0].includes("on or before the population's own start date"));
  const fHostile = judge(fWindow, cGood, cshown, { ...fExpect, mirrorFrom: "math/0301234v1 R(5,5)<=45" }, "constants");
  check("constants judge REFUSES a hostile mirrorFrom and prints none of it", fHostile.code === 3 && !fHostile.lines.join("\n").includes("0301234"));
  const fHostileFrom = judge(fWindow, cGood, cshown, { ...fExpect, from: "2610.00001 1a" }, "constants");
  check("constants judge REFUSES a hostile expected start and prints none of it", fHostileFrom.code === 3 && !fHostileFrom.lines.join("\n").includes("2610"));
  // Codex r2: a missing expected start (undefined or null) is refused too, never defaulted inside judge().
  const fMissing = [undefined, null].map((from) => judge({ ...cWindow, window: { from, to: "2026-10-16" } }, cGood, cshown, { ...cExpect, from, mirrorFrom: "2026-09-26" }, "constants"));
  check("constants judge REFUSES a missing expected start (undefined and null), with or without mirrorFrom", fMissing.every((r) => r.code === 3)
    && judge({ ...cWindow, window: { from: null, to: "2026-10-16" } }, cGood, cshown, { ...cExpect, from: null }, "constants").code === 3);
  // Codex r3: a getter that answers the check with a valid date and the coverage line with hostile text. judge()
  // reads expect once, so the check and the line see the same value.
  let reads = 0;
  const shifty = { query: CONSTANTS_QUERY, revision: cExpect.revision, mirrorFrom: "2026-09-26", get from() { return ["2026-09-01", "2026-09-01", "2026-09-01", "2610.00001 1a"][Math.min(reads++, 3)]; } };
  const fShifty = judge(fWindow, cGood, cshown, shifty, "constants");
  check("constants judge reads its expectation once: a shifting getter cannot print a value the check did not see", reads === 1 && !fShifty.lines.join("\n").includes("2610") && fShifty.lines[0].includes("submitted 2026-09-01"));
  const cEmitted = [
    fOk, fOther, fNoFlag, fSame, fLater, fHostile, fHostileFrom, ...fMissing, fShifty,
    ...cRefusals.map(([, vd]) => judge(cPapers, vd, cshown, null, "constants")),
    ...cWindowRefusals.map(([, patch]) => judge({ ...cWindow, ...patch }, cGood, cshown, cExpect, "constants")),
    judge(cWindow, cGood, cshown, cExpect, "constants"), judge(cPapers, cGood, cshown, null, "constants"),
    judge(cPapers, cEdit(0, { claims: [{ constant: HOSTILE, side: "upper", relation: "<=", value: "1.5", quote: "1.5" }] }), cshown, null, "constants"),
  ].flatMap((r) => r.lines);
  const cUnshaped = cEmitted.filter((line) => !isShapedLine(line));
  check(`constants: every one of ${cEmitted.length} emitted line(s) matches an exact OUTPUT_SHAPES entry (${cUnshaped.length} do not)`, cEmitted.length > 10 && cUnshaped.length === 0);
  const cExact = judge(cWindow, cGood, cshown, cExpect, "constants").lines;
  const cExpected = [
    "coverage: this watcher's constants query · submitted 2026-09-26 to 2026-10-16 (UTC dates), from the mirror's fetch date",
    "papers fetched: 3 · verdicts: 3 · every fetched id has exactly one verdict",
    "  claims-a-better-bound: 1",
    "  mentions-only: 1",
    "  unrelated: 1",
    "parts reconcile: 1 + 1 + 1 = 3",
    "candidate bound(s) beating or contradicting a value we show: 1 (details stay in verdicts.json, never printed)",
    "stated bounds EQUAL to a value we show: 1 · WEAKER than it: 0",
    "stated bounds on sides this script cannot rank (an unverified or symbolic row): 1 (to read by hand)",
    "stated bounds within the printed precision of a value we show: 0 (to read by hand)",
  ];
  check("constants: a known window fixture prints exactly the expected lines, values included", JSON.stringify(cExact) === JSON.stringify(cExpected));

  // fetchWindow: reconciles, pages, refuses.
  return (async () => {
    const stub = (bodies) => { let i = 0; return async () => { const b = bodies[i++]; return { ok: b !== 429, status: b === 429 ? 429 : 200, text: async () => b }; }; };
    const noPause = async () => {};
    const ok = await fetchWindow("2026-04-24", "2026-10-15", { fetchImpl: stub([two]), pause: noPause });
    check("fetchWindow returns both papers when the count reconciles", ok.total === 2 && ok.papers.length === 2);
    let unreachable = false;
    try { await fetchWindow("2026-04-24", "2026-10-15", { fetchImpl: async () => { throw new TypeError("fetch failed"); }, pause: noPause }); } catch (err) { unreachable = err.unreachable === true; }
    check("fetchWindow reports a network exception as UNREACHABLE (exit 2), not as a refusal", unreachable);
    let bodyUnreachable = false;
    try { await fetchWindow("2026-04-24", "2026-10-15", { fetchImpl: async () => ({ ok: true, status: 200, text: async () => { throw new TypeError("terminated"); } }), pause: noPause }); } catch (err) { bodyUnreachable = err.unreachable === true; }
    check("fetchWindow reports a body that dies mid-read as UNREACHABLE (exit 2), not as a refusal", bodyUnreachable);
    const fails = [
      ["a 429", [429]],
      ["a feed with no totalResults", [feed(null, [])]],
      ["a total the entries do not reach", [feed(3, [entry("2605.00001", 1, "a", ["math.CO"])])]],
    ];
    for (const [label, bodies] of fails) {
      let refused = false;
      try { await fetchWindow("2026-04-24", "2026-10-15", { fetchImpl: stub(bodies), pause: noPause }); } catch { refused = true; }
      check(`fetchWindow REFUSES ${label}`, refused);
    }
    // r3 I4, through main() itself: a hostile --out path never reaches stdout in the constants area.
    // The directory does not exist and nothing is written; the child process runs --check only.
    const hostileOut = join(ROOT, "tmp", "no-such-dir-2610.00001-1a-upper-1.5");
    const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--check", "--area", "constants", "--out", hostileOut], { encoding: "utf8" });
    check("r3 I4: --check --area constants with a missing --out prints the fixed label, exit 2, and no part of the path", child.status === 2 && child.stdout.trim() === "RESULT: UNREADABLE — papers.json does not exist in the --out directory (exit 2)" && !child.stdout.includes("2610"));
    // --from through main() itself (Codex r1 #1, #2, 2026-10-31): each refusal exits 2 BEFORE any file is
    // read, so a missing --out directory would give UNREADABLE instead, and a usage line on stderr proves
    // the flag rule fired. The positive control: one valid --from reaches the file read (UNREADABLE).
    const cli = (...a) => spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--check", "--area", "constants", "--out", hostileOut, ...a], { encoding: "utf8" });
    const usage = (r, text) => r.status === 2 && r.stdout.trim() === "" && r.stderr.includes(text);
    check("--from (CLI): a repeated --from is refused before any read", usage(cli("--from", "2026-10-01", "--from", "2026-09-01"), "--from may be given once"));
    check("--from (CLI): --from beside --control is refused before any read", usage(cli("--control", "--from", "2026-09-01"), "cannot be combined with --control"));
    check("--from (CLI): a --from on the Ramsey area is refused", usage(spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--check", "--out", hostileOut, "--from", "2026-09-01"], { encoding: "utf8" }), "applies to --area constants only"));
    check("--from (CLI): a valid --from reaches the file read (positive control)", cli("--from", "2026-09-01").status === 2 && cli("--from", "2026-09-01").stdout.includes("RESULT: UNREADABLE"));
    console.log(failed ? `RESULT: FAIL — ${failed} case(s) (exit 3)` : "RESULT: PASS — comparison, parser, judge refusals and fetch reconciliation (exit 0)");
    return failed ? 3 : 0;
  })();
}

if (isEntryModule(import.meta.url)) {
  Promise.resolve(main(process.argv.slice(2))).then((code) => { process.exitCode = code; }, (err) => { console.error(`arxiv-watch: ${err.message}`); process.exitCode = 2; });
}
