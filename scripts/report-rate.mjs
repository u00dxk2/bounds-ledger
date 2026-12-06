#!/usr/bin/env node
// STATUS 2026-08-27: G-3 CLOSED MET 2026-08-26 (value 2, David's ruling). G-4 is Tier-0 now.
// Everything below that speaks of G-3 in the present tense is HISTORICAL RATIONALE for why this
// script was built; read it that way. What changed materially: with G-3 closed this stopped being
// a LEADING indicator and became the thing itself, because an issue arriving through a per-row
// link has no artifact we authored in its causal path — which is G-4's entire condition.
// Found by the sibling sweep the fix-then-grep rule demands: I corrected this file's OUTPUT line
// earlier today and left this header, which is the same incomplete-correction shape the fix was for.
// G-3's missing leading indicator: has anyone OUTSIDE Skylark used the ledger and acted on it?
//
// WHY THIS EXISTS. G-3 reads 0 and will keep reading 0 for reasons that carry no information,
// because nothing counts the one intent signal this lane already emits. Every one of the 222
// rows on the public page carries its own prefilled "looks wrong?" link (render-site.mjs
// flagUrl), and a visitor who uses it files an issue whose title and body we authored. Nothing
// has ever counted those.
//
// WHY IT COUNTS ARRIVALS, NOT CLICKS. The page is static on GitHub Pages: we have no server
// logs and are not adding analytics to the page to get them. That constraint turns out to be an
// improvement — a click measures curiosity, a filed report measures someone who read a row,
// disbelieved it, and did something. The second is what G-3 actually asks about.
//
// WHY THE ZERO IS TRUSTWORTHY. A zero from a dead probe is indistinguishable from a measured
// zero, so this refuses to print a bare 0. It reports the RAW denominator, classifies every
// issue, and requires the classified parts to SUM to the raw count — 0 outside reports against
// 25 issues we can see and account for is a measurement; 0 against 0 fetched is a broken probe,
// and it says so. The number-provenance floor, applied to our own instrument.
//
// "IS THIS NUMBER MINE?" Our own CI files most of the issues in this repo (the drift alarm posts
// as app/github-actions) and we file some by hand. Those are excluded by AUTHOR and reported
// separately, exactly as the traffic sampler's clone count should have been and was not.

import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { mtToday } from "./lib/mt-date.mjs";

export const OWNER = "u00dxk2";
export const REPO = "u00dxk2/bounds-ledger";
// The public flip. Used only to say how long the zero has been a zero.
export const PUBLIC_SINCE = "2026-08-08";

// Authors whose issues are OURS. The bot files the drift alarm; the owner is us.
export function isOurs(issue) {
  const login = issue?.author?.login ?? "";
  return login === OWNER || login.startsWith("app/") || login === "github-actions";
}

// The prefilled shapes the site emits — two from render-site.mjs and one from render-ramsey.mjs.
// Title match is primary; the body markers are a fallback because a reporter may retitle the issue
// before filing it, and that is a REAL report we would otherwise drop.
//
// The `Survey:` marker was added 2026-09-17 with the second watched area (A-54). Without it a
// reader who retitled a report from ramsey.html was classified as outsideOther — it vanished from
// the arrival count while the sum-check still reconciled, so nothing would have shown the loss.
// Found by adversarial review, which retitled a real report link from that page and watched the
// arrival count fall from one to zero.
//
// The empty-state links were retitled on 2026-12-04 (A-109) from "Constant not tracked:" to
// "Searched for:", because a search that found nothing cannot show a constant is untracked. Both
// titles count: a draft opened from a cached page still carries the old one. The body's OPENING
// ("I searched the ledger for: ", written by render-site.mjs askHref as its first line) catches a
// retitled draft; it is anchored to the start of the body after any leading whitespace (blank
// lines and indentation included), with no /m, so the BODY rule does not count an issue that
// quotes the phrase after other text, but does count one that opens with it after only
// whitespace. The title rules run first: an issue titled "Searched for: X" counts whatever its
// body says. This reads issue TEXT and
// author only: it cannot see which link a reader used, so an unrelated issue that happens to open
// with one of these prefixes would be counted too (Codex r1, 2026-12-04; accepted as the cost of
// counting retitled reports). render-site.mjs's selftest runs its own links through this
// function, so a retitle there that this cannot read fails that selftest.
export function arrivalKind(issue) {
  const title = String(issue?.title ?? "");
  const body = String(issue?.body ?? "");
  if (/^Row looks wrong:/.test(title)) return "row-link";
  if (/^Searched for: /.test(title)) return "empty-state";
  if (/^Constant not tracked:/.test(title)) return "empty-state";
  if (/^\s*I searched the ledger for: /.test(body)) return "empty-state";
  if (/^Ledger mirror: upstream /m.test(body)) return "row-link";
  if (/^Survey: Small Ramsey Numbers \(EJC dynamic survey DS1\), revision /m.test(body)) return "row-link";
  return null;
}

