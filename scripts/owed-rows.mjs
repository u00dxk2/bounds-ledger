#!/usr/bin/env node
// owed-rows — the primer's "Owed, dated" list, as the OUTPUT of a query.
//
// Why this exists (Q12 #19, 2026-12-05): the 2026-12-04 primer's owed list was
// typed by hand and missed A-78 and thirteen rows due 12-09; the 12-05 primer's
// list came from an unsaved `node -e`. A list a session hands to the next one
// is a claim about the ledger, so it is printed by a named command that a reader
// can re-run, never composed.
//
// It resolves each not-closed row's date with the FLEET resolver
// (skylark-site src/lib/cc-due-gates.mjs resolveSignalDate: the earliest clock
// across every signal-date field, past-triggerDate residue discharged), so this
// list and the due scan (`check-due-gates-dispositioned`) cannot disagree about
// which date a row carries. Local-only: it needs the skylark-site checkout,
// which CI does not have, so it is deliberately NOT in `npm test` or CI.
//
//   node scripts/owed-rows.mjs [--through YYYY-MM-DD] [--today YYYY-MM-DD]
//
// --through defaults to today + 7 days (MT). Prints one primer-ready line, then
// the rows with no resolvable date (named, never dropped), then a count line.
// Exit 0 printed · 2 could not run (skylark-site unresolved, ledger unreadable,
// bad argument). An empty window prints "none through <date>", never a bare
// blank, so a reader cannot mistake a broken run for a quiet week.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolveSkylarkSiteRoot, skylarkSiteRootRefusalLine } from "./lib/skylark-site-root.mjs";
import { isEntryModule } from "./lib/entry-module.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const LEDGER = join(here, "..", "continuity", "items.json");
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function fail(msg) {
  console.error(`owed-rows: NOT RUNNABLE — ${msg}`);
  process.exit(2);
}

function argValue(flag) {
  const i = process.argv.indexOf(flag);
  if (i < 0) return null;
  const v = process.argv[i + 1];
  if (!v || !DATE.test(v)) fail(`${flag} needs a YYYY-MM-DD date`);
  return v;
}

function mtToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver" }).format(new Date());
}

function addDays(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function main() {
const unknown = process.argv.slice(2).filter((a) => a.startsWith("--") && !["--through", "--today"].includes(a));
if (unknown.length) fail(`unrecognised flag ${unknown[0]}`);

const today = argValue("--today") ?? mtToday();
const through = argValue("--through") ?? addDays(today, 7);

const site = resolveSkylarkSiteRoot();
if (!site.ok) {
  console.error(skylarkSiteRootRefusalLine("owed-rows", site));
  process.exit(2);
}
let lib;
try {
  lib = await import(pathToFileURL(join(site.root, "src", "lib", "cc-due-gates.mjs")).href);
} catch {
  fail(`could not load the fleet resolver from ${site.root}`);
}
let doc;
try {
  doc = lib.normalizeDoc(JSON.parse(readFileSync(LEDGER, "utf8")));
} catch {
  fail(`could not read ${LEDGER}`);
}
const declared = typeof doc?.meta?.signalDateField === "string" ? doc.meta.signalDateField.trim() : "";

const open = (doc.items ?? []).filter((it) => !lib.isClosed(it));
const byDate = new Map();
const undated = [];
for (const it of open) {
  const r = lib.resolveSignalDate(it, declared, today);
  if (!r || !DATE.test(r.date)) {
    undated.push(it.id);
    continue;
  }
  if (r.date > through) continue;
  if (!byDate.has(r.date)) byDate.set(r.date, []);
  byDate.get(r.date).push(it.id);
}

const dates = [...byDate.keys()].sort();
const listed = dates.reduce((n, d) => n + byDate.get(d).length, 0);
const parts = dates.map((d) => {
  const ids = byDate.get(d).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const when = d < today ? `${d.slice(5)} (OVERDUE)` : d.slice(5);
  return `${ids.map((id) => `\`${id}\``).join(", ")} ${when}`;
});
console.log(
  `**Owed, dated** (\`node scripts/owed-rows.mjs --through ${through}\`, read ${today}): ` +
    (parts.length ? `${parts.join("; ")}.` : `none through ${through}.`),
);
if (undated.length) console.log(`No resolvable date (not in the list above): ${undated.map((id) => `\`${id}\``).join(", ")}.`);
console.error(
  `owed-rows: ${listed} of ${open.length} not-closed row(s) dated on or before ${through}; ${undated.length} undated; ledger ${LEDGER}`,
);
}

// Inert on import (check-import-inert, A-98): only a direct run executes.
if (isEntryModule(import.meta.url)) await main();
