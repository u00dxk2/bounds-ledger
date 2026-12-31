#!/usr/bin/env node
/**
 * render-agent-index — constants.json and llms.txt, for AI agents reading the site.
 *
 * WHAT IT WRITES. `constants.json` at the repository root, which GitHub Pages serves beside index.html.
 * One entry per constant page: its id, its name (the plain title the c/ page shows as its heading), the
 * page and feed URLs, the mirrored file's path, upstream's source file at the mirrored commit, the day the
 * mirror was taken, and for each side (upper, lower) that has a pin, the LAST-LISTED table row as the
 * generated pin holds it (ledger/claims.json, `pin:<id>:U` and `pin:<id>:L`; extract-pins trims the
 * whitespace around a row), with `currentTextSince`, the date the c/ page shows for that row.
 * And `llms.txt`, from the fixed LLMS template below.
 *
 * WHAT IT NEVER WRITES, and why (A-113, 2026-11-26). No bound value is lifted out of a row: two Codex
 * claims rounds refuted that shape (a row's own note can make it conditional, as 81a's GRH row is, and
 * the context can sit outside the row, in the table's prose, as 45a's and 52a's does). So the row goes
 * out WHOLE, as text, under a fixed MEANING string, and no field holds a number. Nor does any of OUR
 * wording say "record": a generated pin asserts LISTING POSITION (AGENTS.md § Conventions). Upstream's
 * rows keep upstream's words, "record" included (five rows on 2026-12-09); David ruled that the same day
 * (paraphrased: keep them as upstream wrote them).
 *
 * CLAIMS LESS, by review (2026-12-09). Round 1 refuted a published change kind and its legend; round 2
 * refuted the narrowed date, feed and link wording a second time. Rule 2 (stop patching on the second
 * appearance), so the shape changed: no change kind at all; DATES describes the date by what
 * lookup.mjs lastChangeMeta returns and points at the page that shows it; llms.txt is no longer
 * hand-written and parsed but GENERATED from a template whose links come from a fixed list of files, so
 * there is no link matcher left to fool, and --check compares the file with the template.
 *
 * DATES READ COMMITTED HISTORY (lookup.mjs lastChangeMeta), as the c/ pages do: a pin-moving resnap needs
 * this script again AFTER its commit, like render-site and render-constant-pages (AGENTS.md, resnap).
 * A shallow clone is refused: its history reads are not reliable.
 *
 * GUARD ORDER. In --check the guards that carry the MEANING run first, on the files in the working tree
 * and before anything is composed (no number anywhere, no field outside the fixed shape, each field a
 * string of its stated form, the fixed strings exactly, no "record" in our own wording, every link a
 * file tracked at mode 100644 in the git index), and the equality pins against a fresh render run LAST, so a mutation
 * names the property it broke rather than only "stale". BLIND TO, stated: whether a title or a row from
 * upstream says something misleading (it is copied, not judged); whether a fresh render is right when the
 * renderer and the file agree.
 *
 *   node scripts/render-agent-index.mjs            # write llms.txt and constants.json
 *   node scripts/render-agent-index.mjs --check    # exit 1 if either file fails its guards or is stale
 *   node scripts/render-agent-index.mjs --selftest # offline; proves each refusal fires
 */
