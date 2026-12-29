#!/usr/bin/env node
// F-2, the spot-check: answer "is the number I'm about to cite current?" for ONE constant,
// without cloning the mirror or reading 233 claim lines.
//
// The core problem in the user's own words (docs/key-user-flows.md) is "I cited a number. I have
// no idea if it's still the current one." Until now this flow had ZERO surface: the only route
// was to guess which upstream repo we steward, clone, run `npm run check`, and read every claim —
// and still not learn WHEN the row last moved, because that output asserts current sync and never
// history. Named principle: recognition over recall (Nielsen). The visitor names the constant;
// the tool does the recalling.
//
// This deliberately prints PROVENANCE, never a verdict about mathematics. It reports the pinned
// last-listed table rows, the upstream sha they were snapshotted at, and the date the pin last
// changed. It does not rank rows, does not say which is "the record", and does not re-fetch: the
// generated pins assert LISTING POSITION, and upgrading that to a record claim is defeated by
// symbolic cells, negatives and O(-) asymptotics (the 2026-07-24 min/max prototype mis-picked
// 10a/21a/41a). Asserting an unverified mathematical statement in our own ledger is the one thing
// this repo must not do, and a lookup tool is exactly where that temptation reappears.
//
// ponytail: reads committed state only, no network. A visitor who wants live truth runs
// `npm run verify`; this answers the cheaper question of what we last verified and when.

import { readFileSync, realpathSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CONSTANT_ID } from "./lib/constant-id.mjs";
import { firstCell } from "./lib/table-row.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export function normalizeId(raw) {
  return String(raw || "").trim().replace(/\.md$/i, "").toLowerCase();
}

export function pinsFor(id, claims) {
  const want = `pin:${normalizeId(id)}:`;
  return claims.filter((c) => typeof c.id === "string" && c.id.toLowerCase().startsWith(want));
}

// When the pinned string last changed. pickaxeLog() finds the commit that introduced the CURRENT
// expect value into claims.json, which is exactly "the date this row last moved" — the fact the
// existing `npm run check` output structurally cannot give you. Returns null rather than throwing:
// a shallow clone (CI uses depth-1) has no history to walk, and "unknown" is an honest answer
// where a fabricated date would not be.
export function lastChanged(expect, root = ROOT) {
  try {
    // Compared as PARSED strings (since 2026-12-01), so escaping no longer matters. History: until
    // 2026-08-21 a byte search on the decoded string found nothing for any expect containing " or \
    // (most LaTeX rows: 159 of 222 returned null); the JSON-encoded needle fixed that, and the
    // first-parent walk in pickaxeLog() makes the question moot. pin:2a:U (Crouzeix — en-dash,
    // quotes, backslashes) is the regression case: 2026-08-27 at 3907e7a.
    // ASSUMPTION, currently true and worth stating: expect strings are unique across pins, so a
    // count-change of this string is a change to THIS row. Verified 2026-08-21 — 0 expect strings
    // are shared. If two constants ever pin identical rows, one's change would re-date the other.
    return pickaxeLog(expect, "%ad", root) || null;
  } catch {
    return null;
  }
}

