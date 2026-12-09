#!/usr/bin/env node
/**
 * render-agent-index — constants.json and the llms.txt check, for AI agents reading the site.
 *
 * WHAT IT WRITES. `constants.json` at the repository root, which GitHub Pages serves beside index.html.
 * One entry per constant page: its id, its name (the same plain title the c/ page shows as its heading),
 * the page and feed URLs, the mirrored file's path, upstream's source file at the mirrored commit, the
 * day the mirror was taken, and for each side (upper, lower) that has a pin, the LAST-LISTED table row as
 * the generated pin holds it (ledger/claims.json, `pin:<id>:U` and `pin:<id>:L`; extract-pins trims the
 * whitespace around the row), with `currentTextSince`, the date the c/ page shows for that row.
 *
 * WHAT IT NEVER WRITES, and why (A-113, 2026-11-26). No bound value is lifted out of a row: two Codex
 * claims rounds refuted that shape (a row's own note can make it conditional, as 81a's GRH row is, and
 * the context can sit outside the row, in the table's prose, as 45a's and 52a's does). So the row goes
 * out WHOLE, as text, under a fixed MEANING string, and no field holds a number. Nor does any of our
 * own wording say "record": a generated pin asserts LISTING POSITION (AGENTS.md § Conventions). The rows
 * and names are upstream's text and keep upstream's words, "record" included (five rows carried it on
 * 2026-12-09); MEANING says they are upstream's text, not this ledger's judgment.
 *
 * NO CHANGE KIND (Codex r1 and the claims pass, 2026-12-09). A first draft published `lastChanged` with a
 * kind (value / expression / text / first) and a legend. Both reviews refuted the legend against what
 * lookup.mjs computes (a reverted row takes its reappearance date; "first" also covers a pin that returns
 * after a gap; null mixes "no match" with "no comparison"). The shape changed to claim less: one date,
 * `currentTextSince`, described as exactly what lookup.mjs lastChangeMeta computes, and never as a change upstream.
 *
 * DATES READ COMMITTED HISTORY (lookup.mjs lastChangeMeta), as the c/ pages do: a pin-moving resnap needs
 * this script again AFTER its commit, like render-site and render-constant-pages (AGENTS.md, resnap).
 * A shallow clone is refused, since every date would read null.
 *
 * llms.txt is hand-written; this script only CHECKS it. Every link must be absolute (http or https); a
 * link into this site must name a regular file in the tree, with no `..` segment; the text holds no digit
 * outside its URLs (a digit check, not a count check: a number spelled in words passes) and not "record".
 *
 * GUARD ORDER. In --check the guards that carry the MEANING run first, on the committed file and before
 * anything is composed (no number anywhere, no field outside the fixed shape, each field's format, the
 * fixed strings exactly, no "record" in our own wording, every page and feed link resolves), and the
 * equality pin against a fresh render runs LAST, so a mutation names the property it broke rather than
 * only "stale". BLIND TO, stated: whether a title or row from upstream says something misleading (it is
 * upstream's text, copied); whether a fresh render is right when the renderer and the file agree.
 *
 *   node scripts/render-agent-index.mjs            # check llms.txt, then write constants.json
 *   node scripts/render-agent-index.mjs --check    # exit 1 if either file fails its guards or constants.json is stale
 *   node scripts/render-agent-index.mjs --selftest # offline; proves each refusal fires
 */
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { isEntryModule } from "./lib/entry-module.mjs";
import { pinsFor, lastChangeMeta } from "./lookup.mjs";
import { constantIds, titleFrom } from "./render-site.mjs";
import { mirrorDate } from "./render-constant-pages.mjs";
import { plainTitle } from "./lib/plain-titles.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const SITE = "https://u00dxk2.github.io/bounds-ledger/";
const UPSTREAM = "https://github.com/teorth/optimizationproblems";
const MIRROR_DIR = "ledger/teorth-optimizationproblems/constants/";
const OUT = join(ROOT, "constants.json");
const LLMS = join(ROOT, "llms.txt");