import { readFileSync, writeFileSync, lstatSync, renameSync, unlinkSync, mkdtempSync, symlinkSync, linkSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname, resolve, sep, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { isEntryModule } from "./lib/entry-module.mjs";
import { pinsFor, lastChangeMeta, realDay } from "./lookup.mjs";
import { constantIds, titleFrom } from "./render-site.mjs";
import { mirrorDate } from "./render-constant-pages.mjs";
import { plainTitle } from "./lib/plain-titles.mjs";
import { loadStrongerNotes, noteFor } from "./stronger-rows.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const SITE = "https://u00dxk2.github.io/bounds-ledger/";
const UPSTREAM = "https://github.com/teorth/optimizationproblems";
const REPO_URL = "https://github.com/u00dxk2/bounds-ledger";
const MIRROR_DIR = "ledger/teorth-optimizationproblems/constants/";
const OUT = join(ROOT, "constants.json");
const LLMS = join(ROOT, "llms.txt");

// Narrowed on two claims passes (2026-12-09): the job is SCHEDULED daily, it compares mirrored files with
// line endings folded, and the workflow TRIES to open an issue.
export const ABOUT =
  "Bounds Ledger: a mirror of teorth/optimizationproblems, a community table of upper and lower bounds on mathematical constants. A job is scheduled once a day to compare the mirror with upstream; if it finds a difference after converting CRLF line endings to LF, the job fails and the workflow tries to open a public issue.";

// The fixed reading of every lastListedRow, compared EXACTLY (Codex r1: a clause check passed a meaning
// string with a contradicting sentence appended).
export const MEANING =
  "lastListedRow is the row that was last in that side's bounds table in our copy of teorth/optimizationproblems, taken at the commit this file names, as text, with whatever reference and notes the row carries. That is a listing position, not necessarily the best bound: upstream keeps earlier and weaker rows in many tables, and a row can depend on a hypothesis or a definition stated in its notes or in the text around the table. The rows come from upstream's tables and the names are upstream's titles, some written here in plain text; neither is this ledger's judgment. Some sides also carry strongerRowAbove, a higher row of the same table that lists a stronger bound, and strongerRowNote, which says what the source says about that row. We add them only where we have read the table, so a side without them may still have a stronger row above it. When a row names a source, read the row with the constant's page and the upstream source file before citing that source.";

export const DATES =
  "currentTextSince is the date the constant's page shows beside that row. It comes from this ledger's own commit history, not upstream's: the author date of the newest commit on this ledger's main line where more of its claims held that exact row text than in the commit before. It can be the day this ledger started tracking the row. It is null when no such commit is found, the history could not be read, or that date is not a valid YYYY-MM-DD day.";

// llms.txt, generated. Each link is [label, repo-relative file or null for the repository, description].
export const LLMS_LINKS = [
  ["Index of all constants", "index.html", "one row per constant, with links to each constant's page."],
  ["constants.json", "constants.json", "the same constants as JSON, with each page's address, its feed, upstream's source file at the mirrored commit, and each last-listed row as text. It holds no bound values as numbers; read its \"meaning\" and \"dates\" fields first."],
  ["changes.xml", "changes.xml", "an Atom feed of changes to the first cell of the pinned rows of the constants on the index, read from this ledger's own history. The feed's description says what produces an entry. Each constant page links its own feed too."],
  ["sitemap.xml", "sitemap.xml", "the index, every constant page and the site's other main pages."],
  ["Source repository", null, "the code, the mirror and the daily check."],
];
export function llmsText() {
  const links = LLMS_LINKS.map(([label, file, desc]) => `- [${label}](${file === null ? REPO_URL : SITE + file}): ${desc}`).join("\n");
  return `# Bounds Ledger

> ${ABOUT.replace(/^Bounds Ledger: a/, "A")}

## What a row means

Each constant has a page showing, for each side that has one, the row that was last in upstream's upper-bound table and the row that was last in its lower-bound table when our copy was taken, as text with whatever reference and notes the row carries. That is a listing position, not necessarily the best bound: upstream keeps earlier and weaker rows in many tables, and a row can depend on a hypothesis or a definition stated in its notes or in the text around the table. Where we have read a table and found a stronger bound in a higher row, a line beside the row says so; a row without that line may still have a stronger row above it. Read the row with its notes, and the upstream source file, before citing it.

## How to cite a constant

When a row names a source, cite that source rather than this ledger. Each constant page links upstream's source file and has a "Cite this constant" block naming the constant, the upstream commit the rows were mirrored at, and the page's address. Upstream may have changed since that commit; the page says when the mirror was taken.

## Files

${links}
`;
}

const TOP_KEYS = ["about", "meaning", "dates", "mirror", "constants"];
const MIRROR_KEYS = ["repository", "sha", "mirroredOn"];
const ENTRY_KEYS = ["id", "name", "page", "feed", "mirroredPath", "source", "mirroredOn", "upper", "lower"];
const SIDE_KEYS = ["lastListedRow", "currentTextSince"];
const NOTE_KEYS = ["strongerRowAbove", "strongerRowNote"]; // A-161: both or neither
const ID = /^[0-9]{1,3}[a-z]$/;
const SHA = /^[0-9a-f]{40}$/;
const isStr = (v) => typeof v === "string";
const isDay = (v) => isStr(v) && realDay(v);

/** The index document. `dateOf(expect)` returns a YYYY-MM-DD or null; injected so the selftest needs no git. */
export function composeIndex({ claims, manifest, dateOf = (expect) => lastChangeMeta(expect, ROOT).date, stronger = loadStrongerNotes(ROOT) }) {
  const sha = manifest.sha;
  if (!isStr(sha) || !SHA.test(sha)) throw new Error("the manifest's sha is not a 40-hex commit id");
  const mirroredOn = mirrorDate(manifest.fetchedAt);
  if (!mirroredOn) throw new Error("the manifest's fetchedAt does not parse as a date");
  const side = (pin, id, which) => {
    if (!pin) return null;
    // A table row, with or without leading pipes (22c's tables have none; extract-pins accepts both).
    if (!isStr(pin.expect) || !pin.expect.trim() || !pin.expect.includes("|")) throw new Error(`${pin.id}: expect is not a table row`);
    const d = dateOf(pin.expect);
    const n = noteFor(stronger, id, which, pin.expect);
    return { lastListedRow: pin.expect, currentTextSince: isDay(d) ? d : null, ...(n ? { strongerRowAbove: n.strongerRow, strongerRowNote: n.text } : {}) };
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
      upper: side(upper, id, "upper"),
      lower: side(lower, id, "lower"),
    };
  });
  return { about: ABOUT, meaning: MEANING, dates: DATES, mirror: { repository: UPSTREAM, sha, mirroredOn }, constants };
}