// The one history read both lastChanged() and lastChangeMeta() use. The stated rule (2026-12-01):
// walk the FIRST-PARENT commits that touch ledger/claims.json, newest first, and answer the first
// commit C at which more claims have `expect` EQUAL to this string (parsed JSON, compared as strings)
// in C's claims.json than in C's first parent's. That is the commit that brought the current string
// onto the main line. Returns `format` for C, or "" when no such commit exists or the walk cannot be
// completed honestly.
//
// WHY NOT `git log -S` (it was used until 2026-12-01). Pickaxe failed on long pins twice, in opposite
// directions: 2026-11-29 it returned NO commit for 7a:U, 20c:L and 85a:U (523 to 1580 bytes) though
// each occurs once at the commit that added it, and a regex fallback was added; 2026-12-01 it returned
// a WRONG commit for 20c:L (63a6aa3, at which and at whose parent the pin occurs once each), so the
// page labelled an untouched row "text edited 2026-12-01". Why is still not established. A one-day
// patch that confirmed pickaxe hits against the blobs was refuted by cross-family review the same day
// (file-wide counts, side-branch candidates, a failed parent read counted as zero), the second
// appearance of the class, so the matcher was removed rather than patched again.
//
// What this rule sees and does not: it compares PARSED expect fields, so a copy of the row in a note,
// another pin whose expect merely starts with this one, and a hand edit spelled `"expect":"…"` or with
// different JSON escapes are all judged by value, not bytes (Codex r2 on bf2ad0f). It still cannot
// tell two pins with identical expect strings apart (the ASSUMPTION stated at lastChanged()).
// A parent it cannot read is a REFUSAL, never zero. The parent counts as having NO claims only when
// `git ls-tree` shows the path absent there (claims.json was created at f888ade, whose parent exists
// without it). Any other failure, a parent object missing from a shallow clone, a read error, a blob
// that does not parse, refuses: in a depth-1 clone (CI checks out at depth 1 in some jobs) counting the
// missing parent as empty would date pins to the visible tip. A first-parent-less commit counts its
// parent as empty only in a clone that is not shallow. Throws as execFileSync does; callers catch.
const CLAIMS = "ledger/claims.json";
const gitText = (root, args) => execFileSync("git", args,
  { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 28 });
const revCache = new Map();
function mainLineRevs(root) {
  if (!revCache.has(root)) {
    const revs = gitText(root, ["log", "--first-parent", "--format=%H %P", "--", CLAIMS])
      .split(/\r?\n/).filter(Boolean).map((line) => {
        const [sha, firstParent = null] = line.trim().split(/\s+/);
        return { sha, firstParent };
      });
    const shallow = gitText(root, ["rev-parse", "--is-shallow-repository"]).trim() === "true";
    revCache.set(root, { revs, shallow });
  }
  return revCache.get(root);
}
// Each revision's claims.json, read through ONE gate for candidates and parents alike (Codex r4 on
// b3eddec: the regular-file check had run for parents only, so a symlink at a candidate could still be
// parsed as data — round 3's class a second time, hence one gate rather than a second check):
//   path absent at that commit (ls-tree prints nothing)  -> [] (no claims there; a real absence)
//   path a regular file (mode 100644/100755, type blob)  -> parsed, shape-checked expect list
//   anything else, or the commit unreadable              -> throws; the caller prints "date unknown"
// Only a successful result is cached; a failure is never remembered as empty.
const expectCache = new Map();
function expectsAt(root, sha) {
  const key = `${root}\0${sha}`;
  if (!expectCache.has(key)) {
    const entry = gitText(root, ["ls-tree", sha, "--", CLAIMS]).trim();
    if (entry === "") {
      expectCache.set(key, []);
      return expectCache.get(key);
    }
    const [mode, type] = entry.split(/\s+/);
    if (type !== "blob" || (mode !== "100644" && mode !== "100755")) {
      throw new Error(`${CLAIMS} at ${sha} is not a regular file (mode ${mode}, type ${type})`);
    }
    // ONE accepted shape, everything else refuses (Codex r3 on f13c497): a JSON array whose every
    // entry is an object with a string `expect`. That is what extract-pins.mjs writes and what all 39
    // main-line revisions hold. A `{claims: [...]}` wrapper, a non-string expect (an array would be
    // coerced back to the same text by the renderers) or a non-object entry is not "zero matches", it
    // is a ledger this reader does not understand, so it throws and the caller prints "date unknown".
    const parsed = JSON.parse(gitText(root, ["show", `${sha}:${CLAIMS}`]));
    if (!Array.isArray(parsed)) throw new Error(`claims.json at ${sha} is not a JSON array`);
    const expects = parsed.map((c) => {
      if (!c || typeof c !== "object" || Array.isArray(c) || typeof c.expect !== "string") {
        throw new Error(`claims.json at ${sha} holds an entry without a string expect`);
      }
      return c.expect;
    });
    expectCache.set(key, expects);
  }
  return expectCache.get(key);
}
function occurrences(expects, expect) {
  return expects.reduce((n, e) => n + (e === expect ? 1 : 0), 0);
}
// One commit's own log line, read once per process (2026-12-29: about 350 pins ask about some 60 commits,
// and each ask started a git process). A commit's fields never change under its sha; a failure throws and
// is not remembered.
const lineCache = new Map();
function commitLine(root, sha, format) {
  const key = `${root}\0${sha}\0${format}`;
  if (!lineCache.has(key)) lineCache.set(key, gitText(root, ["log", "-1", `--format=${format}`, "--date=short", sha]).trim());
  return lineCache.get(key);
}
function pickaxeLog(expect, format, root) {
  if (typeof expect !== "string" || expect === "") return "";
  const { revs, shallow } = mainLineRevs(root);
  for (const { sha, firstParent } of revs) {
    const now = occurrences(expectsAt(root, sha), expect); // a candidate that fails the gate throws
    if (now === 0) continue;
    let before;
    if (firstParent) {
      try {
        before = occurrences(expectsAt(root, firstParent), expect); // [] when claims.json was created here
      } catch {
        return ""; // the parent cannot be read here (missing from a shallow clone, not a regular file, bad shape)
      }
    } else {
      if (shallow) return ""; // a grafted boundary, not a real root: its true parent is not here
      before = 0;
    }
    if (now > before) return commitLine(root, sha, format);
  }
  return "";
}