// Narrowed on the 2026-12-09 claims pass: the job is SCHEDULED daily (a run can fail or be skipped), it
// compares mirrored FILES (after folding line endings), and the workflow TRIES to open an issue.
export const ABOUT =
  "Bounds Ledger: a mirror of teorth/optimizationproblems, a community table of upper and lower bounds on mathematical constants. A job scheduled once a day compares the mirror with upstream; when a mirrored file differs, the job fails and the workflow tries to open a public issue.";

// The fixed reading of every lastListedRow, compared EXACTLY (Codex r1: a clause check passed a meaning
// string with a contradicting sentence appended).
export const MEANING =
  "lastListedRow is the row that teorth/optimizationproblems lists last in that side's bounds table, as text, with whatever reference and notes the row carries. That is a listing position, not necessarily the best bound: upstream keeps earlier and weaker rows in many tables, and a row can depend on a hypothesis or a definition stated in its notes or in the text around the table. The rows and the names are upstream's text, not this ledger's judgment. Read a row with the constant's page and the upstream source file before citing it.";

export const DATES =
  "currentTextSince is the date the constant's page shows for that row: the date of the latest commit on this ledger's main line at which this exact row text was added to its claims file. It is not a date on which upstream changed anything. It can be the day this ledger started tracking the row, and upstream's own edit can be earlier. It is null when no such commit is found.";

const TOP_KEYS = ["about", "meaning", "dates", "mirror", "constants"];
const MIRROR_KEYS = ["repository", "sha", "mirroredOn"];
const ENTRY_KEYS = ["id", "name", "page", "feed", "mirroredPath", "source", "mirroredOn", "upper", "lower"];
const SIDE_KEYS = ["lastListedRow", "currentTextSince"];
const ID = /^[0-9]{1,3}[a-z]$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const SHA = /^[0-9a-f]{40}$/;

/** The index document. `dateOf(expect)` returns a YYYY-MM-DD or null; injected so the selftest needs no git. */
export function composeIndex({ claims, manifest, dateOf = (expect) => lastChangeMeta(expect, ROOT).date }) {
  const sha = String(manifest.sha || "");
  if (!SHA.test(sha)) throw new Error("the manifest's sha is not a 40-hex commit id");
  const mirroredOn = mirrorDate(manifest.fetchedAt);
  if (!mirroredOn) throw new Error("the manifest's fetchedAt does not parse as a date");
  const side = (pin) => {
    if (!pin) return null;
    // A table row, with or without leading pipes (22c's tables have none; extract-pins accepts both).
    if (typeof pin.expect !== "string" || !pin.expect.trim() || !pin.expect.includes("|")) throw new Error(`${pin.id}: expect is not a table row`);
    const d = dateOf(pin.expect);
    return { lastListedRow: pin.expect, currentTextSince: typeof d === "string" && DAY.test(d) ? d : null };
  };
  const constants = constantIds(claims).map((id) => {
    const pins = pinsFor(id, claims);
    const upper = pins.find((p) => p.id.endsWith(":U"));
    const lower = pins.find((p) => p.id.endsWith(":L"));
    return {
      id,
      name: plainTitle(titleFrom((upper || lower).statement)),
      page: `${SITE}c/${id}.html`,
      feed: `${SITE}c/${id}.xml`,
      mirroredPath: `${MIRROR_DIR}${id}.md`,
      source: `${UPSTREAM}/blob/${sha}/constants/${id}.md`,
      mirroredOn,
      upper: side(upper),
      lower: side(lower),
    };
  });
  return { about: ABOUT, meaning: MEANING, dates: DATES, mirror: { repository: UPSTREAM, sha, mirroredOn }, constants };
}

export const serialize = (doc) => `${JSON.stringify(doc, null, 2)}\n`;

