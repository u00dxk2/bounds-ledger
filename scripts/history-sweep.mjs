#!/usr/bin/env node
// Verified no-secrets sweep over the FULL reachable git history — the A-13 public-flip gate.
//
// usage: history-sweep.mjs [--selftest | --staged | --scheduled [--drill] | --list-keys]
// exit 0 = no secret-shaped content found in any reachable commit · 1 = hits · 2 = error
//
// IT IS NOW BOTH A GATE AND A MONITOR. The no-flag `sweep()` is the one-time pre-flip gate (A-13):
// flipping this repo public exposed every commit, not just the tip, so it ran once before that
// decision and its output went in the flip package. `--scheduled` is A-7's R7, the daily monitor,
// which this file's header used to say was fleet-owned and must not be solved locally ahead of the
// coordinated wave. SUPERSEDED 2026-09-17: the orchestrator licensed this lane to ship it after
// fifty days with no fleet date (bus 63246b2b asked, b5932dd5 answered). It runs from
// .github/workflows/history-sweep.yml at fetch-depth 0.
//
// WHAT IS READ (readHistory below): every commit reachable from any ref, its message, its default git
// notes and its diff, with `--text` so a file git would call binary is still diffed, and
// `--diff-merges=first-parent` so a MERGE commit's own diff is scanned. Plain `git log -p` prints no
// diff for a merge at all, so a secret introduced while resolving a conflict was invisible; the
// selftest builds exactly that history and requires a hit.
//
// CEILING (named, not hidden): commits no ref reaches are NOT scanned, and that includes commits
// a history rewrite removed — which GitHub can go on serving by sha until its cached views are
// purged. A clone does not contain them and the sweep cannot fetch what it cannot name; naming
// them in the repo would publish the very citations scripts/check-orphan-shas.mjs forbids. Their
// remedy is the purge, not this scan.
//
// PATTERNS ARE STRUCTURAL, NOT ENTROPIC. A generic "long hex string" rule would fire on every
// commit sha in ledger/**/manifest.json and on the mathematical content itself, and an alarm
// that fires constantly carries no information (this lane's founding defect). Every pattern
// below keys on a credential's distinctive PREFIX or an assignment shape.

import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const DISPOSITIONS = join(ROOT, "continuity", "history-sweep-dispositions.json");