// ---------------------------------------------------------------------------
// Was the last change to the VALUE, or only to the text around it?
//
// The page's headline promise is "the date each row last moved". On 2026-08-24 that promise went
// false for two rows: upstream escaped the markdown-active characters inside inline math, two
// generated pins broke on the backslash alone, and the page then dated 53a and 56a to that day —
// so a reader sorting by "most recently updated" saw two records at the top that had not moved.
// Editorial drift is real drift and the alarm is right to fire; what was wrong was publishing it
// to a reader in the same words as a record movement.
//
// What this decides, precisely: whether the numerals in the row's BOUND cell — the first cell of
// the pinned table row — are the same multiset as they were before the change. Nothing more. It
// does NOT rank rows, does not say which is the record, and does not say a bound improved. That
// restraint is the same one the generated pins themselves observe (they assert listing position,
// never "the record"), and it is why the comparison is confined to the bound cell: comparing the
// whole row would call a changed citation year a value change, which overclaims in exactly the
// direction that misleads.
//
// ponytail: no parsing of mathematics. "Unchanged" needs byte-identical bound cells; a numeral
// multiset that moved is a value change; and anything between the two is only "edited". Until BL-R4 (2026-10-05) set-equality on digit strings
// decided "unchanged" alone, and called 1/2 -> 2/1 and a sign flip unchanged. A cell we cannot
// interpret is never given a verdict we cannot support.

// The first cell of a pipe table row. A row that is not a pipe table falls back to the whole
// string rather than to an empty one: comparing everything is a weaker claim than comparing
// nothing, and "nothing" would silently report every such row as text-only.
// A-121 (2026-12-06): a row WITHOUT a leading pipe (22c.md's tables) is a table row too, and its first
// cell is the text before its first pipe. Until this date such a row came back whole, so the 22c row
// and page would have shown value, reference and comment as "the bound". The rule lives in
// scripts/lib/table-row.mjs, shared with extract-pins; a leading-pipe row reads exactly as before.
export function boundCell(row) {
  return firstCell(row, { escaped: "split" });
}

export function numbersIn(text) {
  const m = String(text == null ? "" : text).match(/\d+(?:\.\d+)?/g);
  return (m || []).slice().sort();
}