export function classify(issues) {
  const out = { raw: issues.length, ours: 0, outsideArrivals: [], outsideOther: 0, byKind: {} };
  for (const it of issues) {
    if (isOurs(it)) { out.ours++; continue; }
    const kind = arrivalKind(it);
    if (kind) {
      out.outsideArrivals.push({ number: it.number, kind, title: it.title });
      out.byKind[kind] = (out.byKind[kind] ?? 0) + 1;
    } else {
      out.outsideOther++;
    }
  }
  // The sum-check. If these do not reconcile, the classifier is lying and the caller must not
  // report any component as a measurement.
  out.reconciles = out.ours + out.outsideArrivals.length + out.outsideOther === out.raw;
  return out;
}

export function daysSince(dateStr, today) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [Y, M, D] = today.split("-").map(Number);
  return Math.round((Date.UTC(Y, M - 1, D) - Date.UTC(y, m - 1, d)) / 86400000);
}

function fetchIssues() {
  // `gh issue list` excludes pull requests by construction. The REST .../issues endpoint does
  // NOT — it counts PRs as issues, which silently inflated an open-issue count in this repo on
  // 2026-08-17. Using the porcelain here is deliberate.
  const raw = execFileSync("gh", [
    "issue", "list", "--repo", REPO, "--state", "all", "--limit", "500",
    "--json", "number,title,author,body,createdAt",
  ], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  return JSON.parse(raw);
}

async function selftest() {
  const assert = (await import("node:assert/strict")).default;

  const bot = { number: 1, title: "Drift: constants/2a.md (2026-08-12)", author: { login: "app/github-actions" }, body: "" };
  const mine = { number: 2, title: "Check error: bounds-ledger could not reach 2 cited source(s)", author: { login: OWNER }, body: "" };
  const rowReport = { number: 3, title: "Row looks wrong: The real Grothendieck constant (10a)", author: { login: "a-stranger" }, body: "Constant: ...\nLedger mirror: upstream 5c4aeee" };
  const retitled = { number: 4, title: "this bound moved in June", author: { login: "a-stranger" }, body: "Constant: X (12a)\nLedger mirror: upstream 5c4aeee\n" };
  const notTracked = { number: 5, title: "Constant not tracked: Freiman", author: { login: "a-stranger" }, body: "" };
  const unrelated = { number: 6, title: "typo in the readme", author: { login: "a-stranger" }, body: "" };
  // A-109 (2026-12-04): the current empty-state titles, a retitled draft, and a quote that must NOT count.
  const searched = { number: 9, title: "Searched for: Freiman", author: { login: "a-stranger" }, body: "I searched the ledger for: Freiman\n\nWhat I was trying to check:\n" };
  const nearSearched = { number: 10, title: "Searched for: 1.5029 (near matches shown)", author: { login: "a-stranger" }, body: "I searched the ledger for: 1.5029\n\n" };
  const searchRetitled = { number: 11, title: "is Freiman's constant here?", author: { login: "a-stranger" }, body: "I searched the ledger for: Freiman\n\nWhat I was trying to check:\n" };
  // Each rule alone (Codex r1): a title with a rewritten body, and a body opening with whitespace.
  const searchedTitleOnly = { number: 13, title: "Searched for: Freiman", author: { login: "a-stranger" }, body: "rewrote the whole body" };
  const oldTitleOnly = { number: 14, title: "Constant not tracked: Freiman", author: { login: "a-stranger" }, body: "rewrote the whole body" };
  const indentedBody = { number: 15, title: "retitled", author: { login: "a-stranger" }, body: "\r\n  I searched the ledger for: Freiman\r\n" };
  const quotesPhrase = { number: 12, title: "suggestion for the search page", author: { login: "a-stranger" }, body: "The draft starts with\nI searched the ledger for: X\nwhich could be shorter." };
  // A-54's second watched area: the same two shapes, prefilled by render-ramsey.mjs.
  const ramsey = { number: 7, title: "Row looks wrong: Small Ramsey Numbers R(5, 5)", author: { login: "a-stranger" }, body: "Survey: Small Ramsey Numbers (EJC dynamic survey DS1), revision #18\nEntry: R(5, 5)\n" };
  const ramseyRetitled = { number: 8, title: "R(3,3) source disagreement", author: { login: "a-stranger" }, body: "Survey: Small Ramsey Numbers (EJC dynamic survey DS1), revision #18\nEntry: R(3, 3)\n" };

  // FIRES: each arrival shape is recognised, including the retitled one via its body marker.
  assert.equal(arrivalKind(rowReport), "row-link", "the prefilled row title must be recognised");
  assert.equal(arrivalKind(retitled), "row-link", "a RETITLED report must still be caught by its body marker");
  assert.equal(arrivalKind(searchRetitled), "empty-state", "a RETITLED empty-state draft must still be caught by its body's opening");
  assert.equal(arrivalKind(searched), "empty-state", "the current empty-state prefill must be recognised");
  assert.equal(arrivalKind(nearSearched), "empty-state", "the near-match prefill must be recognised");
  assert.equal(arrivalKind(notTracked), "empty-state", "the OLD empty-state prefill must still be recognised (a draft opened from a cached page)");
  assert.equal(arrivalKind(searchedTitleOnly), "empty-state", "the current title must count on its own, with the body rewritten");
  assert.equal(arrivalKind(oldTitleOnly), "empty-state", "the old title must count on its own, with the body rewritten");
  assert.equal(arrivalKind(indentedBody), "empty-state", "a body whose first line carries leading whitespace must still count");
  assert.equal(arrivalKind({ ...indentedBody, body: "   I searched the ledger for: Freiman" }), "empty-state", "indentation on the body's very first line must still count");
  assert.equal(arrivalKind(quotesPhrase), null, "an issue with an unrelated title that quotes the body phrase after other text is not an arrival");
  assert.equal(arrivalKind(ramsey), "row-link", "a report from the Small Ramsey Numbers page must be recognised");
  assert.equal(arrivalKind(ramseyRetitled), "row-link", "a RETITLED Small Ramsey Numbers report must still be caught by its body marker");

  // SILENT: ours and unrelated are not arrivals.
  assert.equal(arrivalKind(unrelated), null, "an unrelated outside issue is not an arrival");
  assert.equal(isOurs(bot), true, "the CI bot is ours");
  assert.equal(isOurs(mine), true, "the owner is ours");
  assert.equal(isOurs(rowReport), false, "a stranger is not ours");

  // The whole-corpus behaviour, including the sum-check.
  const c = classify([bot, mine, rowReport, retitled, notTracked, unrelated, ramsey, ramseyRetitled, searched, nearSearched, searchRetitled, quotesPhrase]);
  assert.equal(c.raw, 12);
  assert.equal(c.ours, 2, "both of ours must be excluded by author");
  assert.equal(c.outsideArrivals.length, 8, "eight outside arrivals");
  assert.equal(c.outsideOther, 2, "two outside issues that are not arrivals (one unrelated, one quoting the phrase)");
  assert.equal(c.reconciles, true, "parts must sum to the raw count");

  // THE MEASURED-ZERO CASE, which is the state this repo is actually in: issues exist, all ours,
  // zero arrivals — and it must still reconcile, because that is what makes the zero a
  // measurement rather than a dead probe.
  const allOurs = classify([bot, mine]);
  assert.equal(allOurs.outsideArrivals.length, 0);
  assert.equal(allOurs.raw, 2, "the denominator must be reported even when the numerator is 0");
  assert.equal(allOurs.reconciles, true, "a measured zero still reconciles");

  // A BROKEN probe (nothing fetched) must be distinguishable from a measured zero.
  const empty = classify([]);
  assert.equal(empty.raw, 0, "an empty fetch reports a zero DENOMINATOR, which the caller must refuse to read as a measurement");

  assert.equal(daysSince("2026-08-08", "2026-08-25"), 17, "day arithmetic");

  console.log("report-rate selftest: PASS (recognises the prefilled row title, a RETITLED report via its body marker, the empty-state prefill under its current and its old title, " +
    "and a retitled empty-state draft by its body's opening (after any leading whitespace), and not by a quote of it after other text under an unrelated title; " +
    "silent on an unrelated outside issue; excludes the CI bot and the owner by author; parts sum to the raw count; " +
    "a measured zero still reports its denominator and reconciles; an empty fetch is distinguishable from a measured zero)");
}

async function main() {
  if (process.argv.includes("--selftest")) { await selftest(); return; }

  const today = mtToday();
  let issues;
  try {
    issues = fetchIssues();
  } catch {
    console.log("report-rate: COULD NOT RUN — gh unavailable or the issue list could not be read.");
    console.log("A zero here would be indistinguishable from a measured zero, so no figure is printed.");
    process.exit(2);
  }

  const c = classify(issues);
  // --send (analytics session 2, 2026-12-06): one aggregate event for THIS run. Counts only: the
  // titles and numbers printed below for an outside arrival are never sent. Send rules fixed
  // before day 1: COULD NOT RUN and DENOMINATOR IS ZERO send nothing (UNREAD is never 0); a failed
  // reconcile sends reconciled:false, because its parts are the evidence. A send that does not
  // happen exits 4 on an otherwise clean run.
  const send = async (reconciled) => {
    if (!process.argv.includes("--send")) return true;
    try {
      const { sendFromReader } = await import("./lib/analytics-job.mjs");
      const r = await sendFromReader("report_arrivals_counted", () => ({
        raw_issues: c.raw, ours_excluded: c.ours, outside_not_arrival: c.outsideOther,
        outside_arrivals: c.outsideArrivals.length, reconciled,
      }));
      return r.sent;
    } catch {
      console.log("analytics: NOT SENT report_arrivals_counted — internal");
      return false;
    }
  };
  console.log(`# Report arrivals — ${today} MT · ${daysSince(PUBLIC_SINCE, today)} day(s) since the public flip`);
  console.log(`raw issues fetched: ${c.raw} (pull requests excluded by construction — gh issue list, not the REST issues endpoint)`);
  console.log(`  ours (CI bot + owner), excluded: ${c.ours}`);
  console.log(`  outside, not an arrival:        ${c.outsideOther}`);
  console.log(`  OUTSIDE ARRIVALS:               ${c.outsideArrivals.length}`);
  for (const a of c.outsideArrivals) console.log(`    #${a.number} [${a.kind}] ${a.title}`);

  if (!c.reconciles) {
    console.log(`\nRECONCILE FAILED: ${c.ours} + ${c.outsideArrivals.length} + ${c.outsideOther} != ${c.raw}.`);
    console.log("Do NOT quote any component above — the classifier is not accounting for every row.");
    if (c.raw > 0) await send(false);
    process.exit(3);
  }
  if (c.raw === 0) {
    console.log("\nDENOMINATOR IS ZERO — nothing was fetched, so the 0 above is a DEAD PROBE, not a measurement.");
    process.exit(2);
  }

  console.log(`\nparts reconcile: ${c.ours} + ${c.outsideArrivals.length} + ${c.outsideOther} = ${c.raw}.`);
  console.log(`So ${c.outsideArrivals.length} is a MEASURED figure: the probe demonstrably sees ${c.raw} issue(s) and accounts for every one.`);
  console.log("This counts ARRIVALS, never clicks — the page is static and carries no analytics.");
  console.log("A click measures curiosity; a filed report measures someone who read a row, disbelieved it, and acted.");
  console.log("G-4 asks for n=1, and this stopped being a LEADING indicator when G-3 closed 2026-08-26:");
  console.log("an issue arriving through a per-row link has no artifact we authored in its causal path,");
  console.log("which is G-4's whole condition — so this is the thing itself. It renders no verdict.");
  if (!(await send(true))) process.exitCode = 4;
}

const entry = process.argv[1] ? pathToFileURL(realpathSync(process.argv[1])).href : null;
if (entry === import.meta.url) {
  await main();
} else if (process.argv[1]?.endsWith("report-rate.mjs")) {
  console.error("report-rate: COULD NOT RUN — invoked as main but module identity did not match");
  process.exit(2);
}
