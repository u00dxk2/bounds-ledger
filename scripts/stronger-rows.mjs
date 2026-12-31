#!/usr/bin/env node
/**
 * stronger-rows: one hand-read line beside an entry whose table lists a stronger bound in a higher row (A-161).
 *
 * WHY. The site shows the LAST-LISTED row of each table, and upstream's tables are not in order of strength.
 * On 2026-12-31 nine entries showed a row that a higher row of the same table beats (88a showed 240 while the
 * table also lists 186); that day's two refreshes gave 13a a stronger last row and 22g a weaker one, so there are still nine. No rule ranks these cells (extract-pins.mjs says why), so a person reads each one.
 *
 * WHAT A NOTE CLAIMS: a row higher in the same table, at our copy, lists a stronger bound on that side. The
 * value and the reference are cut from the row, never typed. A note may also quote the source, in quotation
 * marks. It never paraphrases: two outside reviews found our own status sentences saying more than the source.
 * WHAT IT DOES NOT CLAIM: that either row is correct, that the higher row is the best one known, or that an
 * entry without a note has no stronger row above it. This module never looks for one.
 *
 * WHAT IT REFUSES, by throwing, so no page is composed: a shown row that is no longer the last one; a higher
 * row that is gone, repeated, or now the last one; decimals that are not stronger on the stated side; and any
 * other change to that constant's file since it was read; a quote that is not in that file letter for letter.
 * WHAT IT CANNOT SEE: a true quote that is about another row, or that leaves out something that matters.
 * The way out is always the same: read the file again, then rewrite or remove the entry.
 *
 *   node scripts/stronger-rows.mjs             # check every entry against the mirror
 *   node scripts/stronger-rows.mjs --selftest  # offline; proves each refusal fires
 */
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tableIn, firstCell, cellAt } from "./lib/table-row.mjs";
import { isConstantId } from "./lib/constant-id.mjs";
import { isEntryModule } from "./lib/entry-module.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FIELDS = ["id", "side", "readOn", "fileSha256", "shownRow", "strongerRow", "shownDecimal", "strongerDecimal"];
const lf = (s) => String(s).replace(/\r\n/g, "\n");
export const fileHash = (text) => createHash("sha256").update(lf(text), "utf8").digest("hex");