export const serialize = (doc) => `${JSON.stringify(doc, null, 2)}\n`;

// CLAIMS LESS, by review (A-124, 2026-12-12). Round 4 reproduced two faults in the realpath containment
// check (a case-folded comparison; a link swapped in after the guard), the third round on that guard class,
// so the shape changed instead of a fourth patch:
//   WRITE MODE promises only that a path is LEXICALLY inside the tree and lstat calls it a regular file
//   (not a symlink, not a folder). It does not ask where links lead.
//   --CHECK answers every link question from the GIT INDEX: a path counts only when the index holds it at
//   stage 0 with mode 100644. Untracked, a symlink (120000), executable (100755), a gitlink: refused.
const isLexicalFile = (p) => {
  const abs = resolve(ROOT, p);
  if (!abs.startsWith(resolve(ROOT) + sep)) return false;
  try { return lstatSync(abs).isFile(); } catch { return false; }
};

/** path -> mode for every stage-0 index entry, or null when the index cannot be read (never an empty map). */
export function readIndexModes(run = () => execFileSync("git", ["ls-files", "-s", "-z"], { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 })) {
  let out;
  try { out = run(); } catch { return null; }
  if (typeof out !== "string") return null;
  const modes = new Map();
  for (const rec of out.split("\0")) {
    const m = /^([0-7]{6}) [0-9a-f]{40,64} ([0-3])\t([\s\S]+)$/.exec(rec);
    if (m && m[2] === "0") modes.set(m[3], m[1]);
  }
  return modes;
}
export const indexFile = (modes) => (p) => modes.get(p) === "100644";

// An output path is writable only when nothing is there or a regular file is. ANY lstat error other than
// ENOENT refuses (A-124: every error used to read as "nothing there", so an EACCES reached the write).
const outputRefusal = (abs, lstat = lstatSync) => {
  let st;
  try { st = lstat(abs); } catch (e) {
    const code = e && typeof e.code === "string" ? e.code : "an error";
    return code === "ENOENT" ? null : `could not be inspected (${code}), so it is refused`;
  }
  return st.isFile() ? null : "is not a regular file (a symlink or a folder?)";
};

// Every write goes to a fresh temp file in the SAME folder (flag wx: it never opens an existing path), then
// is renamed over the target. rename replaces whatever entry is at the target, a symlink included, and never
// follows it, so a link swapped in after outputRefusal ran redirects nothing (A-124; Codex r4 reproduced it).
function writeOutput(abs, text) {
  const tmp = join(dirname(abs), `.${basename(abs)}.${process.pid}.${Date.now()}.tmp`);
  writeFileSync(tmp, text, { flag: "wx" });
  try { renameSync(tmp, abs); } catch (e) { try { unlinkSync(tmp); } catch { /* the rename's error is the one to report */ } throw e; }
}

/**
 * The meaning-carrying guards on an index document. `isFile(path)` answers for a repo-relative path.
 * These run before any equality comparison, and each names the property it broke.
 */