// NO NORMALIZATION (BL-R4, 2026-10-05). "Bound unchanged" needs byte-identical bound cells. Three
// review rounds each found a normalization merging two different bounds: digit multisets (1/2 vs
// 2/1), whitespace (`\sin h(1)` vs `\sinh(1)`), and markdown-escape removal, which is wrong inside
// a code span where the backslash is content (`$a_1$` vs `$a\_1$`). Same defect class three times,
// so the mechanism was deleted rather than patched: byte equality cannot merge two cells. The cost
// is stated, not hidden: an escape-only or whitespace-only edit now reads "bound cell edited"
// (8a:L, d834f10), which is true and claims less.

// The bound cell FOR COMPARISON. boundCell() splits on every pipe, so a bound containing an
// escaped pipe (`\|\|A\|\|_2 \le 0.41`) is cut at the first `\|` and two different bounds compare
// equal (Codex r1). This splits only on unescaped pipes. boundCell() itself is left alone: it also
// feeds display and search, and its truncation there is a separate, pre-existing question.
export function compareCell(row) {
  return firstCell(row, { escaped: "keep" });
}

// Three verdicts, and null:
//   "text"       the bound cells are byte-identical — the edit was elsewhere in the row. The page says "bound unchanged", so this is the one verdict
//                that must never be reached by a lossy comparison.
//   "value"      the bound cell's numerals changed as a multiset — a number moved.
//   "expression" same numerals, different bound cell: an operand swap (1/2 -> 2/1), a sign, an
//                operator, an added marker. Until BL-R4 these read as "text" because the multiset
//                comparison lost order, signs and operators. We say only that the cell was edited.
// null means "we cannot say" — a pin appearing for the first time has nothing to be compared
// against, and inventing a verdict there would have no evidence under it.
export function changeKind(prevExpect, nowExpect) {
  if (prevExpect == null) return null;
  const was = compareCell(prevExpect);
  const now = compareCell(nowExpect);
  if (was === now) return "text";
  return numbersIn(was).join(",") === numbersIn(now).join(",") ? "expression" : "value";
}

// The sha rides along on the same history read as the date. Since 2026-12-01 that read is the
// first-parent walk in pickaxeLog(): the list of commits and each claims.json blob are read and parsed
// once per process and cached, so a render costs one `git log` and one `git show` per main-line commit that
// touched claims.json, not one pickaxe search per pin.
export function lastChangeMeta(expect, root = ROOT) {
  try {
    const out = pickaxeLog(expect, "%H %ad", root);
    if (!out) return { date: null, sha: null };
    const bits = out.split(/\s+/);
    return { sha: bits[0] || null, date: bits[1] || null };
  } catch {
    return { date: null, sha: null };
  }
}

// Keyed by sha because a single cycle moves many pins in one commit: 222 pins resolve to a couple
// of dozen distinct commits, so the parent blob is read once per commit rather than once per pin.
const parentClaimsCache = new Map();

function claimsAtParent(sha, root) {
  if (!sha) return null;
  const key = `${root}@${sha}`;
  if (parentClaimsCache.has(key)) return parentClaimsCache.get(key);
  let parsed = null;
  try {
    const raw = execFileSync("git", ["show", `${sha}^:ledger/claims.json`], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024,
    });
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  parentClaimsCache.set(key, parsed);
  return parsed;
}

