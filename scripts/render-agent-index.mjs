#!/usr/bin/env node
/**
 * render-agent-index — constants.json and the llms.txt check, for AI agents reading the site.
 *
 * WHAT IT WRITES. `constants.json` at the repository root, which GitHub Pages serves beside index.html.
 * One entry per constant page: its id, its name (the same plain title the c/ page shows as its heading),
 * the page and feed URLs, the mirrored file's path, upstream's source file at the mirrored commit, the
 * day the mirror was taken, and for each side (upper, lower) the LAST-LISTED table row copied verbatim
 * from the generated pin (ledger/claims.json, `pin:<id>:U` and `pin:<id>:L`), with the date and kind of
 * the last change this ledger saw to that row.
 *
 * WHAT IT NEVER WRITES, and why (A-113, 2026-11-26). No bound value is lifted out of a row: two Codex
 * claims rounds refuted that shape (a row's own note can make it conditional, as 81a's GRH row is, and
 * the context can sit outside the row, in the table's prose, as 45a's and 52a's does). So the row goes
 * out WHOLE, as text, under a fixed MEANING string, and no field holds a number. Nor does any of our
 * own wording say "record": a generated pin asserts LISTING POSITION (AGENTS.md § Conventions), never
 * that a row is the best bound.
 *
 * DATES READ COMMITTED HISTORY (lookup.mjs changeFor), as the c/ pages do: a pin-moving resnap needs
 * this script again AFTER its commit, like render-site and render-constant-pages (AGENTS.md, resnap).
 * A shallow clone is refused, since every date would read null.
 *
 * llms.txt is hand-written; this script only CHECKS it: every link into this site must name a file that
 * exists in the tree, and the text holds no digit outside its URLs (no count or date that can go stale)
 * and not the word "record".
 *
 * GUARD ORDER. In --check the guards that carry the MEANING run first, on the committed file (no
 * field outside the allowed keys, no number anywhere, the meaning string's required clauses, no
 * "record" in our own wording, every page and feed link resolves), and the equality pin against a
 * fresh render runs LAST, so a mutation names the property it broke rather than only "stale".
 *
 *   node scripts/render-agent-index.mjs            # write constants.json (and check llms.txt)
 *   node scripts/render-agent-index.mjs --check    # exit 1 if either fails its guards or constants.json is stale
 *   node scripts/render-agent-index.mjs --selftest # offline; proves each refusal fires
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { isEntryModule } from "./lib/entry-module.mjs";
import { pinsFor, changeFor } from "./lookup.mjs";
import { constantIds, titleFrom } from "./render-site.mjs";
import { mirrorDate } from "./render-constant-pages.mjs";
import { plainTitle } from "./lib/plain-titles.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const SITE = "https://u00dxk2.github.io/bounds-ledger/";
const UPSTREAM = "https://github.com/teorth/optimizationproblems";
const MIRROR_DIR = "ledger/teorth-optimizationproblems/constants/";
const OUT = join(ROOT, "constants.json");
const LLMS = join(ROOT, "llms.txt");

export const ABOUT =
  "Bounds Ledger: a mirror of teorth/optimizationproblems, a community table of upper and lower bounds on mathematical constants, re-checked against upstream by a scheduled job every day. When a row this ledger pins changes upstream, the check fails and opens a public issue.";

// The fixed reading of every lastListedRow. Its required clauses are checked (MEANING_CLAUSES), so a
// rewrite cannot drop the listing-position caveat or the read-before-citing instruction silently.
export const MEANING =
  "lastListedRow is the row that teorth/optimizationproblems lists last in that side's bounds table, copied verbatim with its reference key and notes. That is a listing position, not necessarily the best bound: upstream keeps superseded and weaker rows because the tables are histories, and a row can depend on a hypothesis or a definition stated in its notes or in the text around the table. Read it with the constant's page and the upstream source file before citing it.";
export const MEANING_CLAUSES = ["listing position", "not necessarily the best bound", "copied verbatim", "before citing"];

// whenLabel()'s kinds (render-site.mjs), stated for a machine reader.
export const CHANGE_KINDS = {
  about: "lastChanged is the date of the commit in this ledger that first carried the current row text; upstream's own commit can be earlier. change says what kind of change that commit made to the row.",
  value: "the numerals in the row's first cell differ from the row pinned before",
  expression: "the row's first cell was edited but holds the same numerals",
  text: "the row's text was edited and its first cell is unchanged",
  first: "the day this ledger started tracking this row; no change has been seen since",
  null: "unknown: the history could not be read",
};

const TOP_KEYS = ["about", "meaning", "changeKinds", "mirror", "constants"];
const MIRROR_KEYS = ["repository", "sha", "mirroredOn"];
const ENTRY_KEYS = ["id", "name", "page", "feed", "mirroredPath", "source", "mirroredOn", "upper", "lower"];
const SIDE_KEYS = ["lastListedRow", "lastChanged", "change"];
const KINDS = new Set(["value", "expression", "text", "first", null]);

/** The index document. `changeOf(pin)` returns {date, kind}; injected so the selftest needs no git. */
export function composeIndex({ claims, manifest, changeOf = (p) => changeFor(p, ROOT) }) {
  const sha = String(manifest.sha || "");
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("the manifest's sha is not a 40-hex commit id");
  const mirroredOn = mirrorDate(manifest.fetchedAt);
  if (!mirroredOn) throw new Error("the manifest's fetchedAt does not parse as a date");
  const side = (pin) => {
    if (!pin) return null;
    // A table row, with or without leading pipes (22c's tables have none; extract-pins accepts both).
    if (typeof pin.expect !== "string" || !pin.expect.trim() || !pin.expect.includes("|")) throw new Error(`${pin.id}: expect is not a table row`);
    const c = changeOf(pin) || {};
    const kind = KINDS.has(c.kind) ? c.kind : null;
    return { lastListedRow: pin.expect, lastChanged: c.date || null, change: kind };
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
  return {
    about: ABOUT,
    meaning: MEANING,
    changeKinds: CHANGE_KINDS,
    mirror: { repository: UPSTREAM, sha, mirroredOn },
    constants,
  };
}

export const serialize = (doc) => `${JSON.stringify(doc, null, 2)}\n`;

// A site URL to the tracked path it serves, or null for a URL outside this site.
export function sitePath(url) {
  if (!url.startsWith(SITE)) return null;
  const p = url.slice(SITE.length).split(/[?#]/)[0];
  return p === "" || p.endsWith("/") ? `${p}index.html` : p;
}

/**
 * The meaning-carrying guards on an index document. `exists(path)` answers for a repo-relative path.
 * Order matters: these run before any equality comparison, and each names the property it broke.
 */
export function indexViolations(doc, exists = (p) => existsSync(join(ROOT, p))) {
  const why = [];
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return ["the document is not a JSON object"];
  // 1. No number anywhere: a typed number is a lifted value, whatever its key is called.
  const walk = (v, path) => {
    if (typeof v === "number" || typeof v === "boolean") why.push(`${path} is a ${typeof v}; the index publishes no numeric or flag field`);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  walk(doc, "$");
  // 2. No key outside the allowed shape, so a "value" or "bound" field cannot be added as a string either.
  const keys = (obj, allowed, path) => {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) { why.push(`${path} is not an object`); return; }
    for (const k of Object.keys(obj)) if (!allowed.includes(k)) why.push(`${path}.${k} is not an allowed field (allowed: ${allowed.join(", ")})`);
  };
  keys(doc, TOP_KEYS, "$");
  keys(doc.mirror, MIRROR_KEYS, "$.mirror");
  keys(doc.changeKinds, Object.keys(CHANGE_KINDS), "$.changeKinds");
  const list = Array.isArray(doc.constants) ? doc.constants : (why.push("$.constants is not an array"), []);
  list.forEach((e, i) => {
    const at = `$.constants[${i}]${e && e.id ? ` (${e.id})` : ""}`;
    keys(e, ENTRY_KEYS, at);
    for (const s of ["upper", "lower"]) if (e && e[s] !== null && e[s] !== undefined) keys(e[s], SIDE_KEYS, `${at}.${s}`);
  });
  // 3. The meaning string keeps its required clauses.
  for (const c of MEANING_CLAUSES) if (typeof doc.meaning !== "string" || !doc.meaning.includes(c)) why.push(`$.meaning no longer says "${c}"`);
  // 4. Our own wording never says "record". Exempt: the verbatim rows and upstream's names, which are not ours.
  const ours = (v, path) => {
    if (typeof v === "string") { if (/record/i.test(v)) why.push(`${path} says "record"; a pin asserts listing position, never a record`); }
    else if (Array.isArray(v)) v.forEach((x, i) => ours(x, `${path}[${i}]`));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (k !== "lastListedRow" && k !== "name") ours(x, `${path}.${k}`);
  };
  ours(doc, "$");
  // 5. Every page and feed link names a file in the tree.
  for (const e of list) for (const k of ["page", "feed"]) {
    const p = e && typeof e[k] === "string" ? sitePath(e[k]) : null;
    if (!p || !exists(p)) why.push(`${e && e.id}: ${k} ${e && e[k]} does not name a file in this tree`);
  }
  return why;
}

/** llms.txt's guards: every link into this site names an existing file; no digit outside URLs; no "record". */
export function llmsViolations(text, exists = (p) => existsSync(join(ROOT, p))) {
  const why = [];
  const t = String(text);
  const urls = t.match(/https?:\/\/[^\s)<>\]]+/g) || [];
  if (!urls.some((u) => u.startsWith(SITE))) why.push("llms.txt links nothing on this site");
  for (const u of urls) {
    const p = sitePath(u);
    if (p !== null && !exists(p)) why.push(`llms.txt links ${u}, but ${p} does not exist in this tree`);
  }
  const prose = t.replace(/https?:\/\/[^\s)<>\]]+/g, "");
  const digits = prose.match(/[^\n]*\d[^\n]*/g);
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
  // llms.txt links constants.json, so in write mode it is judged AFTER the write (a first render would
  // otherwise refuse for want of the file it is about to create); in --check mode, first.
  const llmsGate = () => {
    const bad = existsSync(LLMS) ? llmsViolations(readFileSync(LLMS, "utf8")) : ["llms.txt is missing"];
    if (bad.length) console.log(`RESULT: FAIL — llms.txt:\n  ${bad.join("\n  ")}`);
    return bad.length === 0;
  };
  if (check && !llmsGate()) return 1;
  if (shallow()) { console.log("RESULT: FAIL — render-agent-index: this is a shallow clone (or git failed), so every last-changed date would read null; nothing was composed"); return 1; }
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
    if (!llmsGate()) return 1;
    console.log(`WROTE constants.json — ${doc.constants.length} constants, mirrored ${doc.mirror.mirroredOn}; llms.txt links resolve`);
    return 0;
  }
  if (!existsSync(OUT)) { console.log("RESULT: FAIL — constants.json is missing; run node scripts/render-agent-index.mjs"); return 1; }
  const onDiskText = readFileSync(OUT, "utf8");
  let onDisk;
  try { onDisk = JSON.parse(onDiskText); } catch { console.log("RESULT: FAIL — constants.json is not valid JSON"); return 1; }
  // The meaning guards on the COMMITTED file first, then the equality pin.
  const bad = indexViolations(onDisk);
  if (bad.length) { console.log(`RESULT: FAIL — the committed constants.json fails its guards:\n  ${bad.slice(0, 10).join("\n  ")}`); return 1; }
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
    { id: "pin:5a:U", statement: "Last-listed upper-bound table row for Something (5a.md)", expect: "| 0.9 | [Z] | |" },
    { id: "C-1", statement: "a hand claim", expect: "x" },
  ];
  const changeOf = (p) => (p.id === "pin:81a:U" ? { date: "2026-12-07", kind: "value" } : { date: "2026-07-24", kind: "first" });
  const doc = composeIndex({ claims, manifest, changeOf });
  const all = () => true;
  const clone = () => JSON.parse(JSON.stringify(doc));

  // Clean fixture passes, with the shape promised.
  expect("clean fixture: no violation", indexViolations(doc, all).length === 0);
  expect("two constants, numeric id order", doc.constants.map((e) => e.id).join(",") === "5a,81a");
  expect("a side with no pin is null", doc.constants[0].lower === null);
  expect("the row goes out verbatim, notes included", doc.constants[1].upper.lastListedRow === "| 2.28 | [X] | Assumes GRH. |");
  expect("source is pinned to the mirror sha", doc.constants[1].source === `https://github.com/teorth/optimizationproblems/blob/${sha}/constants/81a.md`);
  expect("mirroredOn is the MT day", doc.mirror.mirroredOn === "2026-12-09" && doc.constants[1].mirroredOn === "2026-12-09");
  expect("the real MEANING carries every required clause", MEANING_CLAUSES.every((c) => MEANING.includes(c)));
  expect('no "record" in our own fixed strings', !/record/i.test(JSON.stringify({ ABOUT, MEANING, CHANGE_KINDS })));

  // (a) a numeric value field, typed or as a string under a new key.
  let m = clone(); m.constants[1].upper.value = 2.28;
  let v = indexViolations(m, all);
  expect("(a) numeric field refused as a number", v.some((x) => /is a number/.test(x)));
  expect("(a) numeric field refused as a field outside the shape", v.some((x) => /upper\.value is not an allowed field/.test(x)));
  m = clone(); m.constants[1].bound = "2.28";
  expect("(a') a string-typed value under a new key is refused", indexViolations(m, all).some((x) => /\.bound is not an allowed field/.test(x)));
  // (b) "record" in the meaning string, and a dropped clause.
  m = clone(); m.meaning = m.meaning.replace("listing position", "record");
  v = indexViolations(m, all);
  expect('(b) "record" in the meaning string refused', v.some((x) => /\$\.meaning says "record"/.test(x)));
  expect("(b) the dropped clause is named", v.some((x) => /no longer says "listing position"/.test(x)));
  m = clone(); m.constants[1].upper.lastListedRow = "| 2.28 | a new record |";
  expect('"record" inside a verbatim row is upstream\'s text, not refused', indexViolations(m, all).length === 0);
  // a page link to a missing file.
  expect("a page that does not exist is refused", indexViolations(doc, (p) => p !== "c/81a.html").some((x) => /81a: page .* does not name a file/.test(x)));
  // (c) stale: the equality comparison is plain text, so any byte change after the guards is stale.
  m = clone(); m.mirror.mirroredOn = "2026-12-08";
  expect("(c) a stale document passes the guards and differs from the fresh text", indexViolations(m, all).length === 0 && serialize(m) !== serialize(doc));

  // llms.txt
  const good = `# Bounds Ledger\n\n- [Index](${SITE}index.html)\n- [Constants](${SITE}constants.json)\n- [Site](${SITE})\n- [Repo](https://github.com/u00dxk2/bounds-ledger)\n`;
  const have = new Set(["index.html", "constants.json"]);
  const ex = (p) => have.has(p);
  expect("llms: clean text passes", llmsViolations(good, ex).length === 0);
  expect("(d) llms: a link to a missing file is refused", llmsViolations(`${good}- [Gone](${SITE}gone.xml)\n`, ex).some((x) => /gone\.xml does not exist/.test(x)));
  expect("llms: a digit outside a URL is refused", llmsViolations(`${good}It holds many constants as of 2026.\n`, ex).some((x) => /digit outside a URL/.test(x)));
  expect('llms: "record" is refused', llmsViolations(`${good}Each row is the record.\n`, ex).some((x) => /says "record"/.test(x)));
  expect("llms: no link to this site is refused", llmsViolations("# x\n", ex).some((x) => /links nothing on this site/.test(x)));

  console.log(fails.length ? `render-agent-index selftest: FAIL (${fails.length})` : "render-agent-index selftest: PASS");
  return fails.length ? 1 : 0;
}

if (isEntryModule(import.meta.url)) process.exitCode = main(process.argv.slice(2));