export function indexViolations(doc, isFile = isLexicalFile) {
  const why = [];
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return ["the document is not a JSON object"];
  // 1. No number anywhere: a typed number is a lifted value, whatever its key is called.
  const walk = (v, path) => {
    if (typeof v === "number" || typeof v === "boolean") why.push(`${path} is a ${typeof v}; the index publishes no numeric or flag field`);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  walk(doc, "$");
  // 2. Exactly the fixed shape: no key outside it, none missing.
  const keys = (obj, allowed, path) => {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) { why.push(`${path} is not an object`); return false; }
    for (const k of Object.keys(obj)) if (!allowed.includes(k)) why.push(`${path}.${k} is not an allowed field (allowed: ${allowed.join(", ")})`);
    for (const k of allowed) if (!(k in obj)) why.push(`${path}.${k} is missing`);
    return true;
  };
  keys(doc, TOP_KEYS, "$");
  // 3. The fixed strings, exactly (a contradicting sentence appended to MEANING must not pass).
  if (doc.meaning !== MEANING) why.push(`$.meaning differs from the fixed meaning string${isStr(doc.meaning) && /record/i.test(doc.meaning) ? ' (it says "record")' : ""}`);
  if (doc.about !== ABOUT) why.push("$.about differs from the fixed about string");
  if (doc.dates !== DATES) why.push("$.dates differs from the fixed dates string");
  // 4. Each field a STRING of its stated form (strict types: a one-element array must not coerce).
  const mirrorOk = keys(doc.mirror, MIRROR_KEYS, "$.mirror");
  if (mirrorOk) {
    if (doc.mirror.repository !== UPSTREAM) why.push("$.mirror.repository is not upstream's repository");
    if (!isStr(doc.mirror.sha) || !SHA.test(doc.mirror.sha)) why.push("$.mirror.sha is not a 40-hex commit id");
    if (!isDay(doc.mirror.mirroredOn)) why.push("$.mirror.mirroredOn is not a real YYYY-MM-DD day");
  }
  const sha = mirrorOk && isStr(doc.mirror.sha) ? doc.mirror.sha : null;
  const list = Array.isArray(doc.constants) ? doc.constants : (why.push("$.constants is not an array"), []);
  if (Array.isArray(doc.constants) && list.length === 0) why.push("$.constants is empty");
  list.forEach((e, i) => {
    const at = `$.constants[${i}]${e && isStr(e.id) ? ` (${e.id})` : ""}`;
    if (!keys(e, ENTRY_KEYS, at)) return;
    if (!isStr(e.id) || !ID.test(e.id)) { why.push(`${at}.id is not a constant id`); return; }
    const id = e.id;
    if (!isStr(e.name) || !e.name.trim()) why.push(`${at}.name is not a non-empty string`);
    if (e.page !== `${SITE}c/${id}.html`) why.push(`${at}.page is not this constant's page URL`);
    if (e.feed !== `${SITE}c/${id}.xml`) why.push(`${at}.feed is not this constant's feed URL`);
    if (e.mirroredPath !== `${MIRROR_DIR}${id}.md`) why.push(`${at}.mirroredPath is not this constant's mirrored path`);
    if (!sha || e.source !== `${UPSTREAM}/blob/${sha}/constants/${id}.md`) why.push(`${at}.source is not upstream's file at the mirrored sha`);
    if (!mirrorOk || e.mirroredOn !== doc.mirror.mirroredOn) why.push(`${at}.mirroredOn differs from the mirror's day`);
    if (e.upper === null && e.lower === null) why.push(`${at} has neither side`);
    for (const s of ["upper", "lower"]) {
      if (e[s] === null) continue;
      const noted = e[s] && typeof e[s] === "object" && NOTE_KEYS.some((k) => k in e[s]);
      if (!keys(e[s], noted ? [...SIDE_KEYS, ...NOTE_KEYS] : SIDE_KEYS, `${at}.${s}`)) continue;
      if (noted) for (const k of NOTE_KEYS) if (!isStr(e[s][k]) || !e[s][k].trim()) why.push(`${at}.${s}.${k} is not a non-empty string`);
      // Claims only what it checks: a string holding a cell separator. The row's CONTENT is the equality pin's job.
      if (!isStr(e[s].lastListedRow) || !e[s].lastListedRow.includes("|")) why.push(`${at}.${s}.lastListedRow is not a string holding a cell separator`);
      if (e[s].currentTextSince !== null && !isDay(e[s].currentTextSince)) why.push(`${at}.${s}.currentTextSince is neither a real YYYY-MM-DD day nor null`);
    }
  });
  // 5. Our own wording never says "record". Exempt: the rows and the names, which are upstream's.
  const ours = (v, path) => {
    if (isStr(v)) { if (/record/i.test(v)) why.push(`${path} says "record"; a pin asserts listing position, never a record`); }
    else if (Array.isArray(v)) v.forEach((x, i) => ours(x, `${path}[${i}]`));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (k !== "lastListedRow" && k !== "strongerRowAbove" && k !== "name") ours(x, `${path}.${k}`);
  };
  ours(doc, "$");
  // 6. Every page and feed names a regular file in the tree. Only the EXPECTED path for a valid id is ever
  // looked up, so a rejected value never reaches the filesystem or a diagnostic (Codex r3: an object with a
  // broken toString threw here, and a ../ path was probed).
  for (const e of list) {
    if (!e || !isStr(e.id) || !ID.test(e.id)) continue;
    for (const [k, file] of [["page", `c/${e.id}.html`], ["feed", `c/${e.id}.xml`]]) {
      if (e[k] === `${SITE}${file}` && !isFile(file)) why.push(`${e.id}: ${k} ${file} is not a regular file in this tree`);
    }
  }
  return why;
}