// The one call a renderer needs: date, and what kind of change that date records.
export function changeFor(pin, root = ROOT) {
  const meta = lastChangeMeta(pin.expect, root);
  if (!meta.sha) return { date: meta.date, sha: null, kind: null };
  const prevClaims = claimsAtParent(meta.sha, root);
  if (!Array.isArray(prevClaims)) return { date: meta.date, sha: meta.sha, kind: null };
  const prev = prevClaims.find((c) => c && c.id === pin.id);
  // `prevExpect` is returned so a previously-pinned value stays SEARCHABLE on the public page. It
  // is never displayed there — it is the row that used to be last-listed, which is not the same
  // thing as a superseded record, and rendering the two side by side asserts a movement that
  // often did not happen (Brun's constant, 2026-09-01: upstream appended a GRH-conditional row
  // below the unconditional one and both are still in the table). It was already computed and
  // discarded, so this costs no extra git call.
  //
  // UNTESTED, SAID PLAINLY: the kind === "value" restriction below has no assertion behind it.
  // No test in this repo invokes changeFor — every selftest calls buildRows with withDates:false
  // — so removing the restriction would ship silently. It is narrowing, not load-bearing: a
  // "text" change would add a byte-variant of an identical number to the haystack, which is
  // harmless. The guarantee that matters (never displayed) is asserted in render-site's selftest.
  // The parent read fine and this pin was not in it, so the commit that "changed" the row is the
  // commit that CREATED it. That distinction carries the page's single worst misreading: 203 of
  // 222 pins date to 2026-07-24, the day tracking started and not a day anything moved, and the
  // 2026-08-23 primer names it as the first thing that will mislead a reader. It is only sayable
  // because the null case above is kept separate: a shallow clone that cannot read the parent
  // returns null and gets the neutral wording, never a "never changed" we did not establish.
  if (!prev) return { date: meta.date, sha: meta.sha, kind: "first", prevExpect: null };
  const kind = changeKind(prev.expect, pin.expect);
  return { date: meta.date, sha: meta.sha, kind, prevExpect: kind === "value" ? prev.expect : null };
}

// A-106 (2026-11-16): a pin's observed history, for the per-constant change feed. changeFor()
// answers "when did this row last move"; a feed has to answer "every time we saw it move", so this
// reads the versions of ledger/claims.json along the main line (claimsVersions, below), oldest
// first, and compares each pin with ITS OWN previous version through the same changeKind() the page
// labels use. `seq` is the version's position on that line, the feed's ordering key.
//
// Only "value" and "expression" changes become events: those are the two kinds where the bound cell
// itself changed. A "text" change says the bound held, and a pin appearing for the first time has
// nothing to compare against, so neither is an event. A pin missing from the version before is
// skipped rather than compared with an older one: a gap is not an observation.
//
// What an event asserts is only this: the LAST-LISTED row of one side's table changed between two
// of our commits. It never says the bound improved (lookup.mjs changeFor's Brun note, above: the old
// last-listed row is often still in the table). The renderer words it that way and the selftest pins it.
export const FEED_KINDS = new Set(["value", "expression"]);

// The same pin-id shape render-site.mjs's PIN_ID holds the current claims to (kept here as a copy of the
// pattern, not of a rule: both read the one-to-three-digit constant id from scripts/lib/constant-id.mjs).
const PIN_ID_SHAPE = new RegExp(`^pin:${CONSTANT_ID.source.slice(1, -1)}:[UL]$`);

export function realDay(d) {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}

export function pinEvents(versions) {
  const events = new Map();
  let prev = null;
  let seq = 0;
  for (const v of versions || []) {
    seq += 1;
    // A-108 Codex r3 (I1): the date reaches a feed's <updated> and its prose, so it must be a real calendar
    // day with a four-digit year; git prints "10000-01-01" for a far-future author stamp. Refused, not passed.
    if (!realDay(v.date)) throw new Error(`pinEvents: refusing — version ${v.sha} has the date ${JSON.stringify(v.date)}, which is not a real YYYY-MM-DD day with a four-digit year`);
    const now = new Map();
    const seenIds = new Set();
    for (const c of Array.isArray(v.claims) ? v.claims : []) {
      if (!c || typeof c.id !== "string" || !c.id.toLowerCase().startsWith("pin:")) continue;
      // Codex r4 (I2 follow-up): a case-variant or malformed pin id in a historic version refuses, as
      // render-site's constantIds() does for the current claims, rather than reading as a first appearance.
      if (!PIN_ID_SHAPE.test(c.id)) throw new Error(`pinEvents: refusing — version ${v.sha} holds the pin id ${JSON.stringify(c.id)}, which is not "pin:<one to three digits><one lowercase letter>:U" or ":L"`);
      // Codex r3/r4 (I5): one id twice in a version refuses, counted BEFORE expect is checked, so a copy
      // with a missing expect cannot hide the duplicate.
      if (seenIds.has(c.id)) throw new Error(`pinEvents: refusing — version ${v.sha} holds ${JSON.stringify(c.id)} 2 times`);
      seenIds.add(c.id);
      if (typeof c.expect === "string") now.set(c.id, c.expect);
    }
    if (prev) {
      for (const [id, after] of now) {
        if (!prev.has(id)) continue;
        const before = prev.get(id);
        if (before === after) continue;
        const kind = changeKind(before, after);
        if (!FEED_KINDS.has(kind)) continue;
        if (!events.has(id)) events.set(id, []);
        events.get(id).push({ pin: id, date: v.date, sha: v.sha, seq, kind, before, after });
      }
    }
    prev = now;
  }
  return events;
}