// A site URL to the repo path it serves, or null for a URL outside this site. A `..` or `.` segment, a
// backslash or an encoded character is refused as "" (never resolved), so it cannot name a file elsewhere.
export function sitePath(url) {
  if (typeof url !== "string" || !url.startsWith(SITE)) return null;
  const p = url.slice(SITE.length).split(/[?#]/)[0];
  if (/(^|\/)\.\.?(\/|$)|\\|%/.test(p)) return "";
  return p === "" || p.endsWith("/") ? `${p}index.html` : p;
}

const isFileIn = (p) => { try { return statSync(join(ROOT, p)).isFile(); } catch { return false; } };

/**
 * The meaning-carrying guards on an index document. `isFile(path)` answers for a repo-relative path.
 * These run before any equality comparison, and each names the property it broke.
 */
export function indexViolations(doc, isFile = isFileIn) {
  const why = [];
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return ["the document is not a JSON object"];
  // 1. No number anywhere: a typed number is a lifted value, whatever its key is called.
  const walk = (v, path) => {
    if (typeof v === "number" || typeof v === "boolean") why.push(`${path} is a ${typeof v}; the index publishes no numeric or flag field`);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  walk(doc, "$");
  // 2. No key outside the fixed shape, so a "value" or "bound" field cannot be added as a string either.
  const keys = (obj, allowed, path) => {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) { why.push(`${path} is not an object`); return false; }
    for (const k of Object.keys(obj)) if (!allowed.includes(k)) why.push(`${path}.${k} is not an allowed field (allowed: ${allowed.join(", ")})`);
    return true;
  };
  keys(doc, TOP_KEYS, "$");
  // 3. The fixed strings, exactly (a contradicting sentence appended to MEANING must not pass).
  if (doc.meaning !== MEANING) why.push(`$.meaning differs from the fixed meaning string${typeof doc.meaning === "string" && /record/i.test(doc.meaning) ? ' (it says "record")' : ""}`);
  if (doc.about !== ABOUT) why.push("$.about differs from the fixed about string");
  if (doc.dates !== DATES) why.push("$.dates differs from the fixed dates string");
  // 4. Each field's format: a numeric string cannot hide in a metadata field.
  if (keys(doc.mirror, MIRROR_KEYS, "$.mirror")) {
    if (doc.mirror.repository !== UPSTREAM) why.push("$.mirror.repository is not upstream's repository");
    if (!SHA.test(String(doc.mirror.sha))) why.push("$.mirror.sha is not a 40-hex commit id");
    if (!DAY.test(String(doc.mirror.mirroredOn))) why.push("$.mirror.mirroredOn is not a YYYY-MM-DD day");
  }
  const list = Array.isArray(doc.constants) ? doc.constants : (why.push("$.constants is not an array"), []);
  list.forEach((e, i) => {
    const at = `$.constants[${i}]${e && typeof e.id === "string" ? ` (${e.id})` : ""}`;
    if (!keys(e, ENTRY_KEYS, at)) return;
    const id = String(e.id);
    if (!ID.test(id)) { why.push(`${at}.id is not a constant id`); return; }
    if (typeof e.name !== "string" || !e.name.trim()) why.push(`${at}.name is not a non-empty string`);
    if (e.page !== `${SITE}c/${id}.html`) why.push(`${at}.page is not this constant's page URL`);
    if (e.feed !== `${SITE}c/${id}.xml`) why.push(`${at}.feed is not this constant's feed URL`);
    if (e.mirroredPath !== `${MIRROR_DIR}${id}.md`) why.push(`${at}.mirroredPath is not this constant's mirrored path`);
    if (!doc.mirror || e.source !== `${UPSTREAM}/blob/${doc.mirror.sha}/constants/${id}.md`) why.push(`${at}.source is not upstream's file at the mirrored sha`);
    if (!doc.mirror || e.mirroredOn !== doc.mirror.mirroredOn) why.push(`${at}.mirroredOn differs from the mirror's day`);
    if (e.upper == null && e.lower == null) why.push(`${at} has neither side`);
    for (const s of ["upper", "lower"]) {
      if (e[s] == null) continue;
      if (!keys(e[s], SIDE_KEYS, `${at}.${s}`)) continue;
      if (typeof e[s].lastListedRow !== "string" || !e[s].lastListedRow.includes("|")) why.push(`${at}.${s}.lastListedRow is not a table row`);
      if (e[s].currentTextSince !== null && !DAY.test(String(e[s].currentTextSince))) why.push(`${at}.${s}.currentTextSince is neither a YYYY-MM-DD day nor null`);
    }
  });
  // 5. Our own wording never says "record". Exempt: the rows and upstream's names, which are not ours.
  const ours = (v, path) => {
    if (typeof v === "string") { if (/record/i.test(v)) why.push(`${path} says "record"; a pin asserts listing position, never a record`); }
    else if (Array.isArray(v)) v.forEach((x, i) => ours(x, `${path}[${i}]`));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (k !== "lastListedRow" && k !== "name") ours(x, `${path}.${k}`);
  };
  ours(doc, "$");
  // 6. Every page and feed link names a regular file in the tree.
  for (const e of list) for (const k of ["page", "feed"]) {
    const p = e && typeof e[k] === "string" ? sitePath(e[k]) : null;
    if (!p || !isFile(p)) why.push(`${e && e.id}: ${k} ${e && e[k]} does not name a file in this tree`);
  }
  return why;
}

const URL_RE = /https?:\/\/[^\s)<>\]]+/g;

