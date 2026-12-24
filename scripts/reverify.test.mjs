#!/usr/bin/env node
// Self-check for reverify.mjs drift detection — no network. Copies the ledger snapshot,
// verifies a pristine copy reads clean (exit 0) and a tampered digit is flagged (exit 1).

import { cp, readFile, writeFile, rm, readdir, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { symlinkSync } from "node:fs";
import assert from "node:assert";
import { fetchWithRetry, check, filedReports } from "./reverify.mjs";
import { run as runClaims } from "./check-claims.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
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

// FACTS THE LOADED DOCS STATE (2026-11-04). AGENTS.md and CLAUDE.md are what an agent acts on, and each
// fact below would mislead it silently if it went stale. Read from the file that defines the value, never
// retyped from the doc. Near the top so a stale fact names itself before the slower drift legs run.
// CEILING: eight named facts, not a parser of the docs or of YAML. These catch a step dropped or mistyped,
// not a deliberate rewrite (a comment or a block scalar can imitate a line), and a sentence not listed is unguarded.
{
  const docFile = async (p) => (await readFile(join(ROOT, p), "utf8")).replace(/\r\n/g, "\n");
  const noComments = (t) => t.replace(/^[ \t]*#.*$/gm, "");
  const scripts = JSON.parse(await docFile("package.json")).scripts;
  const agents = await docFile("AGENTS.md");
  const claude = await docFile("CLAUDE.md");
  const hook = await docFile(".githooks/pre-commit");
  const reverifyWf = noComments(await docFile(".github/workflows/reverify.yml"));
  const pageWf = noComments(await docFile(".github/workflows/page-check.yml"));
  const npmLegs = (s) => s.split("&&").map((c) => c.trim()).filter((c) => c.startsWith("npm run ")).map((c) => c.slice("npm run ".length));

  // 1. AGENTS.md § Commands: a green verify receipt covers npm test plus every check leg except these two.
  assert.equal(scripts["verify:steps"].split("&&")[0].trim(), "npm test", "doc fact 1: verify:steps must start with npm test (AGENTS.md § Commands)");
  assert.deepEqual(npmLegs(scripts["verify:steps"]), npmLegs(scripts.check).filter((l) => l !== "check:entry-guard" && l !== "check:notation"), "doc fact 1: verify:steps must be every check leg except check:entry-guard and check:notation (AGENTS.md § Commands)");

  // 2. AGENTS.md § Hard invariants: exactly these three outputs reach the public drift issue.
  const findingWriters = reverifyWf.split("\n").filter((l) => /(?:\btee\b[^|]*|>>?\s*)finding\.txt/.test(l)).map((l) => l.trim());
  assert.deepEqual(findingWriters, ["run: node scripts/reverify.mjs --check 2>&1 | tee -a finding.txt", "run: node scripts/check-claims.mjs 2>&1 | tee -a finding.txt", "run: node scripts/extract-ds1.mjs --check 2>&1 | tee -a finding.txt"], "doc fact 2: the steps writing finding.txt changed; that file is published verbatim (AGENTS.md § Hard invariants)");

  // 3. AGENTS.md § Commands: the seven resnap steps, in order.
  assert.deepEqual(scripts.resnap.split("&&").map((c) => c.trim()), ["node scripts/reverify.mjs --snapshot", "node scripts/extract-pins.mjs", "node scripts/render-state-block.mjs", "node scripts/render-site.mjs", "node scripts/open-pulls.mjs --fetch", "node scripts/render-constant-pages.mjs", "node scripts/render-agent-index.mjs"],"doc fact 3: the resnap steps differ from AGENTS.md § Commands");

  // 4. AGENTS.md and CLAUDE.md: which claims are hand-edited.
  const claimsDoc = JSON.parse(await docFile("ledger/claims.json"));
  const handNumbers = (Array.isArray(claimsDoc) ? claimsDoc : claimsDoc.claims).filter((c) => !c.generated).map((c) => Number(c.id.match(/^C-(\d+)$/)?.[1]));
  assert.ok(handNumbers.length > 0 && handNumbers.every(Number.isInteger), "doc fact 4: every hand claim must be numbered C-n");
  assert.deepEqual([...handNumbers].sort((x, y) => x - y), handNumbers.map((_, i) => i + 1), "doc fact 4: hand claims must run C-1 to C-n with no gap");
  for (const [name, text] of [["AGENTS.md", agents], ["CLAUDE.md", claude]]) {
    assert.equal(Number(text.match(/C-1…C-(\d+)/)?.[1]), Math.max(...handNumbers), `doc fact 4: ${name}'s hand-claim range disagrees with ledger/claims.json`);
  }

  // 5. AGENTS.md § Hard invariants: npm install arms the committed hook, which runs the secret scan on staged content.
  assert.ok(agents.includes("git config core.hooksPath .githooks") && scripts.prepare.includes("git config core.hooksPath .githooks") && /^node scripts\/history-sweep\.mjs --staged/m.test(hook), "doc fact 5: the hook path or the hook's secret scan differs from AGENTS.md § Hard invariants");

  // 6. AGENTS.md § Commands: the public-tree checks run in the pre-commit hook.
  for (const c of ["check-orphan-shas.mjs", "check-quoted-replies.mjs --staged", "check-render-ids.mjs"]) {
    assert.ok(hook.includes(`node scripts/${c}`), `doc fact 6: the pre-commit hook no longer runs ${c} (AGENTS.md § Commands)`);
  }

  // 7. AGENTS.md § What this is: what CI does and does not compare against the committed pages.
  assert.ok(/^\s*run: node scripts\/render-site\.mjs --check\s*$/m.test(pageWf) && /fetch-depth: 0\b/.test(pageWf), "doc fact 7: page-check.yml must run render-site --check at fetch-depth 0 (AGENTS.md § What this is)");
  assert.ok(/^\s*run: node scripts\/render-ramsey\.mjs --check\s*$/m.test(reverifyWf), "doc fact 7: reverify.yml must run render-ramsey --check (AGENTS.md § What this is)");
  // Since 2026-11-28 page-check.yml runs render-constant-pages --check too, on push and dispatch only;
  // AGENTS.md says so in two places, both checked here.
  // The step's three lines are pinned as ONE block (Codex r4: separate matches let a guarded setup step
  // sit beside an unguarded comparison). Still a dropped-or-mistyped check, inside the ceiling above.
  assert.ok(pageWf.includes([
    "      - name: Check committed constant pages and feeds match render-constant-pages.mjs (full history, no network)",
    "        if: github.event_name != 'pull_request'",
    "        run: node scripts/render-constant-pages.mjs --check",
    "",
  ].join("\n")), "doc fact 7: page-check.yml must carry the constant-page step, skipping pull requests, exactly as AGENTS.md describes it");
  assert.ok(/^on:\n(?:[ \t].*\n)*?[ \t]+workflow_dispatch:\s*$/m.test(pageWf), "doc fact 7: page-check.yml must keep its dispatch trigger, which AGENTS.md names");
  assert.ok(agents.includes("also runs `render-constant-pages --check`") && agents.includes("never on a pull request"), "doc fact 7: AGENTS.md § What this is must say CI runs render-constant-pages --check, never on a pull request");
  for (const stale of ["never runs `render-constant-pages --check`", "`npm run check` is the only place", "is still the only place"]) {
    assert.ok(!agents.includes(stale), `doc fact 7: AGENTS.md still says ${JSON.stringify(stale)}, which page-check.yml contradicts`);
  }
  assert.ok(!/^\s*run: .*npm run check(?::pages)?(?![\w:-])/m.test(`${pageWf}\n${reverifyWf}`), "doc fact 7: CI now runs npm run check, so AGENTS.md § What this is is stale");

  // 8. AGENTS.md § Hard invariants: a feature-branch push gets no run; a pull request into main does.
  for (const [name, text] of [["reverify.yml", reverifyWf], ["page-check.yml", pageWf]]) {
    assert.ok(/^\s*push:\s*\n(?:\s*\n)*\s*branches: \[main\]/m.test(text) && /^\s*pull_request:\s*\n(?:\s*\n)*\s*branches: \[main\]/m.test(text), `doc fact 8: ${name}'s push or pull_request trigger differs from AGENTS.md § Hard invariants`);
  }
}

// The live side is a mirror-shaped copy: constants/ plus the mirrored root files.
// manifest.json is deliberately NOT copied — it is ours, not upstream's.
const freshLive = async () => {
  await rm(TMP, { recursive: true, force: true });
  await cp(LEDGER, TMP, { recursive: true });
  await rm(join(TMP, "manifest.json"), { force: true });
};

const captureStdout = async (action) => {
  const lines = [];
  const originalLog = console.log;
  console.log = (...values) => {
    lines.push(values.join(" "));
    originalLog(...values);
  };
  try {
    return { result: await action(), lines };
  } finally {
    console.log = originalLog;
  }
};

// ---- A-20: bounded retry extends reach without softening the verdict --------
// Both cases inject fetch and a zero-time wait, so this exercises the production
// helper and claim run without making a network request or waiting two seconds.
const transientUrl = "https://example.invalid/a20-transient";
let transientAttempts = 0;
const transientWaits = [];
const { result: transientResponse, lines: transientLogs } = await captureStdout(() =>
  fetchWithRetry(transientUrl, {}, {
    fetchImpl: async () => {
      transientAttempts++;
      if (transientAttempts === 1) return { ok: false, status: 502 };
      return { ok: true, status: 200, text: async () => "read completed after retry" };
    },
    wait: async (ms) => { transientWaits.push(ms); },
  }));
assert.equal(transientAttempts, 2, "one HTTP 502 should cause exactly one retry");
assert.equal(await transientResponse.text(), "read completed after retry",
  "a transient HTTP 502 should complete the read on retry");
assert.deepEqual(transientWaits, [500], "the first retry should wait roughly 500ms");
assert.deepEqual(transientLogs, [
  `Retrying ${transientUrl}: attempt 2/3 after HTTP 502`,
], "the retry must be visible on stdout with URL, attempt, and status");
console.log("A-20 transient recovery assertion: PASS (injected HTTP 502, read completed on attempt 2, retry logged)");

const persistentUrl = "https://example.invalid/a20-persistent";
let persistentAttempts = 0;
const persistentWaits = [];
const { result: persistentExit, lines: persistentOutput } = await captureStdout(() =>
  runClaims({
    claims: [{ id: "A-20-test", statement: "persistent transport failure", url: persistentUrl, expect: "never read" }],
    fetchImpl: async () => {
      persistentAttempts++;
      return { ok: false, status: 503 };
    },
    wait: async (ms) => { persistentWaits.push(ms); },
  }));
assert.equal(persistentAttempts, 3, "persistent HTTP 503 should stop after three total attempts");
assert.deepEqual(persistentWaits, [500, 1500], "the two retries should use the bounded 500ms/1500ms backoff");
assert.equal(persistentExit, 1, "an exhausted transient failure must keep the claim run RED");
assert.match(persistentOutput.join("\n"), /^UNREACHABLE A-20-test/m,
  "an exhausted source was never read and must be UNREACHABLE");
assert.doesNotMatch(persistentOutput.join("\n"), /^BROKEN\s+A-20-test/m,
  "an exhausted source must never be mislabeled BROKEN");
console.log("A-20 persistent failure assertion: PASS (injected HTTP 503 three times, UNREACHABLE, exit 1)");

// F2 from the 2026-09-01 review: the retry's SILENT half was unguarded. Widening
// RETRYABLE_STATUSES to include 403 and 404 — with the mutation proven landed — left the whole
// suite green, because every assertion above only checks that retryable statuses DO retry. Nothing
// said which statuses must NOT. A retry layer that quietly re-requests a 404 multiplies load on a
// dead URL and hides a permanent failure behind three attempts.
for (const status of [403, 404]) {
  const url = `https://example.invalid/a20-not-retryable-${status}`;
  let attempts = 0;
  const waits = [];
  const { result, lines } = await captureStdout(() =>
    fetchWithRetry(url, {}, {
      fetchImpl: async () => { attempts++; return { ok: false, status }; },
      wait: async (ms) => { waits.push(ms); },
    }));
  assert.equal(attempts, 1, `HTTP ${status} must be returned on the first attempt, never retried`);
  assert.equal(result.status, status, `HTTP ${status} must be handed back unchanged`);
  assert.deepEqual(waits, [], `HTTP ${status} must not sleep between attempts`);
  assert.deepEqual(lines, [], `HTTP ${status} must not log a retry`);
}
console.log("A-20 non-retryable assertion: PASS (403 and 404 each returned on attempt 1, no sleep, no retry line)");

// ---- A-39: a mid-run 429 must not become a synchronized burst ----------------
// The row's measurement: this alarm fetches ~450 URLs at CHUNK = 10 concurrency, so a 429 retried
// on the fixed 500ms ladder aims up to 339 requests inside about two seconds at the limiter that
// just refused us. A 429 is not a server hiccup and no longer shares the 502 ladder.
{
  const res429 = (retryAfter) => ({
    ok: false,
    status: 429,
    headers: { get: (name) => (String(name).toLowerCase() === "retry-after" ? retryAfter : null) },
  });
  const waitsFor = async (retryAfter, rng) => {
    const waits = [];
    await captureStdout(() =>
      fetchWithRetry("https://example.invalid/a39", {}, {
        fetchImpl: async () => res429(retryAfter),
        wait: async (ms) => { waits.push(ms); },
        rng,
      }));
    return waits;
  };

  assert.deepEqual(await waitsFor(null, () => 0), [2000, 8000],
    "a 429 must use the rate-limit ladder, never the 500ms/1500ms server-error ladder");
  assert.deepEqual(await waitsFor("5", () => 0), [5000, 8000],
    "a Retry-After asking for longer than our ladder step must be honoured");
  assert.deepEqual(await waitsFor("600", () => 0), [30000, 30000],
    "a Retry-After beyond the ceiling must be capped rather than parking the run for ten minutes");
  assert.deepEqual(await waitsFor("not-a-date", () => 0), [2000, 8000],
    "an unparseable Retry-After falls back to the ladder rather than retrying immediately");

  // note4 and AGENTS.md: the fix is about REQUEST VOLUME AND TIMING, never about the verdict.
  let exhaustedAttempts = 0;
  const { result: exhausted } = await captureStdout(() =>
    fetchWithRetry("https://example.invalid/a39-exhausted", {}, {
      fetchImpl: async () => { exhaustedAttempts++; return res429(null); },
      wait: async () => {},
      rng: () => 0,
    }));
  assert.equal(exhaustedAttempts, 3, "a 429 must still stop after three total attempts");
  assert.equal(exhausted.status, 429,
    "an exhausted 429 must be handed back unchanged so the run stays RED — never softened into a pass");

  // LOCKSTEP, and its red arm. Ten separate draws must not all land on the identical delay.
  const firstDelays = async (rng) => {
    const out = [];
    for (let i = 0; i < 10; i++) out.push((await waitsFor(null, rng))[0]);
    return out;
  };
  const jittered = new Set(await firstDelays(Math.random));
  assert.ok(jittered.size > 1,
    `ten 429 retries must not all wait the identical delay (got ${jittered.size} distinct value(s))`);
  // THE RED ARM, in the suite rather than in a comment: the SAME check over a constant rng — the
  // un-jittered version this row exists to prevent — produces ONE value, so the assertion above
  // rejects a real condition rather than passing on any implementation at all.
  const lockstep = new Set(await firstDelays(() => 0.5));
  assert.equal(lockstep.size, 1,
    "control: a constant rng DOES produce identical delays, which is exactly what the jitter assertion rejects");
  console.log("A-39 rate-limit assertion: PASS (429 on its own ladder; Retry-After honoured at 5s and capped at 30s; unparseable header falls back; exhausted 429 still returned RED; ten jittered delays spread, and the constant-rng control lands on one value)");
}

// F1 from the same review, exercised rather than described: reach this checkout through a JUNCTION
// and invoke the checker as main. Before the realpathSync fix this printed nothing and exited 0 —
// a silent green. The usage text and exit 2 are the proof that main actually ran.
{
  // Under tmp/ rather than TMP: TMP is created later by freshLive(), and a junction into a parent
  // that does not exist yet fails ENOENT — which this block would have reported as "this machine
  // cannot create junctions", turning a broken test into a skipped one. It did, on the first run.
  const linkRoot = join(ROOT, "tmp", "f1-junction");
  await rm(linkRoot, { recursive: true, force: true });
  let junctionMade = true;
  try {
    symlinkSync(ROOT, linkRoot, "junction");
  } catch {
    junctionMade = false; // a machine that cannot create junctions cannot answer this question
  }
  if (junctionMade) {
    // execFileSync THROWS on a non-zero exit, so the pass case is the throw: status 2 with the
    // usage text. Exit 0 is the defect, and it arrives here as no throw at all.
    let status = 0, stderr = "", threw = false;
    try {
      execFileSync(process.execPath, [join(linkRoot, "scripts", "reverify.mjs")], {
        encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], cwd: ROOT,
      });
    } catch (err) {
      threw = true;
      status = err.status;
      stderr = String(err.stderr ?? "");
    }
    assert.ok(threw, "through a junction the checker must NOT exit 0 — that is the silent green F1 names");
    assert.equal(status, 2, "through a junction the checker must reach main and exit 2 on no arguments");
    assert.match(stderr, /usage: reverify\.mjs/, "the usage text is the proof that main actually ran");
    // The same guard in check-claims.mjs, and the review's own example: through a junction its
    // --selftest exited 0 having printed nothing, so `npm test` reported PASS over a self-test that
    // never ran. Asserting the PASS LINE rather than the exit code is what tells those apart.
    const claimsOut = execFileSync(process.execPath, [join(linkRoot, "scripts", "check-claims.mjs"), "--selftest"], {
      encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], cwd: ROOT,
    });
    assert.match(claimsOut, /check-claims selftest: PASS/,
      "through a junction the claims self-test must actually RUN and say so — exit 0 with no output is the defect");
    await rm(linkRoot, { recursive: true, force: true });
    console.log("A-20 F1 junction assertion: PASS (through a junction reverify reaches main and exits 2 with usage; check-claims --selftest runs and prints its PASS line)");
  } else {
    console.log("A-20 F1 junction assertion: SKIPPED — this machine could not create a junction, so the question was not answered");
  }
}