// The versions of ledger/claims.json along this ledger's MAIN LINE (first parents), oldest first, or
// null when history cannot be read. FIRST-PARENT, not every commit (Codex r1 on 214aba7): a plain
// path-limited log over merges can put snapshots from two branches next to each other, and comparing
// those invents a change that happened in neither. Along first parents each version is the parent
// line of the next, so adjacent versions are real before-and-after. A change made on a side branch
// is seen as the merge that brought it in. The date is the commit's AUTHOR date (%ad), the same date
// the page's own labels use (lastChangeMeta above), so the feed and the page agree.
// A SHALLOW clone is refused rather than read: it holds one version, which would yield zero events
// and an empty feed for every constant, a confident "nothing moved" built on no history at all.
export function claimsVersions(root = ROOT) {
  const git = (args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 });
  try {
    if (git(["rev-parse", "--is-shallow-repository"]).trim() !== "false") return null;
    const log = git(["log", "--first-parent", "--reverse", "--format=%H %ad", "--date=short", "--", "ledger/claims.json"]).trim();
    if (!log) return null;
    return log.split(/\r?\n/).map((line) => {
      const [sha, date] = line.trim().split(/\s+/);
      return { sha, date, claims: JSON.parse(git(["show", `${sha}:ledger/claims.json`])) };
    });
  } catch {
    return null;
  }
}

function render(id, claims, manifest, root = ROOT) {
  const pins = pinsFor(id, claims);
  const lines = [];
  if (!pins.length) {
    lines.push(`No pinned rows for "${id}".`);
    lines.push(`Known ids look like 27b, 1b, 87a — one per constants/<id>.md in the mirrored surface.`);
    return { lines, found: false };
  }
  lines.push(`${normalizeId(id)} — ${pins[0].statement.replace(/^Last-listed \w+-bound table row for /, "").replace(/ \(\S+\)$/, "")}`);
  lines.push("");
  for (const p of pins) {
    const side = p.id.endsWith(":U") ? "upper" : p.id.endsWith(":L") ? "lower" : p.id.split(":").pop();
    const when = lastChanged(p.expect, root);
    lines.push(`  last-listed ${side}-bound row:`);
    lines.push(`    ${p.expect}`);
    // Do not assert a REASON we cannot know. The old text said "no history available in this
    // checkout", which was a false diagnosis on a full clone and made a code defect read as an
    // environment fact. A trusted-print instrument may say it does not know; it may not invent why.
    lines.push(`    pin last changed: ${when || "unknown"}`);
    lines.push(`    source:           ${p.url}`);
    lines.push("");
  }
  lines.push(`  snapshotted at upstream sha ${String(manifest.sha).slice(0, 7)} (an upstream sha; it does not exist in this repo)`);
  lines.push(`  These are LISTING POSITIONS, not a claim about which row is the record.`);
  lines.push(`  Check us in one hop: the source above is the live upstream file this pinned row is checked against.`);
  return { lines, found: true };
}