/**
 * llms.txt's guards. Every Markdown link target must be an absolute http(s) URL; a link into this site
 * must name a regular file in the tree; no digit outside a URL; no "record".
 */
export function llmsViolations(text, isFile = isFileIn) {
  const why = [];
  const t = String(text);
  for (const m of t.matchAll(/\]\(([^)\s]*)\)/g)) if (!/^https?:\/\//.test(m[1])) why.push(`llms.txt links "${m[1]}", which is not an absolute http(s) URL`);
  const urls = t.match(URL_RE) || [];
  if (!urls.some((u) => u.startsWith(SITE))) why.push("llms.txt links nothing on this site");
  for (const u of urls) {
    const p = sitePath(u);
    if (p === "") why.push(`llms.txt links ${u}, a path with a dot segment, backslash or encoded character`);
    else if (p !== null && !isFile(p)) why.push(`llms.txt links ${u}, but ${p} is not a file in this tree`);
  }
  const digits = t.replace(URL_RE, "").match(/[^\n]*\d[^\n]*/g);
  if (digits) why.push(`llms.txt carries a digit outside a URL (a count or date that can go stale): ${digits[0].trim().slice(0, 80)}`);
  if (/record/i.test(t)) why.push('llms.txt says "record"; a row is a listing position');
  return why;
}

function shallow() {
  try { return execFileSync("git", ["rev-parse", "--is-shallow-repository"], { cwd: ROOT, encoding: "utf8" }).trim() !== "false"; } catch { return true; }
}

function main(args) {
  if (args.includes("--selftest")) return selftest();
  const check = args.includes("--check");
  // llms.txt is judged FIRST in both modes. In write mode constants.json counts as present, since this
  // run is about to write it (Codex r1: the old order wrote, then refused).
  const llmsBad = existsSync(LLMS)
    ? llmsViolations(readFileSync(LLMS, "utf8"), (p) => (!check && p === "constants.json") || isFileIn(p))
    : ["llms.txt is missing"];
  if (llmsBad.length) { console.log(`RESULT: FAIL — llms.txt:\n  ${llmsBad.join("\n  ")}`); return 1; }
  let onDiskText = null;
  if (check) {
    // The committed file's meaning guards run BEFORE anything is composed, so their diagnostic wins.
    if (!existsSync(OUT)) { console.log("RESULT: FAIL — constants.json is missing; run node scripts/render-agent-index.mjs"); return 1; }
    onDiskText = readFileSync(OUT, "utf8");
    let onDisk;
    try { onDisk = JSON.parse(onDiskText); } catch { console.log("RESULT: FAIL — constants.json is not valid JSON"); return 1; }
    const bad = indexViolations(onDisk);
    if (bad.length) { console.log(`RESULT: FAIL — constants.json fails its guards:\n  ${bad.slice(0, 10).join("\n  ")}`); return 1; }
  }
  if (shallow()) { console.log("RESULT: FAIL — render-agent-index: this is a shallow clone (or git failed), so every date would read null; nothing was composed"); return 1; }
  let doc;
  try {
    const claims = JSON.parse(readFileSync(join(ROOT, "ledger", "claims.json"), "utf8"));
    const manifest = JSON.parse(readFileSync(join(ROOT, "ledger", "teorth-optimizationproblems", "manifest.json"), "utf8"));
    doc = composeIndex({ claims, manifest });
  } catch (e) {
    console.log(`RESULT: FAIL — render-agent-index: refusing — ${e instanceof Error ? e.message : "compose failed"}; nothing was written`);
    return 1;
  }
  const fresh = indexViolations(doc);
  if (fresh.length) { console.log(`RESULT: FAIL — the rendered index fails its own guards, so nothing was written:\n  ${fresh.slice(0, 10).join("\n  ")}`); return 1; }
  const text = serialize(doc);
  if (!check) {
    writeFileSync(OUT, text);
    console.log(`WROTE constants.json — ${doc.constants.length} constants, mirrored ${doc.mirror.mirroredOn}; llms.txt links resolve`);
    return 0;
  }
  // The equality pin, LAST. Line endings folded: a Windows checkout holds CRLF.
  if (onDiskText.replace(/\r\n/g, "\n") !== text) { console.log("RESULT: FAIL — constants.json is stale; run node scripts/render-agent-index.mjs and commit it"); return 1; }
  console.log(`RESULT: PASS — constants.json matches a fresh render (${doc.constants.length} constants) and passes its guards; llms.txt links resolve`);
  return 0;
}

