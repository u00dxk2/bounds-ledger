// Part of scripts/reverify.test.mjs, which runs it. Drift detection on a copy of the mirror, the README leg, and one report line per upstream entry. No network.

import { cp, readFile, writeFile, rm, readdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import assert from "node:assert";
import { check, filedReports } from "../reverify.mjs";
import { run as runClaims } from "../check-claims.mjs";
import { captureStdout } from "./shared.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LEDGER = join(ROOT, "ledger", "teorth-optimizationproblems");
const SNAP = join(LEDGER, "constants");
const TMP = join(ROOT, "tmp", "reverify-test-live");
const SCRIPT = join(ROOT, "scripts", "reverify.mjs");

// env is overridable for A-33 leg 2's publication boundary: the annotation is suppressed when CI is
// set, and a test that inherited this process's own CI value would assert the opposite thing on a
// runner from what it asserts on a laptop — passing in both places while checking neither.
function runCheck(env = {}) {
  try {
    return { code: 0, out: execFileSync("node", [SCRIPT, "--check", "--live-dir", TMP], { encoding: "utf8", env: { ...process.env, ...env } }) };
  } catch (err) {
    return { code: err.status, out: (err.stdout ?? "") + (err.stderr ?? "") };
  }
}

// The live side is a mirror-shaped copy: constants/ plus the mirrored root files.
// manifest.json is deliberately NOT copied — it is ours, not upstream's.
const freshLive = async () => {
  await rm(TMP, { recursive: true, force: true });
  await cp(LEDGER, TMP, { recursive: true });
  await rm(join(TMP, "manifest.json"), { force: true });
};

await freshLive();

const clean = runCheck();
assert.equal(clean.code, 0, `pristine copy should be clean, got exit ${clean.code}:\n${clean.out}`);

export const victim = (await readdir(SNAP)).find((n) => n.endsWith(".md"));
const orig = await readFile(join(TMP, "constants", victim), "utf8");
const tampered = orig.replace(/([0-9])([^0-9]*)$/s, (m, d, rest) => `${(Number(d) + 1) % 10}${rest}`);
assert.notEqual(tampered, orig, "tamper produced no change — no digit found?");
await writeFile(join(TMP, "constants", victim), tampered);

const dirty = runCheck();
assert.equal(dirty.code, 1, `tampered copy should exit 1, got ${dirty.code}`);
assert.ok(dirty.out.includes(`CHANGED constants/${victim}`), `report should name constants/${victim}:\n${dirty.out}`);
// SILENT half for W-5: a constants edit must NOT drag the README into the report.
// Without this, a mirror that reported every file on every run would pass the FIRES
// assertion below while carrying no information about which surface actually moved.
// Match VERDICT lines only — the report header names the whole watched surface,
// README included, and asserting on the raw text failed on that header the first
// time it ran. The alarm was right; the assertion was reading the wrong line.
const verdicts = (out) => out.split("\n").filter((l) => /^(CHANGED|ADDED|REMOVED) /.test(l));
assert.deepEqual(verdicts(dirty.out), [`CHANGED constants/${victim}`], `a constants-only edit should name exactly that one file:\n${dirty.out}`);

// ---- A-33 leg 2: a drifted file we have filed a report against is flagged ----
// FIRES on constants/87a.md, the file this row was born from (upstream issue 150), and is SILENT on
// any other file. The real fixture is the 2026-09-05 movement in 87a: leg 1 was correctly silent
// then, because issue 150 reached a terminal state in August and its transition window shut for
// good, so no future change to that file can ever produce a leg-1 signal.
await freshLive();
const REPORTED = "87a.md";
const reportedOrig = await readFile(join(TMP, "constants", REPORTED), "utf8");
await writeFile(join(TMP, "constants", REPORTED), `${reportedOrig}\nA line upstream does not have.\n`);
const flagged = runCheck({ CI: "" });
assert.equal(flagged.code, 1, `a drifted reported-against file should exit 1, got ${flagged.code}`);
assert.ok(flagged.out.includes("CANDIDATE CAUSAL EVENT — we filed https://github.com/teorth/optimizationproblems/issues/150 against this file on 2026-08-20."),
  `the drift report should name the report we filed against this file:\n${flagged.out}`);
// A-95 (2026-11-03): a SECOND report on the same file is named too. filedReports() was a Map of
// path -> one report and kept only the last record, so recording issue 289 silently dropped 150.
assert.ok(flagged.out.includes("CANDIDATE CAUSAL EVENT — we filed https://github.com/teorth/optimizationproblems/issues/289 against this file on 2026-10-29."),
  `the drift report should name EVERY report we filed against this file, not only one:\n${flagged.out}`);
assert.equal((flagged.out.match(/CANDIDATE CAUSAL EVENT/g) || []).length, 2,
  `one annotation per report filed against the drifted file, and none for any other:\n${flagged.out}`);
assert.ok(flagged.out.includes("GO LOOK."), `leg 2 must say go look, never render a verdict:\n${flagged.out}`);
assert.ok(flagged.out.includes(`CHANGED constants/${REPORTED}`),
  `leg 2 must print BESIDE the ordinary classification, never instead of it:\n${flagged.out}`);
// THE PUBLICATION BOUNDARY, proven on the same drift. This stdout is piped into finding.txt by
// .github/workflows/reverify.yml and published verbatim into a PUBLIC issue when the alarm fires,
// so the annotation must not survive a CI run — that would publish the label the 2026-09-02
// decision declined. The ordinary classification must survive it, or the alarm would have been
// broken to hide a note (adversarial review round 5, 2026-09-19).
const inCi = runCheck({ CI: "true" });
assert.equal(inCi.code, 1, `drift must still be RED under CI, got ${inCi.code}`);
assert.ok(inCi.out.includes(`CHANGED constants/${REPORTED}`),
  `the public alarm must still name the drifted file:\n${inCi.out}`);
assert.doesNotMatch(inCi.out, /CANDIDATE CAUSAL EVENT|GO LOOK/,
  `the causal annotation must never reach the output CI publishes into a public issue:\n${inCi.out}`);
// The SILENT half. Without it, a leg that flagged every drifted file would pass the assertions
// above while carrying no information at all about which files we have actually reported against.
await freshLive();
const unreported = (await readdir(SNAP)).find((n) => n.endsWith(".md") && n !== REPORTED);
const unreportedOrig = await readFile(join(TMP, "constants", unreported), "utf8");
await writeFile(join(TMP, "constants", unreported), `${unreportedOrig}\nA line upstream does not have.\n`);
const quiet = runCheck({ CI: "" });
assert.equal(quiet.code, 1, `a drifted unreported file should still exit 1, got ${quiet.code}`);
assert.ok(quiet.out.includes(`CHANGED constants/${unreported}`), `the report should name constants/${unreported}:\n${quiet.out}`);
assert.doesNotMatch(quiet.out, /CANDIDATE CAUSAL EVENT/,
  `a file we have filed nothing against must not be flagged as a candidate causal event:\n${quiet.out}`);
// UNREADABLE is not "we have filed nothing". The map's own absence has to announce itself in the
// report, or every drifted file would silently read as unreported.
await freshLive();
await writeFile(join(TMP, "constants", REPORTED), `${reportedOrig}\nA line upstream does not have.\n`);
const { lines: blindLines } = await captureStdout(() => check(TMP, join(TMP, "no-such-report-map.json"), true));
const blindOut = blindLines.join("\n");
assert.match(blindOut, /A-33 leg 2 DID NOT RUN/, `an unreadable report map must announce itself:\n${blindOut}`);
assert.doesNotMatch(blindOut, /CANDIDATE CAUSAL EVENT/, `an unreadable map must not flag anything:\n${blindOut}`);
assert.ok(blindOut.includes(`CHANGED constants/${REPORTED}`), `drift detection must survive an unreadable map:\n${blindOut}`);
const readable = await filedReports();
assert.ok(!readable.error && readable.map.has("constants/87a.md"),
  "positive control: the committed report map must be readable and name constants/87a.md");
assert.deepEqual(readable.map.get("constants/87a.md").map((r) => r.issue), [150, 289],
  "the committed map must hold BOTH 87a reports, oldest filing first (A-95)");
// A record with no filing time is REFUSED (the leg reports it did not run), never sorted first and
// never printed as "on ." in a go-look line (Codex r2 on fce4ba7).
const noFiledPath = join(TMP, "no-filed-report-map.json");
await writeFile(noFiledPath, JSON.stringify({ reports: [{ path: "constants/87a.md", issue: 9, url: "https://example.invalid/9" }] }));
const noFiled = await filedReports(noFiledPath);
assert.match(noFiled.error ?? "", /no ISO UTC filed time/, "a report with no filing time must make leg 2 refuse, not guess its order");
assert.equal(noFiled.map.size, 0, "a refused map flags nothing");
// A time of the right SHAPE that is not a real time is refused too (Codex r3).
await writeFile(noFiledPath, JSON.stringify({ reports: [{ path: "constants/87a.md", issue: 9, url: "https://example.invalid/9", filed: "2026-99-99T99:99:99Z" }] }));
assert.match((await filedReports(noFiledPath)).error ?? "", /no ISO UTC filed time/, "a shape-valid but impossible filing time must make leg 2 refuse");
await freshLive();
console.log("A-33 leg 2 assertion: PASS (fires on the reported-against file beside its CHANGED line, silent on a file we filed nothing against, suppressed under CI so the annotation never reaches the public issue while the CHANGED line still does, and an unreadable map says so instead of reading as nothing-filed)");

// ---- W-5: the README leg, proven BOTH ways ----------------------------------
// Upstream's README is where it declares which rows it will STAND BEHIND. On
// 2026-08-02 a demotion to asterisked-unverified left every bounds table
// byte-identical and our alarm said nothing. FIRES: reproduce that edit shape.
await freshLive();
const readmePath = join(TMP, "README.md");
const readme = await readFile(readmePath, "utf8");
// Upstream's asterisk convention is a bare `*` appended to the bound value inside
// the row (e.g. `1.2802 (1.292*)`), so the fixture appends one to the last cell of
// a real table row — the same shape as marking a record unverified.
const anchor = readme.split("\n").find((l) => /^\| \[\w+\]\(http/.test(l));
assert.ok(anchor, "no constants-table row found in upstream README — the asterisk fixture needs rewriting");
const asterisked = anchor.replace(/\s*\|\s*$/, "* |");
assert.notEqual(asterisked, anchor, "asterisk fixture produced no change");
await writeFile(readmePath, readme.replace(anchor, asterisked));

const readmeDirty = runCheck();
assert.equal(readmeDirty.code, 1, `an asterisked README row should exit 1, got ${readmeDirty.code}`);
assert.deepEqual(verdicts(readmeDirty.out), ["CHANGED README.md"], `a README-only edit should name exactly README.md:\n${readmeDirty.out}`);
assert.ok(readmeDirty.out.includes(`+ ${asterisked}`), `report should show the asterisked row verbatim:\n${readmeDirty.out}`);

// SILENT: restore it and the same run goes quiet. A detector that cannot go quiet
// is indistinguishable from one that is stuck on.
await writeFile(readmePath, readme);
const readmeClean = runCheck();
assert.equal(readmeClean.code, 0, `restored README should be clean, got exit ${readmeClean.code}:\n${readmeClean.out}`);

// REMOVED: a mirrored root file that vanishes is drift, not a silent pass.
await rm(readmePath, { force: true });
const readmeGone = runCheck();
assert.equal(readmeGone.code, 1, `a missing README should exit 1, got ${readmeGone.code}`);
assert.ok(readmeGone.out.includes("REMOVED README.md"), `report should name the removal:\n${readmeGone.out}`);

// ---- Each report line prints as exactly one line, whatever upstream's text holds ----
// The report is published in an issue, so its line structure has to be ours. Upstream text reaches it as a
// table line, a file name, a failed request and a retry line; each is run through the real script here
// with a stubbed fetch, and through the claim check's own printing.
{
  const BREAKS = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/;
  const MARK = "ZZMARK";
  const oneLine = (label, out) => {
    assert.ok(out.includes(MARK), `${label}: positive control, the planted text must be in the output:\n${out}`);
    assert.doesNotMatch(out, BREAKS, `${label}: a control character reached the output`);
    assert.deepEqual(out.split("\n").filter((l) => l.startsWith(MARK)), [], `${label}: planted text must never start a line of its own`);
  };
  await freshLive();
  const planted = join(TMP, "constants", victim);
  await writeFile(planted, `${await readFile(planted, "utf8")}\n- note\r${MARK} \u2028${MARK} \u202e${MARK}\tend\n`);
  const textRun = runCheck({ CI: "true" });
  assert.equal(textRun.code, 1, "a planted line is still drift");
  oneLine("a table line", textRun.out);
  assert.ok(textRun.out.includes(`  + - note\\u{d}${MARK} \\u{2028}${MARK} \\u{202e}${MARK}\tend`), `the character must be shown, not dropped, and a tab kept:\n${textRun.out}`);

  const preload = join(TMP, "stub-fetch.mjs");
  await writeFile(preload, `
    const name = "constants/x\\n${MARK}\\r${MARK}.md";
    globalThis.fetch = async (url) => {
      const json = (v) => ({ ok: true, status: 200, json: async () => v });
      if (String(url).includes("/commits/HEAD")) return json({ sha: "f".repeat(40) });
      if (String(url).includes("/git/trees/")) return json({ tree: [{ type: "blob", path: name }] });
      const status = Number(process.env.STUB_STATUS);
      return { ok: status === 200, status, text: async () => "text" };
    };`);
  const stubbed = (status) => {
    const r = spawnSync(process.execPath, ["--import", pathToFileURL(preload).href, SCRIPT, "--check"], { encoding: "utf8", env: { ...process.env, CI: "true", STUB_STATUS: String(status) } });
    return { code: r.status, out: r.stdout + r.stderr };
  };
  const [named, failed, retried] = [stubbed(200), stubbed(404), stubbed(503)];
  assert.equal(named.code, 1, `a new file is drift:\n${named.out}`);
  oneLine("a file name", named.out);
  assert.equal(failed.code, 2, `a failed request is an error:\n${failed.out}`);
  assert.match(failed.out, /^error: fetch constants/m);
  oneLine("a failed request", failed.out);
  assert.match(retried.out, /^Retrying /m);
  oneLine("a retry line", retried.out);

  const { lines: claimLines } = await captureStdout(() => runClaims({
    claims: [{ id: "T-1", statement: "planted", url: "https://example.invalid/t", expect: `a\r${MARK}` }],
    fetchImpl: async () => ({ ok: true, status: 200, text: async () => "nothing here" }),
  }));
  oneLine("a claim row", claimLines.join("\n"));
  // A line feed in any value of a claim is shown too, in each of the four kinds of row.
  const planted4 = { id: "T-2", statement: `s\n${MARK}`, url: `https://example.invalid/t\n${MARK}`, expect: "pinned", nothingAfter: `\n${MARK}`, note: `n\n${MARK}` };
  for (const [kind, claim, body, status] of [
    ["added", planted4, "pinned then something new", 200],
    ["gone", { ...planted4, expect: `x\n${MARK}` }, "nothing here", 200],
    ["unreachable", planted4, "", 404],
    ["manual", { ...planted4, manual: true }, "pinned then something new", 200],
  ]) {
    const { lines } = await captureStdout(() => runClaims({ claims: [claim], fetchImpl: async () => ({ ok: status === 200, status, text: async () => body }), wait: async () => {} }));
    oneLine(`a claim row (${kind})`, lines.join("\n"));
  }
  console.log("report line assertion: PASS (planted line breaks in a table line, a file name, a failed request, a retry line and a claim row each stay on one line and are shown; a tab is kept)");
}

await rm(TMP, { recursive: true, force: true });