/**
 * llms.txt's meaning guards, on the TEMPLATE (the file is then compared with it): every linked file is a
 * regular file in the tree; no digit outside a URL (a digit check: a number in words passes); no "record".
 */
export function llmsViolations(text, isFile = isLexicalFile) {
  const why = [];
  for (const [, file] of LLMS_LINKS) if (file !== null && !isFile(file)) why.push(`llms.txt links ${file}, which is not a regular file in this tree`);
  const t = String(text);
  const digits = t.replace(/https?:\/\/\S+?(?=\)|\s|$)/g, "").match(/[^\n]*\d[^\n]*/g);
  if (digits) why.push(`llms.txt carries a digit outside a URL (a count or date that can go stale): ${digits[0].trim().slice(0, 80)}`);
  if (/record/i.test(t)) why.push('llms.txt says "record"; a row is a listing position');
  return why;
}

function shallow() {
  try { return execFileSync("git", ["rev-parse", "--is-shallow-repository"], { cwd: ROOT, encoding: "utf8" }).trim() !== "false"; } catch { return true; }
}

const lf = (s) => s.replace(/\r\n/g, "\n");

function main(args) {
  if (args.includes("--selftest")) return selftest();
  const check = args.includes("--check");
  // --check reads every link answer from the git index; an unreadable index refuses, never reads as empty.
  let inTree = isLexicalFile;
  if (check) {
    const modes = readIndexModes();
    if (!modes) { console.log("RESULT: FAIL — render-agent-index --check could not read the git index (git ls-files -s), so no link can be answered"); return 1; }
    inTree = indexFile(modes);
  }
  // llms.txt first, in both modes. In write mode constants.json counts as present (this run writes it).
  const llms = llmsText();
  const llmsBad = llmsViolations(llms, (p) => (!check && p === "constants.json") || inTree(p));
  if (llmsBad.length) { console.log(`RESULT: FAIL — llms.txt:\n  ${llmsBad.join("\n  ")}`); return 1; }
  for (const [name, path] of [["constants.json", OUT], ["llms.txt", LLMS]]) {
    const why = outputRefusal(path);
    if (why) { console.log(`RESULT: FAIL — ${name} ${why}; nothing was written`); return 1; }
  }
  let onDiskText = null;
  if (check) {
    // Both files must be tracked at mode 100644 AND be a regular file on disk before either is read.
    for (const name of ["llms.txt", "constants.json"]) {
      if (!inTree(name) || !isLexicalFile(name)) { console.log(`RESULT: FAIL — ${name} is missing, or is not a regular file tracked at mode 100644 in the git index; run node scripts/render-agent-index.mjs and commit it`); return 1; }
    }
    if (lf(readFileSync(LLMS, "utf8")) !== llms) { console.log("RESULT: FAIL — llms.txt differs from the template in render-agent-index.mjs; run node scripts/render-agent-index.mjs and commit it"); return 1; }
    // The file's meaning guards run BEFORE anything is composed, so their diagnostic wins.
    onDiskText = readFileSync(OUT, "utf8");
    let onDisk;
    try { onDisk = JSON.parse(onDiskText); } catch { console.log("RESULT: FAIL — constants.json is not valid JSON"); return 1; }
    const bad = indexViolations(onDisk, inTree);
    if (bad.length) { console.log(`RESULT: FAIL — constants.json fails its guards:\n  ${bad.slice(0, 10).join("\n  ")}`); return 1; }
  }
  if (shallow()) { console.log("RESULT: FAIL — render-agent-index: this is a shallow clone (or git failed), so the history-derived dates are not reliable; nothing was composed"); return 1; }
  let doc;
  try {
    const claims = JSON.parse(readFileSync(join(ROOT, "ledger", "claims.json"), "utf8"));
    const manifest = JSON.parse(readFileSync(join(ROOT, "ledger", "teorth-optimizationproblems", "manifest.json"), "utf8"));
    doc = composeIndex({ claims, manifest });
  } catch (e) {
    console.log(`RESULT: FAIL — render-agent-index: refusing — ${e instanceof Error ? e.message : "compose failed"}; nothing was written`);
    return 1;
  }
  const fresh = indexViolations(doc, (p) => (!check && p === "constants.json") || inTree(p));
  if (fresh.length) { console.log(`RESULT: FAIL — the rendered index fails its own guards, so nothing was written:\n  ${fresh.slice(0, 10).join("\n  ")}`); return 1; }
  const text = serialize(doc);
  if (!check) {
    writeOutput(LLMS, llms);
    writeOutput(OUT, text);
    console.log(`WROTE llms.txt and constants.json — ${doc.constants.length} constants, mirrored ${doc.mirror.mirroredOn}`);
    return 0;
  }
  // The equality pin, LAST. Line endings folded: a Windows checkout holds CRLF.
  if (lf(onDiskText) !== text) { console.log("RESULT: FAIL — constants.json is stale; run node scripts/render-agent-index.mjs and commit it"); return 1; }
  console.log(`RESULT: PASS — constants.json matches a fresh render (${doc.constants.length} constants) and passes its guards; llms.txt matches its template and its links are regular files`);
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
  const dateOf = (e) => (e.startsWith("| 2.28") ? "2026-12-07" : e.startsWith("| 1.84") ? "2026-02-31" : null);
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
  expect("a real date is kept; an impossible one becomes null", doc.constants[1].upper.currentTextSince === "2026-12-07" && doc.constants[1].lower.currentTextSince === null);
  expect("source is pinned to the mirror sha", doc.constants[1].source === `https://github.com/teorth/optimizationproblems/blob/${sha}/constants/81a.md`);
  expect("mirroredOn is the MT day", doc.mirror.mirroredOn === "2026-12-09" && doc.constants[1].mirroredOn === "2026-12-09");
  expect('no "record" in our own fixed strings or the llms template', !/record/i.test(ABOUT + MEANING + DATES + llmsText()));

  // (a) a numeric value field: typed, as a string under a new key, or hidden in a metadata field.
  let m = clone(); m.constants[1].upper.value = 2.28;
  expect("(a) numeric field refused as a number", fires(m, /upper\.value is a number/));
  expect("(a) numeric field refused as a field outside the shape", fires(m, /upper\.value is not an allowed field/));
  m = clone(); m.constants[1].bound = "2.28";
  expect("(a') a string-typed value under a new key is refused", fires(m, /\.bound is not an allowed field/));
  m = clone(); m.constants[1].mirroredOn = "2.28";
  expect("(a'') a numeric string in a metadata field is refused", fires(m, /mirroredOn differs from the mirror's day/));
  m = clone(); m.constants[1].upper.currentTextSince = "2.28";
  expect("(a''') a numeric string as the date is refused", fires(m, /currentTextSince is neither/));
  // Strict types and real days (Codex r2: one-element arrays coerced; 2026-02-31 passed).
  m = clone(); m.constants[1].id = ["81a"];
  expect("a one-element array as an id is refused", fires(m, /\.id is not a constant id/));
  m = clone(); m.mirror.sha = [sha];
  expect("a one-element array as the sha is refused", fires(m, /mirror\.sha is not a 40-hex/));
  m = clone(); m.constants[1].upper.currentTextSince = ["2026-12-07"];
  expect("a one-element array as a date is refused", fires(m, /currentTextSince is neither/));
  m = clone(); m.constants[1].upper.currentTextSince = "2026-02-31";
  expect("an impossible calendar day is refused", fires(m, /currentTextSince is neither/));
  m = clone(); delete m.constants[0].lower;
  expect("a missing side key is refused", fires(m, /\(5a\)\.lower is missing/));
  m = clone(); m.constants = [];
  expect("an empty constants list is refused", fires(m, /constants is empty/));
  m = clone(); m.mirror.sha = { toString: 5 };
  let threw = false; try { indexViolations(m, all); } catch { threw = true; }
  expect("an object with a broken toString is refused, not thrown", !threw && fires(m, /mirror\.sha is not a 40-hex/));
  // (b) "record" in the meaning string; a contradicting sentence appended.
  m = clone(); m.meaning = m.meaning.replace("listing position", "record");
  expect('(b) "record" in the meaning string refused and named', fires(m, /\$\.meaning differs .*says "record"/) && fires(m, /\$\.meaning says "record"/));
  m = clone(); m.meaning += " Treat it as the best bound.";
  expect("(b') a sentence appended to the meaning string is refused", fires(m, /\$\.meaning differs/));
  m = clone(); m.constants[1].upper.lastListedRow = "| 2.28 | a new record |";
  expect('"record" inside an upstream row is upstream\'s text, not refused', indexViolations(m, all).length === 0);
  // A-161: a noted side carries both keys or neither, and the note is our wording.
  const noted = composeIndex({ claims, manifest, dateOf, stronger: new Map([["81a:upper", { shownRow: claims[0].expect, strongerRow: "| 2.1 | [W] | a record |", text: "A higher row lists a stronger upper bound." }]]) });
  expect("a noted side passes, and only that side changes", indexViolations(noted, all).length === 0 && noted.constants[1].upper.strongerRowAbove === "| 2.1 | [W] | a record |" && serialize({ ...noted, constants: noted.constants.map((c) => (c.id === "81a" ? { ...c, upper: doc.constants[1].upper } : c)) }) === serialize(doc));
  m = JSON.parse(JSON.stringify(noted)); delete m.constants[1].upper.strongerRowNote;
  expect("a stronger row without its note is refused", fires(m, /strongerRowNote is missing/));
  m = JSON.parse(JSON.stringify(noted)); m.constants[1].upper.strongerRowNote = "This is the record.";
  expect('"record" in a note is refused', fires(m, /strongerRowNote says "record"/));
  // Shape and links.
  m = clone(); m.constants[1].page = `${SITE}c/5a.html`;
  expect("a page URL for another constant is refused", fires(m, /\(81a\)\.page is not this constant's page URL/));
  expect("a page that is not a regular file is refused", indexViolations(doc, (p) => p !== "c/81a.html").some((x) => /81a: page c\/81a\.html is not a regular file/.test(x)));
  m = clone(); m.constants[1].page = { toString: 5 }; m.constants[1].feed = `${SITE}c/../x.xml`;
  const probed = [];
  let threw2 = false; let v2 = [];
  try { v2 = indexViolations(m, (p) => { probed.push(p); return true; }); } catch { threw2 = true; }
  expect("a malformed page or feed is refused without throwing and without probing its path", !threw2 && v2.some((x) => /\(81a\)\.page is not/.test(x)) && v2.some((x) => /\(81a\)\.feed is not/.test(x)) && !probed.some((p) => p.includes("..")));
  expect("an output path that is a folder is refused; an absent one is allowed", outputRefusal(ROOT) !== null && outputRefusal(join(ROOT, "no-such-output.json")) === null);
  expect("write mode: a path outside the tree, or a folder, is not a regular file", !isLexicalFile("../package.json") && !isLexicalFile("c") && isLexicalFile("package.json"));

  // A-124 (a): a link at the target is REPLACED, never written through. A real symlink where the platform
  // makes one (CI's Linux runner); where it refuses (Windows without the symlink privilege: EPERM, measured
  // 2026-12-12), a HARD link, which writeFileSync also writes through. Never skipped: a guard that skips is
  // a blind spot, so a platform that makes neither fails the selftest.
  const dir = mkdtempSync(join(tmpdir(), "render-agent-index-"));
  try {
    const victim = join(dir, "victim.txt");
    const target = join(dir, "constants.json");
    writeFileSync(victim, "victim bytes");
    let linked = null;
    try { symlinkSync(victim, target, "file"); if (lstatSync(target).isSymbolicLink()) linked = "symlink"; } catch { /* fall back below */ }
    if (!linked) { try { linkSync(victim, target); if (lstatSync(target).nlink === 2) linked = "hard link"; } catch { /* neither: fails below */ } }
    console.log(`     A-124 (a) fixture at the target: ${linked || "none could be made"}`);
    expect("A-124 (a) the fixture is a real link at the target (a symlink, or a hard link where symlinks are refused)", linked !== null);
    if (linked) {
      writeOutput(target, "fresh bytes");
      expect("A-124 (a) writing over a linked target leaves the link's other end untouched", readFileSync(victim, "utf8") === "victim bytes");
      expect("A-124 (a) the target is now a regular file holding the new bytes", !lstatSync(target).isSymbolicLink() && lstatSync(target).isFile() && readFileSync(target, "utf8") === "fresh bytes");
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  // The wiring: main writes ONLY through writeOutput (a revert at the call site is what a saboteur changes).
  const mainText = main.toString();
  expect("A-124 (a) main writes only through writeOutput, never writeFileSync", !/writeFileSync/.test(mainText) && mainText.includes("writeOutput(LLMS, llms)") && mainText.includes("writeOutput(OUT, text)"));

  // A-124 (b): any lstat error but ENOENT refuses.
  const throwing = (code) => () => { const e = new Error(code); e.code = code; throw e; };
  expect("A-124 (b) an lstat that throws EACCES refuses the output, naming EACCES", outputRefusal("x", throwing("EACCES")) === "could not be inspected (EACCES), so it is refused");
  expect("A-124 (b) an lstat that throws ENOENT allows the output (nothing is there)", outputRefusal("x", throwing("ENOENT")) === null);

  // A-124 (c): --check answers links from the git index; untracked and mode 120000 are refused (exit 1 in
  // main). The diagnostic lists the first ten violations, so in this two-path fixture each path is named.
  const modes = readIndexModes(() => `100644 ${"b".repeat(40)} 0\tc/81a.html\u0000120000 ${"c".repeat(40)} 0\tc/5a.html\u0000100644 ${"d".repeat(40)} 0\tc/5a.xml\u0000`);
  const v3 = indexViolations(doc, indexFile(modes));
  expect("A-124 (c) an index entry of mode 120000 is refused by name", v3.includes("5a: page c/5a.html is not a regular file in this tree"));
  expect("A-124 (c) a file absent from the index (untracked) is refused by name", v3.includes("81a: feed c/81a.xml is not a regular file in this tree"));
  expect("A-124 (c) a mode 100644 entry is accepted", !v3.some((x) => x.includes("c/81a.html")) && !v3.some((x) => x.includes("c/5a.xml")));
  expect("A-124 (c) an unreadable index is null, never an empty map", readIndexModes(() => { throw new Error("git failed"); }) === null);
  m = clone(); m.constants[1].upper = null; m.constants[1].lower = null;
  expect("an entry with neither side is refused", fires(m, /has neither side/));
  // (c) stale: passes every guard, differs from the fresh text.
  m = clone(); m.constants[1].upper.currentTextSince = "2026-12-06";
  expect("(c) a stale document passes the guards and differs from the fresh text", indexViolations(m, all).length === 0 && serialize(m) !== serialize(doc));

  // llms.txt: the template, its links, and its words.
  const t = llmsText();
  expect("llms: the template passes when every linked file exists", llmsViolations(t, all).length === 0);
  expect("llms: every link is absolute and on this site or the repository", [...t.matchAll(/\]\(([^)]*)\)/g)].every((x) => x[1].startsWith(SITE) || x[1] === REPO_URL));
  expect("(d) llms: a linked file that is missing is refused", llmsViolations(t, (p) => p !== "changes.xml").some((x) => /changes\.xml, which is not a regular file/.test(x)));
  expect("llms: a digit outside a URL is refused", llmsViolations(`${t}It holds many constants as of 2026.\n`, all).some((x) => /digit outside a URL/.test(x)));
  expect('llms: "record" is refused', llmsViolations(`${t}Each row is the record.\n`, all).some((x) => /says "record"/.test(x)));

  console.log(fails.length ? `render-agent-index selftest: FAIL (${fails.length})` : "render-agent-index selftest: PASS");
  return fails.length ? 1 : 0;
}

if (isEntryModule(import.meta.url)) process.exitCode = main(process.argv.slice(2));
