// Part of scripts/reverify.test.mjs, which runs it. What the loaded documents state, and what the workflow runs. No network.

import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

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
  for (const c of ["check-orphan-shas.mjs", "check-quoted-replies.mjs --staged", "check-render-ids.mjs", "check-user-paths.mjs"]) {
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

// The script exiting 1 is worthless if the WORKFLOW swallows it. Default runner shell is
// `bash -e {0}` (no pipefail), so a piped step reports the pipe's last command — a drift
// exits green. Every piped `run:` must name `shell: bash` (which adds -o pipefail).
export const wfText = await readFile(join(ROOT, ".github", "workflows", "reverify.yml"), "utf8");
// Comment-stripped, for the pipefail/CI-coverage scans below.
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

export const stepCount = steps.length;
export const testCount = testCmds.length;