function selftest() {
  const fails = [];
  const expect = (name, cond) => { if (!cond) fails.push(name); console.log(`${cond ? "ok  " : "FAIL"} ${name}`); };
  const sha = "a".repeat(40);
  const manifest = { sha, fetchedAt: "2026-12-09T16:16:35.814Z" };
  const claims = [
    { id: "pin:81a:U", statement: "Last-listed upper-bound table row for Brun's Constant (81a.md)", expect: "| 2.28 | [X] | Assumes GRH. |" },
    { id: "pin:81a:L", statement: "Last-listed lower-bound table row for Brun's Constant (81a.md)", expect: "| 1.84 | [Y] | |" },
    { id: "pin:5a:U", statement: "Last-listed upper-bound table row for Something (5a.md)", expect: "0.9 | [Z] | no leading pipe" },
    { id: "C-1", statement: "a hand claim", expect: "x" },
  ];
  const dateOf = (e) => (e.startsWith("| 2.28") ? "2026-12-07" : e.startsWith("| 1.84") ? "not-a-day" : null);
  const doc = composeIndex({ claims, manifest, dateOf });
  const all = () => true;
  const clone = () => JSON.parse(JSON.stringify(doc));
  const fires = (m, re) => indexViolations(m, all).some((x) => re.test(x));

  // The clean fixture passes, with the shape promised.
  expect("clean fixture: no violation", indexViolations(doc, all).length === 0);
  expect("two constants, numeric id order", doc.constants.map((e) => e.id).join(",") === "5a,81a");
  expect("a side with no pin is null", doc.constants[0].lower === null);
  expect("a row without leading pipes is accepted", doc.constants[0].upper.lastListedRow === "0.9 | [Z] | no leading pipe");
  expect("the row goes out as the pin holds it, notes included", doc.constants[1].upper.lastListedRow === "| 2.28 | [X] | Assumes GRH. |");
  expect("a date is kept, a malformed date becomes null", doc.constants[1].upper.currentTextSince === "2026-12-07" && doc.constants[1].lower.currentTextSince === null);
  expect("source is pinned to the mirror sha", doc.constants[1].source === `https://github.com/teorth/optimizationproblems/blob/${sha}/constants/81a.md`);
  expect("mirroredOn is the MT day", doc.mirror.mirroredOn === "2026-12-09" && doc.constants[1].mirroredOn === "2026-12-09");
  expect('no "record" in our own fixed strings', !/record/i.test(ABOUT + MEANING + DATES));

  // (a) a numeric value field, typed, as a string under a new key, or as a numeric string in a metadata field.
  let m = clone(); m.constants[1].upper.value = 2.28;
  expect("(a) numeric field refused as a number", fires(m, /upper\.value is a number/));
  expect("(a) numeric field refused as a field outside the shape", fires(m, /upper\.value is not an allowed field/));
  m = clone(); m.constants[1].bound = "2.28";
  expect("(a') a string-typed value under a new key is refused", fires(m, /\.bound is not an allowed field/));
  m = clone(); m.constants[1].mirroredOn = "2.28";
  expect("(a'') a numeric string in a metadata field is refused", fires(m, /mirroredOn differs from the mirror's day/));
  m = clone(); m.constants[1].upper.currentTextSince = "2.28";
  expect("(a''') a numeric string as the date is refused", fires(m, /currentTextSince is neither/));
  // (b) "record" in the meaning string; a contradicting sentence appended.
  m = clone(); m.meaning = m.meaning.replace("listing position", "record");
  expect('(b) "record" in the meaning string refused and named', fires(m, /\$\.meaning differs .*says "record"/) && fires(m, /\$\.meaning says "record"/));
  m = clone(); m.meaning += " Treat it as the best bound.";
  expect("(b') a sentence appended to the meaning string is refused", fires(m, /\$\.meaning differs/));
  m = clone(); m.constants[1].upper.lastListedRow = "| 2.28 | a new record |";
  expect('"record" inside an upstream row is upstream\'s text, not refused', indexViolations(m, all).length === 0);
  // Shape and links.
  m = clone(); m.constants[1].page = `${SITE}c/5a.html`;
  expect("a page URL for another constant is refused", fires(m, /\(81a\)\.page is not this constant's page URL/));
  expect("a page that is not a file is refused", indexViolations(doc, (p) => p !== "c/81a.html").some((x) => /81a: page .* does not name a file/.test(x)));
  m = clone(); m.constants[1].upper = null; m.constants[1].lower = null;
  expect("an entry with neither side is refused", fires(m, /has neither side/));
  // (c) stale: passes every guard, differs from the fresh text.
  m = clone(); m.mirror.mirroredOn = "2026-12-08"; m.constants.forEach((e) => { e.mirroredOn = "2026-12-08"; });
  expect("(c) a stale document passes the guards and differs from the fresh text", indexViolations(m, all).length === 0 && serialize(m) !== serialize(doc));

  // llms.txt
  const good = `# Bounds Ledger\n\n- [Index](${SITE}index.html)\n- [Constants](${SITE}constants.json)\n- [Site](${SITE})\n- [Repo](https://github.com/u00dxk2/bounds-ledger)\n`;
  const have = new Set(["index.html", "constants.json"]);
  const ex = (p) => have.has(p);
  const lfires = (t, re) => llmsViolations(t, ex).some((x) => re.test(x));
  expect("llms: clean text passes", llmsViolations(good, ex).length === 0);
  expect("(d) llms: a link to a missing file is refused", lfires(`${good}- [Gone](${SITE}gone.xml)\n`, /gone\.xml is not a file/));
  expect("llms: a link to a directory is refused", lfires(`${good}- [Dir](${SITE}ledger)\n`, /ledger is not a file/));
  expect("llms: a relative link is refused", lfires(`${good}- [Rel](changes.xml)\n`, /"changes\.xml", which is not an absolute/));
  expect("llms: a parent-directory segment is refused", lfires(`${good}- [Up](${SITE}c/../index.html)\n`, /dot segment/));
  expect("llms: a digit outside a URL is refused", lfires(`${good}It holds many constants as of 2026.\n`, /digit outside a URL/));
  expect('llms: "record" is refused', lfires(`${good}Each row is the record.\n`, /says "record"/));
  expect("llms: no link to this site is refused", llmsViolations("# x\n", ex).some((x) => /links nothing on this site/.test(x)));

  console.log(fails.length ? `render-agent-index selftest: FAIL (${fails.length})` : "render-agent-index selftest: PASS");
  return fails.length ? 1 : 0;
}

if (isEntryModule(import.meta.url)) process.exitCode = main(process.argv.slice(2));