await freshLive();

const clean = runCheck();
assert.equal(clean.code, 0, `pristine copy should be clean, got exit ${clean.code}:\n${clean.out}`);

const victim = (await readdir(SNAP)).find((n) => n.endsWith(".md"));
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

// The script exiting 1 is worthless if the WORKFLOW swallows it. Default runner shell is
// `bash -e {0}` (no pipefail), so a piped step reports the pipe's last command — a drift
// exits green. Every piped `run:` must name `shell: bash` (which adds -o pipefail).
const wfText = await readFile(join(ROOT, ".github", "workflows", "reverify.yml"), "utf8");
// Comment-stripped, for the pipefail/CI-coverage scans below. The alarm-title guard further down
// needs the ORIGINAL lines instead: it extracts a step body by indentation, and blanking comment
// lines in place would hand it a body full of holes.
const wfRaw = wfText.replace(/\r\n/g, "\n").split("\n");
const wf = wfText.replace(/^[ \t]*#.*$/gm, "");
const steps = wf.split(/^      - name:/m).slice(1);
// strip the YAML block-scalar indicator (`run: |`) first — it is not a shell pipe
const runBody = (s) => (s.match(/^\s*run:[\s\S]*/m)?.[0] ?? "").replace(/^\s*run:[ \t]*\|-?[ \t]*$/m, "");
const unguarded = steps.filter((s) => runBody(s).includes("|") && !/^\s*shell:[ \t]*bash[ \t]*$/m.test(s));
assert.equal(unguarded.length, 0, `piped workflow step(s) missing \`shell: bash\` — exit codes will be masked:\n${unguarded.join("\n---\n")}`);

// A self-test that `npm test` runs but the WORKFLOW never executes is the lane's founding
// defect turned on itself (an alarm that isn't armed carries no information) — it left the
// pin extractor unguarded in CI for six days (A-8). The A-8 fix was a hand-added step with
// nothing asserting it stays, so deleting it would be silent. Derived from package.json so
// a newly-added self-test cannot be CI-less either. KP-78: prove the instrument can fail.
const pkg = JSON.parse(await readFile(join(ROOT, "package.json"), "utf8"));
const testCmds = pkg.scripts.test.split("&&").map((c) => c.trim()).filter(Boolean);
// EXACT command match against ONE-LINE `run:` values only. `wf.includes(c)` let `node x.mjs` pass
// because the workflow ran `node x.mjs --selftest` (review, 2026-10-05), and a second review showed
// that reading lines out of a block scalar accepts a command YAML folds into an `echo`. So the
// rule is stated, not parsed: every `npm test` command must be the whole value of a one-line
// `run:` at STEP indentation (eight spaces in this workflow). A step written as a block fails.
// CEILING, stated: this guards against a step being dropped or mistyped, not against a deliberate
// rewrite of the workflow (text inside a heredoc can imitate a step line), which could just as
// well delete this assertion.
const runCmds = new Set();
for (const line of wf.split(/\r?\n/)) {
  const m = line.match(/^ {8}run: (.*?)\s*$/);
  if (m && m[1] && !/^[|>]/.test(m[1])) runCmds.add(m[1]);
}
const uncied = testCmds.filter((c) => !runCmds.has(c));
assert.equal(uncied.length, 0, `self-test(s) run by \`npm test\` but absent from the workflow — unguarded in CI:\n${uncied.join("\n")}`);

// repo-health.json is a PUBLIC statement of this repo's controls, so it must not go stale against
// the controls themselves. It read "10 network-free self-tests" while npm test ran 33, and called
// the history sweep "not yet scheduled" three weeks after history-sweep.yml began running daily.
// A count it states must equal the live one; the sweep's status must agree with the workflow.
const health = JSON.parse(await readFile(join(ROOT, "repo-health.json"), "utf8"));
const statedTests = health.requiredChecks.ci.match(/(\d+)\s+network-free self-tests/);
if (statedTests) assert.equal(Number(statedTests[1]), testCmds.length, `repo-health.json says ${statedTests[1]} network-free self-tests; npm test runs ${testCmds.length}`);
const sweepWf = await readFile(join(ROOT, ".github", "workflows", "history-sweep.yml"), "utf8");
// BOTH directions: a scheduled workflow must not be called unscheduled, and the manifest must not
// claim a daily sweep the workflow no longer schedules.
if (/^\s*schedule:\s*$/m.test(sweepWf.replace(/^[ \t]*#.*$/gm, ""))) {
  assert.doesNotMatch(health.secretScanning.verifiedHistorySweep, /not yet scheduled|on-demand/i, "repo-health.json calls the history sweep unscheduled, but history-sweep.yml runs on a schedule");
} else {
  assert.doesNotMatch(health.secretScanning.verifiedHistorySweep, /scheduled daily|daily/i, "repo-health.json claims a daily history sweep, but history-sweep.yml has no schedule");
}

// b1 must STAY. A branch with no path to a runner is how `guard-catch-count` sat unvalidated for a
// day, and A-8's lesson is that a hand-added workflow line with nothing asserting it stays can be
// deleted silently. Asserted on the comment-stripped text so a commented-out trigger cannot pass.
assert.match(wf, /^\s*pull_request:\s*$/m, "reverify.yml no longer triggers on `pull_request` — a feature branch gets NO runner verdict, which is the hold-with-no-release-command defect (b1, 2026-08-17)");

// The alarm's TITLE is the only part of it most readers ever see, so a title that asserts the
// wrong KIND of event is a defect in the alarm itself. A drift is a record MOVING: the mirrored
// surface changed, or a claim's cited surface no longer carries its pinned string (BROKEN).
// UNREACHABLE is not that — it means we never read the source. Lumping the two titled a pure
// HTTP 429 rate-limit flake `Drift: claims C-1,pin:12a:U …` on 2026-08-17 (issue #15) while a
// local run four minutes earlier read 231 hold / 0 broken. That is A-5's defect surviving in a
// branch A-5's fix could not reach, and A-5 was itself caught in production rather than by a
// test — so this asserts it instead of trusting the prose. The step body is EXTRACTED from the
// deployed YAML, never retyped: a copy here would test my transcription, not the alarm (A-4).
let alarmVerdict;
// A-19 N-2: set when the alarm-title guard could not run at all. It must not be possible to
// reach a PASS line with this true — see the exit-2 branch at the bottom of this file.
let alarmCouldNotRun = false;
{
  const nameIdx = wfRaw.findIndex((l) => l.trim() === "- name: Open finding");
  assert.notEqual(nameIdx, -1, "the `Open finding` step is GONE from the workflow — this guard asserts its title logic");
  const runIdx = wfRaw.findIndex((l, i) => i > nameIdx && l.trim() === "run: |");
  assert.notEqual(runIdx, -1, "the `Open finding` step no longer uses a `run: |` block");
  const body = [];
  for (let i = runIdx + 1; i < wfRaw.length; i++) {
    const l = wfRaw[i];
    if (l.trim() === "") { body.push(""); continue; }
    if (!l.startsWith("          ")) break;
    body.push(l.slice(10));
  }
  const raw = body.join("\n");
  assert.match(raw, /if \[ -s finding\.txt \]/, "extracted Open-finding body does not look like the title logic");
  // Strip ONLY the side effect; the title logic runs untouched.
  const harness = raw.replace(/gh issue create \\[\s\S]*?--repo "\$GITHUB_REPOSITORY"/, 'echo "TITLE => $title"');
  assert.notEqual(harness, raw, "could not strip `gh issue create` — refusing to run the step body with its side effect live");

  // The step is bash, so the guard needs bash. On the runner it is `bash` on PATH; on this
  // Windows machine it is NOT on the PowerShell PATH but Git ships it, and Git's own location
  // gives it away. If neither resolves, say SKIPPED out loud and name what went unchecked —
  // a guard that quietly passes when it could not run is this lane's founding defect, and the
  // repo already refuses that in three other places (UNVERIFIED, UNVERIFIABLE, UNKNOWN).
  const resolveBash = () => {
    const tryRun = (bin) => {
      try { execFileSync(bin, ["-c", "exit 0"], { stdio: "ignore" }); return bin; } catch { return null; }
    };
    if (tryRun("bash")) return "bash";
    try {
      const gitDir = dirname(dirname(execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim()));
      for (const rel of [join(gitDir, "bin", "bash.exe"), join(gitDir, "..", "bin", "bash.exe")]) {
        if (tryRun(rel)) return rel;
      }
    } catch {}
    return null;
  };
  const BASH = resolveBash();

  const ALARM_TMP = join(ROOT, "tmp", "reverify-test-alarm");
  await rm(ALARM_TMP, { recursive: true, force: true });
  await mkdir(ALARM_TMP, { recursive: true });
  await writeFile(join(ALARM_TMP, "open-finding.sh"), harness + "\n");

  const titleFor = async (finding) => {
    if (finding === null) await rm(join(ALARM_TMP, "finding.txt"), { force: true });
    else await writeFile(join(ALARM_TMP, "finding.txt"), finding);
    let out;
    try {
      out = execFileSync(BASH, ["--noprofile", "--norc", "-eo", "pipefail", "open-finding.sh"],
        { cwd: ALARM_TMP, encoding: "utf8", env: { ...process.env, GITHUB_REPOSITORY: "u00dxk2/bounds-ledger", GITHUB_SERVER_URL: "https://github.com", GITHUB_RUN_ID: "12345" } });
    } catch (err) { out = (err.stdout ?? "") + (err.stderr ?? ""); }
    const m = out.match(/^TITLE => (.*)$/m);
    // No title at all means the harness never ran — that must fail loudly, not read as "no
    // Drift: prefix, so the transport assertion passes". An empty string satisfies
    // doesNotMatch(/^Drift:/) trivially, which is how this guard first fooled itself.
    assert.ok(m, `the extracted Open-finding body emitted no title (harness did not run):\n${out}`);
    return m[1].trim();
  };

  if (!BASH) {
    alarmVerdict = "alarm title guard COULD NOT RUN — no bash found, so Drift-vs-Check-error went UNCHECKED here";
    alarmCouldNotRun = true;
    console.warn(`reverify.test: ${alarmVerdict}`);
    await rm(ALARM_TMP, { recursive: true, force: true });
  } else {
  // Silent on a transport failure: it must NOT claim a record moved. Verbatim shape of the
  // 2026-08-17 run, including reverify's own `error:` line, which UNREACHABLE used to outrank.
  const flake = await titleFor(
    "error: fetch constants/11a.md: 429\nUNREACHABLE C-1  upper bound on the minimum-overlap constant\nUNREACHABLE pin:3c:L  last-listed lower-bound row\n"
  );
  assert.doesNotMatch(flake, /^Drift:/, `a transport failure was titled as a record movement: ${flake}`);
  // A-19 N-1: the fixture pins TWO UNREACHABLE claim lines against ONE unreachable source
  // (constants/11a.md, whose 429 is on the line above them). The old title said "could not
  // reach 2 cited source(s)" — counting claim lines while naming sources, which is why the
  // wording changed. This assertion is what makes the count-referent a tested property rather
  // than a comment: it caught the wording change on the first run after it was made.
  assert.match(flake, /^Check error: bounds-ledger could not verify 2 claim\(s\) \(cited source unreachable\)/, `unexpected flake title: ${flake}`);

  // Fires on each real record movement.
  assert.match(await titleFor("BROKEN pin:10a:U  pinned string gone\n"), /^Drift: claims pin:10a:U/);
  assert.match(await titleFor("CHANGED constants/2a.md\n"), /^Drift: constants\/2a\.md/);
  // A real move outranks a concurrent flake — otherwise a 429 could mask a genuine drift.
  assert.match(await titleFor("BROKEN pin:10a:U  gone\nUNREACHABLE pin:3c:L  HTTP 429\n"), /^Drift: claims pin:10a:U/);
  // `paste -sd', '` cycles its delimiters rather than joining with ", ", so three or more items
  // came out `a,b c`. Visible in issue #15's own title.
  assert.match(
    await titleFor("CHANGED constants/2a.md\nCHANGED README.md\nADDED constants/99z.md\n"),
    /^Drift: constants\/2a\.md, README\.md, constants\/99z\.md/
  );
  // The two paths that already worked must not regress.
  assert.match(await titleFor("error: fetch failed\n"), /^Check error: bounds-ledger re-verification could not complete/);
  assert.match(await titleFor(null), /^Instrument failure: bounds-ledger self-test/);

  // 2026-10-18: GitHub refuses an issue body over 65,536 characters, and the step sent the whole
  // of finding.txt. On the largest drift this ledger had seen (23 files, run 39115261031) the
  // alarm fired, `gh issue create` died on "Body is too long", and NO issue existed: the alarm was
  // silent exactly when it mattered most. The oversized fixture below is built from that run's
  // shape (many CHANGED headers, long diff lines, BROKEN pins after them). What must survive the
  // cut, in order of meaning: the body fits; every status line is still listed; the reader is
  // told the text was cut and where the full output is; the fence still closes.
  {
    const big = [];
    for (let i = 0; i < 40; i++) {
      big.push(`CHANGED constants/${i}z.md`);
      for (let j = 0; j < 12; j++) big.push(`  + | $0.${i}${j}$ | [X2026] | ${"long row text ".repeat(20)}|`);
    }
    big.push("40 file(s) drifted. Re-verify against primary sources, then run --snapshot and commit.");
    for (let i = 0; i < 6; i++) big.push(`BROKEN      pin:${i}z:L  Last-listed lower-bound table row`);
    const fixture = big.join("\n") + "\n";
    assert.ok(fixture.length > 70000, `the oversized fixture is only ${fixture.length} chars; it must exceed GitHub's 65,536`);
    const t = await titleFor(fixture);
    assert.match(t, /^Drift: constants\/0z\.md/, `oversized finding mis-titled: ${t.slice(0, 80)}`);
    const issueBody = await readFile(join(ALARM_TMP, "issue-body.md"), "utf8");
    for (let i = 0; i < 40; i++) assert.ok(issueBody.includes(`CHANGED constants/${i}z.md\n`), `the cut dropped status line CHANGED constants/${i}z.md`);
    for (let i = 0; i < 6; i++) assert.ok(issueBody.includes(`BROKEN      pin:${i}z:L`), `the cut dropped status line BROKEN pin:${i}z:L`);
    assert.match(issueBody, /truncated/i, "an oversized body was cut without telling the reader");
    assert.ok(issueBody.includes("https://github.com/u00dxk2/bounds-ledger/actions/runs/12345"), "the cut body does not name the run that holds the full output");
    assert.ok(issueBody.endsWith("```\n"), "the cut body does not close its fence");
    assert.ok(issueBody.length <= 65536, `issue body is ${issueBody.length} chars; GitHub refuses over 65,536`);
    // Codex r1 (2026-10-18): when the STATUS lines alone overflow their share, the cut list must say
    // it is a cut list. 3,000 BROKEN lines of ~70 bytes is about 210,000 bytes of status alone.
    const many = [];
    for (let i = 0; i < 3000; i++) many.push(`BROKEN      pin:${i}q:L  Last-listed lower-bound table row for constant ${i}q`);
    const tm = await titleFor(many.join("\n") + "\n");
    assert.match(tm, /^Drift: claims pin:0q:L/, `status-overflow finding mis-titled: ${tm.slice(0, 80)}`);
    const manyBody = await readFile(join(ALARM_TMP, "issue-body.md"), "utf8");
    assert.match(manyBody, /only \d+ of 3000 status lines fit here; every one is in the run log/, "a cut STATUS list does not say it was cut");
    assert.ok(manyBody.includes("BROKEN      pin:0q:L"), "the first status line was dropped");
    assert.ok(manyBody.endsWith("```\n"), "the status-overflow body does not close its fence");
    assert.ok(manyBody.length <= 65536, `status-overflow issue body is ${manyBody.length} chars; GitHub refuses over 65,536`);
    // Silent control: a small finding is filed whole, with no truncation note.
    await titleFor("CHANGED constants/2a.md\n  + | 1 | [A] | x |\n");
    const small = await readFile(join(ALARM_TMP, "issue-body.md"), "utf8");
    assert.equal(small, "```\nCHANGED constants/2a.md\n  + | 1 | [A] | x |\n```\n", "a small finding was not filed verbatim");
  }
  await rm(ALARM_TMP, { recursive: true, force: true });
  alarmVerdict = "alarm titles a record movement Drift: and a transport failure Check error:, with the real move outranking a concurrent flake";
  }
}

const summary = `synthetic drift in ${victim} detected; pristine copy clean; README leg fires on an asterisked row, silent when restored, REMOVED when deleted, and untouched by a constants-only edit; A-20 retry recovers after one 502 with a visible retry and exhausts three 503 attempts as UNREACHABLE/exit 1; ${steps.length} workflow steps, piped steps pipefail-guarded; ${testCmds.length} self-tests present in CI; ${alarmVerdict}`;

// A-19 N-2. Previously the bash-less path printed PASS and exited 0, so on a machine without
// bash this file reported success for a guard that never ran — the precise shape this repo
// ruled against on 2026-08-17 ("prove non-firing means the CONDITION is absent, not the
// INSTRUMENT"), sitting in the test that guards the drift alarm. It stopped being hypothetical
// on 2026-08-20, when bash was genuinely absent from PATH under PowerShell here and a spawn
// returned an empty string. House convention elsewhere on the rail is that could-not-run gets
// its own exit code, distinct from both pass and fail; 2 is that code.
// CI always has bash, so this changes nothing there — which is the point: it only speaks up in
// the environment that was silently under-testing.
if (alarmCouldNotRun) {
  console.log(`reverify.test: COULD NOT RUN (${summary})`);
  console.log("reverify.test: exiting 2 — a guard that did not run must not report success");
  process.exit(2);
}
console.log(`reverify.test: PASS (${summary})`);