export function sideRows(text, side) {
  const m = lf(text).match(new RegExp(`^## Known ${side} bounds\\s*$([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, "m"));
  const t = m ? tableIn(m[1]) : null;
  return t && !t.problem ? t.rows : [];
}

// In-page links lose their target when a cell is quoted elsewhere, so only their text is kept.
const plain = (cell) => String(cell ?? "").replace(/<a href="#[^"<>]*">([^<]*)<\/a>/g, "$1").replace(/\[([^[\]]*)\]\(#[^()]*\)/g, "$1").trim();

export function noteText(e) {
  const quoted = e.quote === null ? "" : ` In the source's words: "${e.quote}"${/[.!?]$/.test(e.quote) ? "" : "."}`;
  return `A higher row of the same table lists a stronger ${e.side} bound: ${plain(firstCell(e.strongerRow, { escaped: "keep" }))} ${plain(cellAt(e.strongerRow, 1))}.${quoted} This note does not judge whether either row is correct.`;
}

/** The first thing wrong with an entry, as a sentence, or null. `text` is the constant's mirrored file. */
export function entryProblem(e, text) {
  const missing = FIELDS.find((f) => typeof e?.[f] !== "string" || !e[f].trim());
  if (missing) return `${missing} is missing`;
  const extra = Object.keys(e).find((k) => !FIELDS.includes(k) && k !== "quote");
  if (extra) return `${extra} is not a field of this list`;
  if (e.side !== "upper" && e.side !== "lower") return "side must be upper or lower";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.readOn)) return "readOn must be a YYYY-MM-DD day";
  if (e.quote !== null && (typeof e.quote !== "string" || e.quote.trim() !== e.quote || !e.quote || /["\n]/.test(e.quote))) return "quote must be the source's own words on one line, or null";
  if (/\brecords?\b|best known|strongest|\bproved\b/i.test(e.quote ?? "")) return "the quote claims more than a listing";
  if (typeof text !== "string") return "the mirror has no file for this constant";
  const rows = sideRows(text, e.side);
  const last = rows.length - 1;
  if (last < 0) return `no ${e.side}-bound table was found`;
  if (rows[last] === e.strongerRow) return "the stronger row is now the last-listed row, so the note is not needed";
  const hits = rows.filter((r) => r === e.strongerRow).length;
  if (hits !== 1) return `the stronger row appears ${hits} times in the table, not once`;
  if (rows[last] !== e.shownRow) return "the last-listed row is not the one the note was written beside";
  const [a, b] = [e.shownDecimal, e.strongerDecimal];
  if (!/^\d+(\.\d+)?$/.test(a) || !/^\d+(\.\d+)?$/.test(b)) return "shownDecimal and strongerDecimal must be plain decimals";
  if (!(e.side === "upper" ? Number(b) < Number(a) : Number(b) > Number(a))) return `${b} is not stronger than ${a} for the ${e.side} side`;
  if (e.quote !== null && !lf(text).includes(e.quote)) return "the quote is not in the constant's file, letter for letter";
  if (fileHash(text) !== e.fileSha256) return "the constant's file has changed since it was read";
  return null;
}

/** Map of "<id>:<side>" to { shownRow, strongerRow, text }. Throws on the first entry that no longer holds. */
export function checkedNotes(store, readConstant) {
  if (!store || !Array.isArray(store.entries)) throw new Error("stronger-rows: refusing: ledger/stronger-rows.json has no entries list");
  const out = new Map();
  for (const e of store.entries) {
    const at = `${e?.id} ${e?.side}`;
    const why = !isConstantId(e?.id) ? "id is not a constant id" : out.has(`${e.id}:${e.side}`) ? "it is listed twice" : entryProblem(e, readConstant(e.id));
    if (why) throw new Error(`stronger-rows: refusing: the note for ${at} is stale or malformed: ${why}. Read that constant's file, then rewrite or remove its entry in ledger/stronger-rows.json; no page was composed`);
    out.set(`${e.id}:${e.side}`, { shownRow: e.shownRow, strongerRow: e.strongerRow, text: noteText(e) });
  }
  return out;
}

export function loadStrongerNotes(root = ROOT) {
  const p = join(root, "ledger", "stronger-rows.json");
  if (!existsSync(p)) return new Map();
  return checkedNotes(JSON.parse(readFileSync(p, "utf8")), (id) => {
    const f = join(root, "ledger", "teorth-optimizationproblems", "constants", `${id}.md`);
    return existsSync(f) ? readFileSync(f, "utf8") : null;
  });
}

/** The note for one side of one constant, or null. The pinned row must be the row the note was written beside. */
export function noteFor(notes, id, side, pinnedRow) {
  const n = notes.get(`${id}:${side}`);
  if (!n) return null;
  if (n.shownRow !== pinnedRow) throw new Error(`stronger-rows: refusing: the pinned ${side} row of ${id} is not the row its note was written beside; run extract-pins, then read the file again`);
  return n;
}

function selftest() {
  const fails = [];
  const expect = (name, ok) => { if (!ok) fails.push(name); console.log(`${ok ? "ok  " : "FAIL"} ${name}`); };
  const S = "| $186$ | <a href=\"#A\">[A]</a> | first |", L = "| $240$ | [B] | second |";
  const file = (rows, tail = "Status: a preprint.") => `# T\n\n## Known upper bounds\n\n| Bound | Reference | Comments |\n| --- | --- | --- |\n${rows.join("\n")}\n\n## Known lower bounds\n\n| Bound | Reference | Comments |\n| --- | --- | --- |\n| $2$ | [C] | x |\n\n## References\n\n${tail}\n`;
  const good = file([S, L]);
  const e = { id: "9z", side: "upper", readOn: "2026-12-31", fileSha256: fileHash(good), shownRow: L, strongerRow: S, shownDecimal: "240", strongerDecimal: "186", quote: "a preprint" };
  const why = (text, over = {}) => entryProblem({ ...e, ...over }, text) || "";
  expect("control: a true note passes, with either line ending", why(good) === "" && why(good.replace(/\n/g, "\r\n")) === "");
  expect("the note quotes the row's own value and reference, and judges neither", noteText(e) === "A higher row of the same table lists a stronger upper bound: $186$ [A]. In the source's words: \"a preprint\". This note does not judge whether either row is correct.");
  expect("a note without a quote says nothing about status", why(good, { quote: null }) === "" && noteText({ ...e, quote: null }) === "A higher row of the same table lists a stronger upper bound: $186$ [A]. This note does not judge whether either row is correct.");
  expect("a quote with one letter changed refuses", /not in the constant's file, letter for letter/.test(why(good, { quote: "a reprint" })) && /letter for letter/.test(why(good, { quote: "A preprint" })));
  expect("a quote left out, empty or holding a quotation mark refuses", [undefined, "", 'a "preprint'].every((quote) => /own words on one line, or null/.test(why(good, { quote }))));
  expect("a new last row refuses", /not the one the note was written beside/.test(why(file([S, L, "| $250$ | [D] | y |"]))));
  expect("a reworded last row refuses", /not the one the note was written beside/.test(why(file([S, L.replace("second", "changed")]))));
  expect("a vanished stronger row refuses", /appears 0 times/.test(why(file([L]))));
  expect("a stronger row that becomes last refuses", /now the last-listed row/.test(why(file([L, S]))));
  expect("a repeated stronger row refuses", /appears 2 times/.test(why(file([S, S, L]))));
  expect("a status change elsewhere in the file refuses", /has changed since it was read/.test(why(file([S, L], "Status: a preprint. Refereed."))));
  expect("a weaker value refuses", /is not stronger/.test(why(good, { strongerDecimal: "250" })));
  expect("a row from the other side's table refuses", /appears 0 times/.test(why(good, { strongerRow: "| $2$ | [C] | x |" })));
  expect("a quote that claims more than a listing refuses", /claims more/.test(why(good, { quote: "This is the record." })));
  expect("a missing file and a missing field refuse", /no file/.test(why(null)) && /readOn is missing/.test(why(good, { readOn: "" })));
  const throws = (fn, re) => { try { fn(); return false; } catch (x) { return re.test(x.message); } };
  expect("the loader throws, naming the entry", throws(() => checkedNotes({ entries: [e] }, () => file([L])), /note for 9z upper is stale/));
  expect("a duplicate entry throws", throws(() => checkedNotes({ entries: [e, e] }, () => good), /listed twice/));
  const notes = checkedNotes({ entries: [e] }, () => good);
  expect("a pin that is not the shown row throws; the other side has no note", throws(() => noteFor(notes, "9z", "upper", "| $1$ | [Q] |"), /not the row its note/) && noteFor(notes, "9z", "lower", "x") === null && noteFor(notes, "9z", "upper", L) !== null);
  console.log(fails.length ? `stronger-rows selftest: FAIL (${fails.length})` : "stronger-rows selftest: PASS");
  return fails.length ? 1 : 0;
}

if (isEntryModule(import.meta.url)) {
  if (process.argv.includes("--selftest")) process.exitCode = selftest();
  else {
    try {
      const notes = loadStrongerNotes();
      for (const [k, n] of notes) console.log(`${k}  ${n.text}`);
      console.log(`RESULT: PASS: ${notes.size} notes hold against the mirror`);
    } catch (x) { console.log(`RESULT: FAIL: ${x.message}`); process.exitCode = 1; }
  }
}