async function selftest() {
  const assert = (await import("node:assert/strict")).default;
  const claims = [
    { id: "pin:27b:U", statement: "Last-listed upper-bound table row for Widgets (27b.md)", url: "https://example.invalid/27b.md", expect: "| 12 | Trivial |" },
    { id: "pin:27b:L", statement: "Last-listed lower-bound table row for Widgets (27b.md)", url: "https://example.invalid/27b.md", expect: "| 9 | Sulanke |" },
    { id: "pin:41a:U", statement: "Last-listed upper-bound table row for Other (41a.md)", url: "https://example.invalid/41a.md", expect: "| 3 | Other |" },
    { id: "C-7", statement: "a hand claim, not a pin", url: "https://example.invalid/36", expect: "0.380876" },
  ];
  const manifest = { sha: "e70b4a45ae3a6218785088591e26521c20cfd49f" };

  // FIRES: a known id returns exactly its own two pins, and does not bleed in a neighbour's.
  const hit = render("27b", claims, manifest);
  assert.equal(hit.found, true, "known id must be found");
  const text = hit.lines.join("\n");
  assert.match(text, /\| 12 \| Trivial \|/, "must print the upper row");
  assert.match(text, /\| 9 \| Sulanke \|/, "must print the lower row");
  assert.doesNotMatch(text, /41a|Other/, "must not bleed a different constant's pin in");
  assert.doesNotMatch(text, /0\.380876/, "must not pick up hand claims — only generated pins");

  // SILENT: an unknown id reports not-found. Asserted only AFTER a known id was proven to
  // return output, so a wholly broken matcher cannot pass this as "correctly absent"
  // (KP-78's silent half; the 2026-08-17 empty-string trap).
  assert.equal(pinsFor("27b", claims).length, 2, "positive control: matcher returns rows before absence is asserted");
  const miss = render("99z", claims, manifest);
  assert.equal(miss.found, false, "unknown id must report not-found");

  // Input shapes a visitor will actually type.
  assert.equal(normalizeId("27b.md"), "27b");
  assert.equal(normalizeId(" 27B "), "27b");
  assert.equal(pinsFor("27B.md", claims).length, 2, "id normalisation must survive case and extension");

  // The sha is glossed as upstream. An unglossed chain of upstream shas reads to an outside
  // reader as local commits that do not exist — the repo's standing rule for anything public.
  assert.match(text, /an upstream sha; it does not exist in this repo/, "sha class must be glossed");
  // And it must never imply a record ranking.
  assert.match(text, /LISTING POSITIONS, not a claim about which row is the record/);

  console.log("lookup selftest: PASS (known id returns both its rows and neither a neighbour's pin nor a hand claim; unknown id reports not-found only after the matcher is proven to return rows; id normalisation survives case and .md; upstream sha glossed; no record-ranking claim emitted)");
}

// Run the CLI only when this file IS the entry point. Without this guard, `import`ing the module
// executes its argv handling in the importer's process — found 2026-08-20 the moment
// render-site.mjs imported it: `node scripts/render-site.mjs` printed lookup's usage and exited 2,
// and `--selftest` ran lookup's selftest as a side effect of loading it, so render-site's own
// selftest "passed" while partly measuring the wrong module. A defect in the PR #26 version of
// this file, found by using it rather than by reading it.
const entry = process.argv[1] ? pathToFileURL(realpathSync(process.argv[1])).href : null;
const isMain = entry === import.meta.url;

if (isMain) {
  if (process.argv.includes("--selftest")) {
    await selftest();
  } else {
    const id = process.argv[2];
    if (!id) {
      console.error("usage: node scripts/lookup.mjs <constant-id>       e.g. 27b, 1b, 87a");
      process.exit(2);
    }
    const claims = JSON.parse(readFileSync(join(ROOT, "ledger", "claims.json"), "utf8"));
    const manifest = JSON.parse(readFileSync(join(ROOT, "ledger", "teorth-optimizationproblems", "manifest.json"), "utf8"));
    const { lines, found } = render(id, claims, manifest);
    console.log(lines.join("\n"));
    process.exit(found ? 0 : 1);
  }
} else if (process.argv[1]?.endsWith("lookup.mjs")) {
  console.error("lookup: COULD NOT RUN — invoked as main but module identity did not match");
  process.exit(2);
}