const PATTERNS = [
  ["github-pat", /\bghp_[A-Za-z0-9]{20,}/],
  ["github-fine-grained-pat", /\bgithub_pat_[A-Za-z0-9_]{20,}/],
  ["github-oauth", /\bgho_[A-Za-z0-9]{20,}/],
  ["anthropic-key", /\bsk-ant-[A-Za-z0-9-]{20,}/],
  ["openai-key", /\bsk-(?:proj-|admin-)?[A-Za-z0-9]{32,}/],
  ["stripe-live-key", /\b[sr]k_live_[A-Za-z0-9]{20,}/],
  ["aws-access-key", /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ["slack-token", /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ["sentry-auth-token", /\bsntr[a-z]{1,2}_[A-Za-z0-9]{20,}/],
  ["private-key-block", /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/],
  ["jwt", /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\./],
  ["db-url-with-password", /\b(?:postgres|postgresql|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s:@/]+:[^\s@/]+@/],
  // Vendor shapes added 2026-10-05: each has a distinctive prefix, so none of them can fire on a
  // commit sha or on the mirror's mathematics.
  // Personal tokens are dp.pt.<secret>; service tokens carry the config name first: dp.st.<config>.<secret>.
  ["doppler-token", /\bdp\.(?:st|pt|sa|ct|scim|audit)\.(?:[A-Za-z0-9_-]+\.)?[A-Za-z0-9_-]{20,}/],
  ["sendgrid-key", /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/],
  ["google-api-key", /\bAIza[0-9A-Za-z_-]{35}/],
  ["render-api-key", /\brnd_[A-Za-z0-9]{20,}/],
  ["posthog-personal-key", /\bphx_[A-Za-z0-9]{30,}/],
  // Added 2026-12-05 (analytics session 2): the PROJECT capture token. PostHog designs it for
  // client-side use, but this lane sends from local jobs only and its rule is that the token never
  // appears in the repo, so a match is a possible disclosure under that rule. Red-armed before the
  // pattern existed. No leading \b (Codex r1, MEDIUM): a key glued to an identifier
  // ("X_phc_...") must still fire; the other patterns keep theirs.
  ["posthog-project-key", /phc_[A-Za-z0-9]{30,}/],
  // assignment shapes: KEY=<20+ non-space chars>, excluding obvious placeholders
  // Keyword set is deliberately broader than SECRET/PASSWORD: the portfolio's own credentials
  // include CC_PROMPTS_PIN, which the first draft of this pattern could not see. Caught by this
  // file's own fixture, not by review.
  // THE PLACEHOLDER RULE IS POSITIONAL (BL-R3, 2026-10-05): a value is a placeholder only if it
  // BEGINS with a placeholder marker. Nothing after the start of the value can exempt it. Two
  // rounds found the same defect in the earlier shape, which searched for the marker anywhere in
  // what followed: first `.*` (a trailing "# your ..." comment hid a real value), then the value's
  // own character class (a comment glued on with ";#example" still sat inside it). A positional
  // rule has no boundary to argue about. Its failure mode is a REFUSAL: a value that is masked
  // mid-string ("sk-...xxxx") now fires and is dispositioned by a human, never silently passed.
  ["secret-assignment", /\b[A-Z0-9_]*(?:SECRET|PASSWORD|PASSWD|API_?KEY|ACCESS_?TOKEN|AUTH_?TOKEN|PRIVATE_?KEY|CREDENTIAL|_PIN|_TOKEN|_KEY)[A-Z0-9_]*\s*[=:]\s*["']?(?!\s*$)(?!(?:\$\{|<|xxx|XXX|your|YOUR|example|EXAMPLE|placeholder|PLACEHOLDER|redacted|REDACTED|\*\*\*))[^\s"'`]{20,}/],
];

// WHAT THIS SCRIPT PRINTS (2026-12-23). Every line any mode prints is a fixed sentence from LINES,
// built by render(). A value goes into a sentence only as one of the kinds in KINDS: a whole number, a
// hash, a known pattern name, a known error code. Anything else prints as "(withheld)". A kind checks
// shape, not origin, so every caller passes a value this script computed or git gave as a commit id,
// never one copied from a disposition record. So no
// file name, commit message, exception text or disposition free text is printed in any mode, and
// nothing has to decide whether such text looks secret. A hit is located by its commit and its line
// number in that commit's diff; the file name is read there, by hand, on the reader's own machine.
// Two exceptions: --selftest reports on invented fixtures and scans no real content, and Node's own
// start-up errors come before any line of this script runs.
// HOW GIT IS READ (2026-12-23). Only git's plumbing commands (diff-tree, diff-index, rev-list), never
// `git log` or `git diff`. Those two are made for people, and a person's own settings change what they
// print: short commit ids, decorations, another format, no path prefixes, an external diff program.
// Plumbing ignores the log.*, format.* and diff.* display settings, so there is no list of settings to
// switch off here. The selftest sets nine of them and requires the same output.
const DIFF_ARGS = ["-p", "-M", "--no-color", "--text"];
const COMMIT_ARGS = ["diff-tree", ...DIFF_ARGS, "--root", "--always", "--diff-merges=first-parent", "--notes", "--format=medium"];
const oneOf = (list) => (v) => list.includes(v);
const KINDS = {
  base: (v) => v === "HEAD" || KINDS.hash(v),
  n: (v) => Number.isSafeInteger(v) && v >= 0,
  hash: (v) => typeof v === "string" && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(v),
  pattern: oneOf([...PATTERNS.map(([name]) => name), "drill"]),
  code: oneOf(["ENOBUFS", "ENOENT", "EACCES", "EPERM", "ETIMEDOUT"]),
};
const LINES = {
  sweepHead: "history sweep — {n:commits} reachable commit(s), {n:patterns} pattern(s), {n:chars} characters of diff scanned",
  sweepClean: "CLEAN — no secret-shaped content in reachable history.",
  sweepFound: "FOUND {n:hits} secret-shaped hit(s) (matched text and file names withheld):",
  hit: "  [{pattern:pattern}] commit {hash:commit}, line {n:at} of its diff\n      line sha256 {hash:key}",
  hitStaged: "  [{pattern:pattern}] line {n:at} of the staged diff\n      line sha256 {hash:key}",
  hitDrill: "  [{pattern:pattern}] synthetic drill hit, not a real finding\n      line sha256 {hash:key}",
  howToFind: `To read a hit on your own machine: git -c core.quotePath=false ${COMMIT_ARGS.join(" ")} <commit>, then go to that line.`,
  keyRow: "{pattern:pattern}\t{hash:commit}\t{n:at}\t{hash:key}",
  keyTotal: "# {n:hits} hit(s), {n:distinct} distinct line(s); columns: pattern, commit, line of that commit's diff, line sha256",
  shallow: "REFUSED — this is a shallow checkout. A sweep here would scan a fraction of history and print CLEAN, which is worse than not running. Check out with fetch-depth: 0.",
  scheduledHead: "scheduled history sweep — {n:reachable} reachable commit(s) per git rev-list --all; the scan walked {n:walked}; {n:patterns} pattern(s), {n:chars} characters of diff",
  partial: "REFUSED — the scan walked {n:walked} commit(s) but {n:reachable} are reachable. It did not see all of history, so a CLEAN result would mean nothing.",
  tooFew: "REFUSED — only {n:reachable} commit(s) are reachable; this is not a full history.",
  known: "DISPOSITIONED [{pattern:pattern}] commit {hash:commit}, line {n:at} of its diff\n    line sha256 {hash:key}; the entry with this sha256 in continuity/history-sweep-dispositions.json gives the reason",
  newHits: "\nFOUND {n:hits} secret-shaped hit(s) with no disposition (matched text and file names withheld; this log is public):",
  newHitsRule: "\nEvery hit is named and dispositioned in writing, or the sweep stays red. A hit nobody can account for is a finding, never an entry in that file.",
  stale: "\nSTALE DISPOSITION(S) — {n:count} recorded hit(s) no longer match anything in history:",
  staleRow: "  entry {n:at} of the list in continuity/history-sweep-dispositions.json, counting from 1",
  staleRule: "History cannot normally lose a line, so this means the disposition file is wrong or history was rewritten. Re-derive the list; do not delete the entry to make this quiet.",
  scheduledClean: "\nCLEAN — {n:known} known fixture hit(s), each dispositioned above; no secret-shaped content in reachable history that is not accounted for.",
  stagedClean: "pre-commit sweep — CLEAN ({n:patterns} pattern(s) over the staged diff).",
  stagedFound: "pre-commit sweep — COMMIT BLOCKED, {n:hits} secret-shaped hit(s) staged (matched text and file names withheld: this output reaches terminals and transcripts):",
  stagedRule: `Nothing was committed. To read a hit on your own machine: git -c core.quotePath=false diff-index --cached ${DIFF_ARGS.join(" ")} {base:against}, then go to that line.\nCredentials come from the operator's environment at run time, never from a repo file — remove the value and re-stage. This repo is PUBLIC.`,
  error: "error: the sweep did not complete (error code {code:code}, git exit status {n:status}). The message is withheld because it can carry scanned text; run the git command by hand to see it.",
};
export function render(key, values = {}) {
  if (!Object.hasOwn(LINES, key)) return "(withheld)";
  return LINES[key].replace(/\{(\w+):(\w+)\}/g, (_, kind, name) => (KINDS[kind](values[name]) ? String(values[name]) : "(withheld)"));
}
const toConsole = (line) => console.log(line);

// NO FILE IS EXEMPT (since 2026-10-05). This file used to skip its own path for its fixtures; the
// skip was first also tested against each LINE (so any line naming this script was skipped), and
// then a review showed that a crafted diff line looking like a "+++ b/<this file>" header could
// borrow the exemption for the lines after it. The fixtures are now assembled at run time (see J()
// below), so this file's source matches nothing, and the file label a diff header gives is used
// only to key a hit's disposition, never to skip one and never to print. Its older versions in
// history, written before this, carry literal fixtures; each such line is dispositioned in
// continuity/history-sweep-dispositions.json like any other known fixture.

let gitCwd; // set only by the selftest, which runs the real modes against a scratch repository
let feedIds = (ids) => ids; // replaced only by the selftest, to make a real walk come up short
// core.quotePath=false: a non-ASCII path arrives as itself. A path git still quotes is decoded by
// unquoteGitPath, so the "+++" line always names the file it belongs to.
const git = (args, { input, maxBuffer = 512 * 1024 * 1024 } = {}) => execFileSync("git", ["-c", "core.quotePath=false", ...args], { encoding: "utf8", maxBuffer, cwd: gitCwd, input, stdio: [input === undefined ? "ignore" : "pipe", "pipe", "ignore"] }); // git's own stderr can name scanned content

// Shared by every mode that reads history, so the gate, the monitor and the key lister can never
// disagree about what "all of history" means. The commits are listed first and then printed in that
// order, so the scan knows which id each header must carry. `walked` counts the headers it met. When it
// is short of `reachable` this says so and returns null, because neither silence nor a location can be
// trusted then. A mode that forgot to check would throw on the null and exit 2, never report a result.
function readHistory(out) {
  const ids = git(["rev-list", "--all"]).split(/\r?\n/).filter(Boolean);
  const text = git([...COMMIT_ARGS, "--stdin"], { input: feedIds(ids).map((id) => `${id}\n`).join("") });
  const seen = scan(text, ids);
  if (seen.walked !== ids.length) {
    out(render("partial", { walked: seen.walked, reachable: ids.length }));
    return null;
  }
  return { ...seen, reachable: ids.length, chars: text.length };
}

export function unquoteGitPath(p) {
  if (!p.startsWith('"')) return p;
  const bytes = [];
  for (let i = 1; i < p.length - 1; i++) {
    const c = p[i];
    if (c !== "\\") { bytes.push(...Buffer.from(c, "utf8")); continue; }
    const n = p[++i];
    if (/[0-7]/.test(n)) { bytes.push(parseInt(p.slice(i, i + 3), 8)); i += 2; }
    else bytes.push({ n: 10, t: 9, r: 13, '"': 34, "\\": 92, a: 7, b: 8, f: 12, v: 11 }[n] ?? n.charCodeAt(0));
  }
  return Buffer.from(bytes).toString("utf8");
}

// `ids` are the commits whose headers the text must carry, in order; without them no line is a header.
function scan(text, ids = []) {
  const hits = [];
  const lines = text.split(/\r?\n/);
  let file = "(unknown)";
  let commit = null; // the commit a line belongs to, and the line that commit starts on
  let start = 0;
  let walked = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // A commit HEADER resets the file, because git prints the commit message between the
    // header and the first diff — and without this reset those message lines are attributed to
    // whatever file the PREVIOUS commit happened to end on. Found 2026-09-17 while dispositioning
    // the known hits: a secret-shaped line quoted in one commit's message was reported as living in
    // a script it has never appeared in. The hit was real; the location was fiction.
    // Header-shaped lines UPDATE THE LABEL and are then judged like every other line: none of these
    // branches skips matching. Until 2026-10-05 each ended in `continue`, so an added CONTENT line
    // that happened to begin "+++ b/" (a file containing "++ b/" before a token) was taken for a
    // header and never matched — the label decided what was read. Now it only keys the disposition.
    if (walked < ids.length && line === `commit ${ids[walked]}`) { file = "(commit message)"; commit = ids[walked++]; start = i; }
    else if (line.startsWith("diff --git ") || line.startsWith("diff --cc ") || line.startsWith("diff --combined ")) file = "(unparsed path)";
    else {
      const fm = line.match(/^\+\+\+ (b\/.+|"b\/.+")$/);
      if (fm) file = unquoteGitPath(fm[1]).replace(/^b\//, "");
    }
    for (const [name, re] of PATTERNS) {
      if (re.test(line)) hits.push({ name, file, full: line, commit, at: i - start + 1 });
    }
  }
  return { hits, walked };
}

function sweep({ log: out = toConsole } = {}) {
  const history = readHistory(out);
  if (!history) return 2;
  const { hits, reachable, chars } = history;
  out(render("sweepHead", { commits: reachable, patterns: PATTERNS.length, chars }));
  if (!hits.length) {
    out(render("sweepClean"));
    return 0;
  }
  out(render("sweepFound", { hits: hits.length }));
  for (const h of hits) out(renderHit(h));
  out(render("howToFind"));
  return 1;
}

// ---------------------------------------------------------------------------------------------
// A-7 R7: the SCHEDULED sweep. Licensed to this lane by the orchestrator on 2026-09-17 after the
// fleet wave it was waiting on had not arrived in fifty days.
//
// WHY THIS IS NOT AN ALLOWLIST, which this file's own comment calls where a secrets sweep goes to
// die. A scheduled run of `sweep()` would be RED every day: reachable history contains the fake
// `ghp_` token this repo planted in 2026-08 to prove the scanner fires, and AWS's published
// example key inside a test fixture. A permanently red alarm carries exactly as much information
// as a permanently green one — the defect this ledger was founded on — so each known hit is
// DISPOSITIONED IN WRITING and keyed to the sha256 of the exact line it matched.
//
// What that buys, and what an allowlist would not:
//   - a NEW secret in the SAME file still fires, because the key is the line, not the path;
//   - every dispositioned hit is PRINTED on every run with the key of its written reason;
//   - a disposition that stops matching anything FAILS the run, so the list cannot rot quietly;
//   - the file stores only hashes, never the matched text, so it cannot itself become a hit.
//
// THE SHALLOW-CLONE TRAP, which is the one this control most needs to survive: a sweep run in a
// depth-1 checkout scans ONE commit and prints CLEAN. That is worse than no sweep. So the run
// refuses a shallow repository outright, and it requires the number of commits its own scan walked
// to equal the number `git rev-list --all` lists — the positive control the orchestrator named.
const lineKey = (hit) => createHash("sha256").update(`${hit.name}|~|${hit.file}|~|${hit.full}`).digest("hex");
const renderHit = (h) => render(h === DRILL_HIT ? "hitDrill" : h.commit ? "hit" : "hitStaged", { pattern: h.name, commit: h.commit, at: h.at, key: lineKey(h) });

export function partitionHits(hits, dispositions) {
  const byKey = new Map(dispositions.map((d) => [d.sha256, d]));
  const seen = new Set();
  const undispositioned = [];
  const dispositioned = [];
  for (const h of hits) {
    const key = lineKey(h);
    const d = byKey.get(key);
    if (d) { seen.add(key); dispositioned.push({ hit: h, disposition: d }); } else undispositioned.push({ hit: h, key });
  }
  const stale = dispositions.filter((d) => !seen.has(d.sha256));
  return { dispositioned, undispositioned, stale };
}

// Prints one line per hit in reachable history: pattern, commit, line of that commit's diff, and the
// sha256 the disposition file keys on. Its `file` field is read from the diff by hand.
// This is how that file is BUILT — by copying keys a run produced, never by retyping a line that
// contains secret-shaped text. It prints no matched text for the same reason.
function listKeys({ log: out = toConsole } = {}) {
  const history = readHistory(out);
  if (!history) return 2;
  const { hits } = history;
  const seen = new Set();
  for (const h of hits) {
    const key = lineKey(h);
    if (seen.has(key)) continue;
    seen.add(key);
    out(render("keyRow", { pattern: h.name, commit: h.commit, at: h.at, key }));
  }
  out(render("keyTotal", { hits: hits.length, distinct: seen.size }));
  return 0;
}

// THE RUN LOG IS PUBLIC (this repository is), so a scheduled run prints the pattern, the commit,
// the line number and the line's sha256: enough to find the line in a clone, and none of its text.
//
// --drill adds one synthetic, clearly labelled hit so the whole red path can be exercised on
// purpose — the exit code, the workflow's failure step and the issue it files. Without it the
// sweep had never once been seen red, so nothing showed that a red would reach anyone.
const DRILL_HIT = { name: "drill", file: "(synthetic drill hit — not a real finding)", full: "history-sweep drill", commit: null, at: 0 };

function scheduled({ dispositions: given, drill = false, log: out = toConsole } = {}) {
  const shallow = git(["rev-parse", "--is-shallow-repository"]).trim();
  if (shallow !== "false") {
    out(render("shallow"));
    return 2;
  }
  const history = readHistory(out);
  if (!history) return 2;
  const { hits, walked, reachable, chars } = history;
  out(render("scheduledHead", { reachable, walked, patterns: PATTERNS.length, chars }));
  if (reachable < 2) {
    out(render("tooFew", { reachable }));
    return 2;
  }
  const dispositions = given ?? (existsSync(DISPOSITIONS) ? JSON.parse(readFileSync(DISPOSITIONS, "utf8")).dispositions : []);
  // A record whose hash is not a string is a broken file, not a stale record: exit 2, as an unreadable file does.
  if (!dispositions.every((d) => typeof d?.sha256 === "string")) throw new TypeError("a disposition record has no sha256");
  if (drill) hits.push(DRILL_HIT);
  const { dispositioned, undispositioned, stale } = partitionHits(hits, dispositions);

  for (const { hit } of dispositioned) {
    out(render("known", { pattern: hit.name, commit: hit.commit, at: hit.at, key: lineKey(hit) }));
  }
  // BOTH are reported before returning. An earlier draft returned on the stale list first, which
  // would have let a stale record hide a genuinely new secret found in the same run — the more
  // urgent of the two, silenced by the less.
  if (undispositioned.length) {
    out(render("newHits", { hits: undispositioned.length }));
    for (const { hit } of undispositioned) out(renderHit(hit));
    out(render("howToFind"));
    out(render("newHitsRule"));
  }
  if (stale.length) {
    out(render("stale", { count: stale.length }));
    for (const d of stale) out(render("staleRow", { at: dispositions.indexOf(d) + 1 }));
    out(render("staleRule"));
  }
  if (undispositioned.length || stale.length) return 1;
  out(render("scheduledClean", { known: dispositioned.length }));
  return 0;
}

// The same pattern set, pointed at what is about to be committed instead of at what already was.
// A-7's R5. Reuse rather than a second scanner is the whole point: two secret matchers drift
// apart, and the one you are not looking at is the one that goes quiet.
//
// SCOPE, stated because it is narrower than it looks: this sees the STAGED DIFF only. It cannot
// catch a secret already committed (that is `sweep()`), and it is a local hook, so it protects
// this machine and not the repository — core.hooksPath is per-clone config, never a repo-wide
// guarantee. It is the cheap first layer of a three-layer stack, not the stack.
function staged({ log: out = toConsole } = {}) {
  // Before the first commit there is no HEAD; the empty tree then makes every staged line an added one.
  let against = "HEAD";
  try { git(["rev-parse", "--verify", "--quiet", "HEAD"]); } catch { against = git(["hash-object", "-t", "tree", "--stdin"], { input: "" }).trim(); }
  const diff = git(["diff-index", "--cached", ...DIFF_ARGS, against], { maxBuffer: 64 * 1024 * 1024 });
  // Judge only what this commit ADDS. Removed and context lines are content that already exists in
  // history, where the scheduled sweep judges it; judging a REMOVED line refused the very commit
  // that deleted a secret-shaped string (found 2026-10-05, removing this file's literal fixtures).
  // Other lines are blanked, not dropped, so a hit's line number is its line in the staged diff.
  const added = diff.split(/\r?\n/).map((l) => (l.startsWith("diff --") || l.startsWith("+") ? l : "")).join("\n");
  const { hits } = scan(added);
  if (!hits.length) {
    out(render("stagedClean", { patterns: PATTERNS.length }));
    return 0;
  }
  out(render("stagedFound", { hits: hits.length }));
  for (const h of hits) out(renderHit(h));
  out(render("stagedRule", { against }));
  return 1;
}

// W-4/KP-78: a sweep that has never been shown to FIRE is indistinguishable from a sweep that
// cannot. Each pattern gets a positive fixture (must match) and the corpus gets a negative one
// (realistic repo content that must NOT match), so "clean" carries information.
// Fixtures are written with a section sign inside each credential prefix and assembled by J()
// at run time, so this file's SOURCE matches no pattern and needs no exemption (it had one until
// 2026-10-05; review showed a crafted diff could borrow it).
const J = (s) => s.replaceAll("\u00a7", "");
const scanT = (text, ids) => scan(J(text), ids).hits;

function selftest() {
  const FIRE = [
    ["github-pat", "  GITHUB_TOKEN§=gh§p_A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8"],
    ["github-fine-grained-pat", "github§_pat_11ABCDEFG0abcdefghijklmnopqrstuvwxyz012345"],
    ["github-oauth", "token: gh§o_A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8"],
    ["anthropic-key", "key = 'sk§-ant-api03-AAAAAAAAAAAAAAAAAAAAAAAAAAAA'"],
    ["openai-key", "OPENAI: sk§-proj-abcdefghijklmnopqrstuvwxyz0123456789"],
    ["stripe-live-key", "sk§_live_abcdefghijklmnopqrstuvwx"],
    ["aws-access-key", "aws_access_key_id = AK§IAIOSFODNN7EXAMPLE"],
    ["slack-token", "xo§xb-123456789012-abcdefghijklmnop"],
    ["sentry-auth-token", "sn§trys_abcdefghijklmnopqrstuvwxyz0123"],
    ["private-key-block", "-----BEGIN RSA PRIV§ATE KEY-----"],
    ["jwt", "ey§JhbGciOiJIUzI1NiJ9.ey§JzdWIiOiIxMjM0NTY3ODkwIn0.abc"],
    ["db-url-with-password", "DATABASE_URL=postgres§://user:hunter2hunter2@db.host:5432/x"],
    ["secret-assignment", "CC_PROMPTS_PIN§=8f3a2b91c0d4e5f6a7b8c9d0e1f2a3b4"],
    ["doppler-token", "token dp§.st.dev_personal.AbCdEfGhIjKlMnOpQrStUvWxYz0123456789"],
    ["sendgrid-key", "S§G.AbCdEfGhIjKlMnOpQrStUv.WxYz0123456789AbCdEfGhIjKlMnOpQrStUvWxYz012"],
    ["google-api-key", "key=AI§zaSyA1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q"],
    ["render-api-key", "Authorization: Bearer rn§d_AbCdEfGhIjKlMnOpQrStUvWx"],
    ["posthog-personal-key", "ph§x_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789AbCd"],
    ["posthog-project-key", "api_key: 'ph§c_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789AbCdEfG'"],
    ["posthog-project-key", "POSTHOG_ph§c_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789AbCdEfG"],
  ];
  // Every pattern must own a fixture. Without this, adding a pattern with no fixture leaves it
  // untested and the sweep still prints CLEAN — which is how two broken patterns (sentry-auth-token,
  // secret-assignment) shipped in this file's first draft and reported a clean history anyway.
  const covered = new Set(FIRE.map(([name]) => name));
  const uncovered = PATTERNS.map(([name]) => name).filter((n) => !covered.has(n));
  if (uncovered.length) {
    console.error(`history-sweep selftest FAIL: pattern(s) with no fixture — untested, and a clean sweep would not prove they work: ${uncovered.join(", ")}`);
    return 1;
  }

  for (const [want, line] of FIRE) {
    const hits = scanT(`+++ b/fixture.txt\n${line}`);
    if (!hits.some((h) => h.name === want)) {
      console.error(`history-sweep selftest FAIL: pattern "${want}" did not fire on its own fixture`);
      console.error(`  line: ${line}`);
      return 1;
    }
  }

  // Content this repo actually contains, which must stay silent. Commit shas and the mirror's
  // mathematics are the realistic false-positive sources here.
  const SILENT = [
    `"sha": "621429cb2e2599bc4d174673224ac95365ea1a64"`,
    `| $1.19102809^{*}$ | [K2026] | directed-rounding certificate |`,
    `| $0.380868$ | [YLTLYSTYLLGDHZSWZSHMELCZX2026] | SimpleTES |`,
    `- [H2016] Haugland, J. K. arXiv:1609.08000 (2016).`,
    `GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}`,
    `API_KEY=your-key-here`,
    `password: <redacted>`,
    `$$\\sup_{x \\in [-2,2]} \\int_{-1}^1 f(t) g(x+t)\\ dt\\geq C_{1b}$$`,
  ];
  for (const line of SILENT) {
    const hits = scanT(`+++ b/fixture.txt\n${line}`);
    if (hits.length) {
      console.error(`history-sweep selftest FAIL: false positive [${hits[0].name}] on realistic content`);
      console.error(`  line: ${line}`);
      return 1;
    }
  }
  // A-7 R7: the disposition mechanism, both polarities. A dispositioned hit must pass; the SAME
  // file with a DIFFERENT line must still fire (which is what an allowlist by path would not do);
  // and a disposition matching nothing must fail rather than sit there rotting.
  const hitsFor = (line, file = "fixture.txt") => scanT(`+++ b/${file}\n${line}`);
  const planted = hitsFor("  GITHUB_TOKEN§=gh§p_A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8", "docs/findings/known.md");
  // One planted line fires TWO patterns, so a disposition is written per (pattern, file, line):
  // dispositioning one of them must NOT silence the other.
  const keyOf = (h) => createHash("sha256").update(`${h.name}|~|${h.file}|~|${h.full}`).digest("hex");
  const list = planted.map((h) => ({ pattern: h.name, file: h.file, sha256: keyOf(h), reason: "fixture", dispositionedOn: "2026-09-17" }));
  const same = partitionHits(planted, list);
  if (same.dispositioned.length !== planted.length || same.undispositioned.length || same.stale.length) {
    console.error(`history-sweep selftest FAIL: a dispositioned hit was not recognised (${JSON.stringify(same.undispositioned.map((u) => u.hit.name))})`);
    return 1;
  }
  const partial = partitionHits(planted, [list[0]]);
  if (partial.dispositioned.length !== 1 || partial.undispositioned.length !== planted.length - 1) {
    console.error("history-sweep selftest FAIL: dispositioning ONE pattern on a line must leave the line's other pattern firing");
    return 1;
  }
  const other = partitionHits(hitsFor("  GITHUB_TOKEN§=gh§p_Z9y8X7w6V5u4T3s2R1q0P9o8N7m6L5k4J3i2", "docs/findings/known.md"), list);
  if (other.undispositioned.length !== planted.length || other.stale.length !== list.length) {
    console.error("history-sweep selftest FAIL: a DIFFERENT secret in the same file must still fire, and the unmatched dispositions must read as stale");
    return 1;
  }
  // BL-R3 (2026-10-05): the placeholder exclusion judges the ASSIGNED VALUE, not the rest of the
  // line, so a trailing comment saying "your" or "example" cannot hide a real value — and a value
  // that IS a placeholder stays silent with or without a comment.
  const commented = scanT("+++ b/fixture.txt\nCC_PROMPTS_PIN§=8f3a2b91c0d4e5f6a7b8c9d0e1f2a3b4  # your production credential, see example");
  if (!commented.some((h) => h.name === "secret-assignment")) {
    console.error("history-sweep selftest FAIL: a trailing comment containing a placeholder word suppressed a real secret-assignment");
    return 1;
  }
  // Round 2 (Codex r1 on d1f1bd7): a comment glued to the value with ";#" sat inside the value's
  // character class and still reached the lookahead. The rule is now positional, so test both glues.
  for (const glued of [";#example", "#your", ";# placeholder"]) {
    if (!scanT(`+++ b/fixture.txt\nAPI_KEY=8f3a2b91c0d4e5f6a7b8c9d0e1f2a3b4${glued}`).some((h) => h.name === "secret-assignment")) {
      console.error(`history-sweep selftest FAIL: a comment glued to the value ("${glued}") suppressed a real secret-assignment`);
      return 1;
    }
  }
  const placeholderValue = scanT("+++ b/fixture.txt\nAPI_KEY=your-api-key-goes-right-here  # set it locally");
  if (placeholderValue.length) {
    console.error("history-sweep selftest FAIL: a placeholder VALUE fired as a secret-assignment");
    return 1;
  }
  // A secret-shaped line in a COMMIT MESSAGE is reported as one, and never attributed to the file
  // the previous commit ended on.
  const msgHits = scanT([
    "+++ b/scripts/innocent.mjs",
    "+const x = 1;",
    "commit 0123456789abcdef0123456789abcdef01234567",
    "    dismissing an alert for gh§p_A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8",
  ].join("\n"), ["0123456789abcdef0123456789abcdef01234567"]);
  if (msgHits.length !== 1 || msgHits[0].file !== "(commit message)") {
    console.error(`history-sweep selftest FAIL: a secret-shaped line in a commit message was reported as ${JSON.stringify(msgHits.map((h) => h.file))}, expected ["(commit message)"]`);
    return 1;
  }
  // A header counts only for the commit that is due next; any other leaves the count short, and every
  // mode that reads history refuses on a short count.
  const [due, other40] = ["a".repeat(40), "b".repeat(40)];
  if (scan(`commit ${other40}`, [due]).walked !== 0 || scan(`commit ${due}`, [due]).walked !== 1 || scan(`commit ${due}`).walked !== 0) {
    console.error("history-sweep selftest FAIL: a commit header was counted for a commit other than the one due next");
    return 1;
  }
  const rotted = partitionHits([], list);
  if (rotted.stale.length !== list.length) {
    console.error("history-sweep selftest FAIL: a disposition matching nothing must be reported as stale");
    return 1;
  }
  // No file is exempt: a line naming this script, and a line IN this script, both fire.
  const named = scanT("+++ b/docs/notes.md\n+see scripts/history-sweep.mjs; token gh§p_A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8");
  if (!named.some((h) => h.name === "github-pat")) {
    console.error("history-sweep selftest FAIL: a line mentioning the script's own path was skipped although it carries a secret");
    return 1;
  }
  const inSelf = scanT("+++ b/scripts/history-sweep.mjs\n+  token gh§p_A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8");
  if (!inSelf.some((h) => h.name === "github-pat")) {
    console.error("history-sweep selftest FAIL: a secret in this script's own file was skipped — no file may be exempt");
    return 1;
  }
  // A CONTENT line shaped like a diff header is still judged.
  const headerShaped = scanT("+++ b/docs/x.md\n+++ b/gh§p_A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8");
  if (!headerShaped.some((h) => h.name === "github-pat")) {
    console.error("history-sweep selftest FAIL: a line shaped like a '+++ b/' header was taken for a header and never matched");
    return 1;
  }
  // So this file's own source must match nothing, or the scheduled sweep goes red on it.
  const ownSource = readFileSync(fileURLToPath(import.meta.url), "utf8");
  const ownHits = scan(`+++ b/scripts/history-sweep.mjs\n${ownSource}`).hits;
  if (ownHits.length) {
    console.error(`history-sweep selftest FAIL: this file's own source matches ${ownHits.length} pattern(s) (${[...new Set(ownHits.map((h) => h.name))].join(", ")}); write the fixture with a section sign inside its prefix`);
    return 1;
  }
  // The exemption must END at the next file's diff, even when that file's path is one this parser
  // has to decode, or cannot read at all.
  const spill = scanT([
    "diff --git a/scripts/history-sweep.mjs b/scripts/history-sweep.mjs",
    "+++ b/scripts/history-sweep.mjs",
    "+fixture line",
    "diff --git \"a/docs/\\303\\251.txt\" \"b/docs/\\303\\251.txt\"",
    "+++ \"b/docs/\\303\\251.txt\"",
    "+token gh§p_A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8",
    "diff --git a/x b/x",
    "+++ an unparseable header",
    "+token gh§p_Z9y8X7w6V5u4T3s2R1q0P9o8N7m6L5k4J3i2",
  ].join("\n"));
  if (spill.length !== 2 || spill[0].file !== "docs/é.txt" || spill[1].file !== "(unparsed path)") {
    console.error(`history-sweep selftest FAIL: the exempt file's name carried into later files (${JSON.stringify(spill.map((h) => h.file))})`);
    return 1;
  }
  const real = realHistoryLegs();
  if (real) {
    console.error(`history-sweep selftest FAIL: ${real}`);
    return 1;
  }
  const leaks = outputLegs();
  if (leaks.length) {
    for (const l of leaks) console.error(`history-sweep selftest FAIL: ${l}`);
    return 1;
  }
  console.log("history-sweep selftest: output legs PASS (no mode prints a file name, an exception's text, git's own stderr or a disposition record's free text)");
  console.log("history-sweep selftest: real-history legs PASS (a secret introduced ONLY in a merge commit's conflict resolution is found; a clean history reads CLEAN; --drill exits 1; the scheduled output never prints the matched text; the staged scan passes a removal and refuses an addition without printing it; the no-flag sweep finds it without printing it; a shallow clone is refused)");
  console.log(`history-sweep selftest: PASS (${covered.size} patterns covered by ${FIRE.length} positive fixtures, each fired; ${SILENT.length} realistic lines stayed silent; a dispositioned hit passes, a different secret in the same file still fires, and a disposition matching nothing reads as stale)`);
  return 0;
}

// Runs the REAL scheduled mode against scratch repositories built with git, so the legs that
// depend on how git prints history (merge diffs, shallow clones) are exercised on real output,
// never on a retyped imitation of it. Returns null on success or the failure text.
function realHistoryLegs() {
  const root = mkdtempSync(join(tmpdir(), "history-sweep-selftest-"));
  const repo = join(root, "repo");
  const sh = (args, cwd = repo) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const write = (name, text) => writeFileSync(join(repo, name), text);
  const TOKEN = J("gh§p_Z9y8X7w6V5u4T3s2R1q0P9o8N7m6L5k4J3i2");
  const saved = gitCwd;
  try {
    mkdirSync(repo);
    sh(["init", "-q", "-b", "main"]);
    sh(["config", "user.email", "selftest@example.invalid"]);
    sh(["config", "user.name", "selftest"]);
    sh(["config", "commit.gpgsign", "false"]);
    write("x.txt", "a\n"); sh(["add", "x.txt"]); sh(["commit", "-q", "-m", "base"]);
    sh(["commit", "-q", "--allow-empty", "-m", "no diff"]); // must still be walked, or the count refuses
    sh(["checkout", "-q", "-b", "side"]);
    write("x.txt", "b\n"); sh(["commit", "-q", "-am", "side"]);
    sh(["checkout", "-q", "main"]);
    write("x.txt", "c\n"); sh(["commit", "-q", "-am", "main"]);
    gitCwd = repo;
    const lines = [];
    const quiet = { log: (s) => lines.push(s) };
    if (scheduled({ dispositions: [], ...quiet }) !== 0) return `a clean history did not read CLEAN:\n${lines.join("\n")}`;
    if (scheduled({ dispositions: [], drill: true, log: () => {} }) !== 1) return "--drill did not exit 1";
    // A conflict whose RESOLUTION introduces the secret: it exists in no parent, only in the merge.
    try { sh(["merge", "-q", "side"]); } catch { /* conflict expected */ }
    write("x.txt", `${TOKEN}\n`); sh(["add", "x.txt"]); sh(["commit", "-q", "-m", "merge"]);
    lines.length = 0;
    if (scheduled({ dispositions: [], ...quiet }) !== 1) return `a secret introduced only in a merge resolution was not found:\n${lines.join("\n")}`;
    if (lines.some((l) => l.includes(TOKEN))) return "the scheduled output printed the matched secret";
    // BL-R5: a CONTENT line "++ b/<secret>" prints in a diff as "+++ b/<secret>", which the
    // scanner takes as a file label. The public log must not carry the secret through the label.
    write("z.txt", `++ b/${TOKEN}\n`); sh(["add", "z.txt"]); sh(["commit", "-q", "-m", "header-shaped"]);
    lines.length = 0;
    if (scheduled({ dispositions: [], ...quiet }) !== 1) return `a secret on a header-shaped content line was not found:\n${lines.join("\n")}`;
    if (lines.some((l) => l.includes(TOKEN))) return "the scheduled output printed the secret through a header-shaped FILE LABEL";
    // The pre-commit scan judges what a commit ADDS: removing the secret must pass, adding it must not.
    write("x.txt", "clean\n"); sh(["add", "x.txt"]);
    if (staged({ log: () => {} }) !== 0) return "the staged scan refused a commit that only REMOVES a secret-shaped line";
    write("y.txt", `${TOKEN}\n`); sh(["add", "y.txt"]);
    lines.length = 0;
    if (staged(quiet) !== 1) return "the staged scan passed a commit that ADDS a secret-shaped line";
    // A blocked commit's output lands in the committer's terminal, which for an agent IS a
    // transcript (Codex r1 on the phc_ pattern, 2026-12-05, HIGH, reproduced): refusing the secret
    // must not print it. Same for the no-flag sweep, run over the history the merge leg built.
    if (lines.some((l) => l.includes(TOKEN))) return "the staged scan printed the secret it blocked";
    lines.length = 0;
    if (sweep(quiet) !== 1) return "the no-flag sweep did not find the committed secret";
    if (lines.some((l) => l.includes(TOKEN))) return "the no-flag sweep printed the matched secret";
    // A walk that misses one commit: every mode that reads history must refuse, and report nothing as found.
    for (const [name, mode] of [["the no-flag sweep", () => sweep(quiet)], ["--list-keys", () => listKeys(quiet)], ["--scheduled", () => scheduled({ dispositions: [], ...quiet })]]) {
      lines.length = 0;
      feedIds = (ids) => ids.slice(0, -1);
      let code;
      try { code = mode(); } finally { feedIds = (ids) => ids; }
      if (code !== 2 || lines.length !== 1 || !lines[0].startsWith("REFUSED")) return `${name} did not refuse a walk that missed a commit (exit ${code}, ${lines.length} line(s))`;
    }
    sh(["reset", "-q", "--hard"]);
    const clone = join(root, "shallow");
    sh(["clone", "-q", "--depth", "1", `file://${repo.replace(/\\/g, "/")}`, clone], root);
    gitCwd = clone;
    if (scheduled({ dispositions: [], log: () => {} }) !== 2) return "a shallow clone was not refused";
    return null;
  } finally {
    gitCwd = saved;
    rmSync(root, { recursive: true, force: true });
  }
}

// What this script PRINTS. PLAIN matches no pattern on its own, so only a rule about what may be
// printed can keep it out; a rule about what looks secret cannot. The modes run as child processes
// through the real entry point, and both output streams are read. Every failing leg is returned.
function outputLegs() {
  const root = mkdtempSync(join(tmpdir(), "history-sweep-output-"));
  const repo = join(root, "repo");
  const self = fileURLToPath(import.meta.url);
  const PLAIN = "plainvalue8f3a2b91c0d4e5f6a7b8";
  const TOKEN = J("gh§p_Z9y8X7w6V5u4T3s2R1q0P9o8N7m6L5k4J3i2");
  const sh = (args) => execFileSync("git", args, { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const run = (args, env = {}, script = self) => {
    const c = spawnSync(process.execPath, [script, ...args], { cwd: repo, encoding: "utf8", env: { ...process.env, ...env } });
    return { status: c.status, text: `${c.stdout}${c.stderr}` };
  };
  const failures = [];
  const saved = gitCwd;
  try {
    mkdirSync(repo);
    sh(["init", "-q", "-b", "main"]);
    sh(["config", "user.email", "selftest@example.invalid"]);
    sh(["config", "user.name", "selftest"]);
    sh(["config", "commit.gpgsign", "false"]);
    writeFileSync(join(repo, "a.txt"), "a\n"); sh(["add", "a.txt"]); sh(["commit", "-q", "-m", "base"]);
    writeFileSync(join(repo, PLAIN), `${TOKEN}\n`); sh(["add", PLAIN]);
    const judge = (name, c, want) => {
      if (c.status !== want) failures.push(`${name} exited ${c.status}, expected ${want}`);
      if (c.text.includes(PLAIN.slice(0, 8)) || c.text.includes(TOKEN)) failures.push(`${name} printed text taken from what it scanned`);
    };
    judge("file name, --staged", run(["--staged"]), 1);
    // The same scan in a repository with no commit yet.
    sh(["checkout", "-q", "--orphan", "fresh"]);
    const fresh = run(["--staged"]);
    judge("file name, --staged before the first commit", fresh, 1);
    // The command it prints must work there too, and lead to the hit.
    const [, told] = fresh.text.match(/on your own machine: git (.+), then go to that line/) ?? [];
    const [, line] = fresh.text.match(/\] line (\d+) of the staged diff/) ?? [];
    let found;
    try { found = sh(told.split(" ")).split(/\r?\n/)[Number(line) - 1]; } catch { found = undefined; }
    if (found !== `+${TOKEN}`) failures.push("the command --staged prints before the first commit does not lead to the hit");
    sh(["symbolic-ref", "HEAD", "refs/heads/main"]);
    sh(["commit", "-q", "-m", "second"]);
    judge("file name, no flag", run([]), 1);
    judge("file name, --scheduled", run(["--scheduled"]), 1);
    const keys = run(["--list-keys"]);
    judge("file name, --list-keys", keys, 0);
    const [, commit, at, key] = keys.text.split("\n")[0].split("\t");
    const shown = sh(["-c", "core.quotePath=false", ...COMMIT_ARGS, commit]).split(/\r?\n/)[Number(at) - 1];
    if (shown !== `+${TOKEN}`) failures.push("the commit and line number --list-keys prints do not lead to the hit");
    if (/plainvalue/.test(render("hit", { pattern: PLAIN, commit: PLAIN, at: PLAIN, key: PLAIN }) + render(PLAIN) + render("known", { pattern: PLAIN, commit: PLAIN, at: PLAIN, key: PLAIN }) + render("error", { code: PLAIN, status: PLAIN }))) failures.push("render() printed a value that is none of its kinds");
    if (key !== lineKey({ name: "github-pat", file: PLAIN, full: `+${TOKEN}` })) failures.push("--list-keys printed a line hash that is not the hit's own");
    // A person's git settings can change how a commit header prints; the location must survive them.
    const chosen = { "log.abbrevCommit": "true", "log.decorate": "full", "log.showSignature": "true", "format.pretty": "oneline", "diff.noprefix": "true", "diff.mnemonicPrefix": "true", "diff.renames": "false", "diff.context": "0" };
    const settings = { GIT_CONFIG_COUNT: String(Object.keys(chosen).length) };
    Object.entries(chosen).forEach(([k, v], i) => { settings[`GIT_CONFIG_KEY_${i}`] = k; settings[`GIT_CONFIG_VALUE_${i}`] = v; });
    for (const mode of [["--list-keys"], [], ["--scheduled"]]) {
      if (run(mode, settings).text !== run(mode).text) failures.push(`the reader's own git settings changed what ${mode[0] ?? "the no-flag sweep"} prints`);
    }
    // The staged scan too: an external diff program would otherwise replace the text it reads.
    writeFileSync(join(repo, "c.txt"), `one\n${TOKEN}\n`); sh(["add", "c.txt"]);
    const external = { ...settings, GIT_CONFIG_COUNT: String(Object.keys(chosen).length + 1), [`GIT_CONFIG_KEY_${Object.keys(chosen).length}`]: "diff.external", [`GIT_CONFIG_VALUE_${Object.keys(chosen).length}`]: "true" };
    const plainStaged = run(["--staged"]);
    judge("file name, --staged again", plainStaged, 1);
    if (run(["--staged"], external).text !== plainStaged.text) failures.push("the reader's own git settings changed what --staged prints");
    sh(["reset", "-q", "--hard"]);
    // git names the directory it could not open, in its stderr and so in the exception's message.
    judge("exception text", run([], { GIT_DIR: join(root, PLAIN) }), 2);
    // A JSON parse error quotes the file it failed on, so here the exception's own message holds file text.
    // Node shortens that quotation, which is why judge() looks for the start of PLAIN and not all of it.
    for (const d of ["scripts", "continuity"]) mkdirSync(join(root, d));
    const copy = join(root, "scripts", "copy.mjs");
    writeFileSync(copy, readFileSync(self));
    writeFileSync(join(root, "continuity", "history-sweep-dispositions.json"), PLAIN);
    judge("exception message", run(["--scheduled"], {}, copy), 2);
    writeFileSync(join(root, "continuity", "history-sweep-dispositions.json"), JSON.stringify({ dispositions: [{ reason: PLAIN }] }));
    judge("a disposition record with no hash", run(["--scheduled"], {}, copy), 2);
    // Text in a git note is part of what the sweep reads, under the commit it is attached to.
    sh(["notes", "add", "-m", TOKEN, "HEAD~1"]);
    const noted = run(["--list-keys"]);
    judge("a git note", noted, 0);
    if (!noted.text.includes(lineKey({ name: "github-pat", file: "(commit message)", full: `    ${TOKEN}` }))) failures.push("a secret-shaped line in a git note was not found under its commit");
    sh(["update-ref", "-d", "refs/notes/commits"]);
    gitCwd = repo;
    const lines = [];
    const hit = readHistory().hits[0];
    const free = { pattern: PLAIN, file: PLAIN, reason: PLAIN, dispositionedOn: PLAIN };
    scheduled({ dispositions: [{ ...free, sha256: lineKey(hit) }, { ...free, sha256: PLAIN }], log: (l) => lines.push(l) });
    // The same record with values that LOOK right: a real pattern name, a date and a 64-character hash.
    const shaped = { pattern: "aws-access-key", dispositionedOn: "2037-04-19", sha256: "0123456789abcdef".repeat(4) };
    const looksRight = [];
    scheduled({ dispositions: [{ ...shaped, sha256: lineKey(hit) }, shaped], log: (l) => looksRight.push(l) });
    if (Object.values(shaped).some((v) => looksRight.join("\n").includes(v))) failures.push("disposition record: the scheduled run printed a record's own value because it had the right shape");
    const text = looksRight.join("\n");
    if (!text.includes(`commit ${hit.commit}, line ${hit.at} of its diff`) || !text.includes(lineKey(hit))) failures.push("a dispositioned hit is printed without its commit, line and hash");
    if (!text.includes("entry 2 of")) failures.push("a stale disposition is printed without its place in the file");
    if (lines.some((l) => l.includes(PLAIN))) failures.push("disposition record: the scheduled run printed a record's free text");
    return failures;
  } finally {
    gitCwd = saved;
    rmSync(root, { recursive: true, force: true });
  }
}

try {
  const drill = process.argv.includes("--drill");
  const mode = process.argv.includes("--selftest") ? selftest
    : process.argv.includes("--staged") ? staged
    : process.argv.includes("--scheduled") ? () => scheduled({ drill })
    : process.argv.includes("--list-keys") ? listKeys
    : sweep;
  process.exitCode = mode();
} catch (err) {
  console.error(render("error", { code: err?.code, status: err?.status }));
  process.exitCode = 2;
}
