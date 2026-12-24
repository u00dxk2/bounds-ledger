// Part of scripts/reverify.test.mjs, which runs it. The title and body of the public issue the alarm files. Needs bash; says so when there is none.

import { readFile, writeFile, rm, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import assert from "node:assert";
import { wfText } from "./docs-and-workflow.test.mjs"; // one read, so the step checked there is the step run here

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

// The ORIGINAL lines, not comment-stripped: the guard extracts a step body by indentation, and
// blanking comment lines in place would hand it a body full of holes.
const wfRaw = wfText.replace(/\r\n/g, "\n").split("\n");

// The alarm's TITLE is the only part of it most readers ever see, so a title that asserts the
// wrong KIND of event is a defect in the alarm itself. A drift is a record MOVING: the mirrored
// surface changed, or a claim's cited surface no longer carries its pinned string (BROKEN).
// UNREACHABLE is not that — it means we never read the source. Lumping the two titled a pure
// HTTP 429 rate-limit flake `Drift: claims C-1,pin:12a:U …` on 2026-08-17 (issue #15) while a
// local run four minutes earlier read 231 hold / 0 broken. That is A-5's defect surviving in a
// branch A-5's fix could not reach, and A-5 was itself caught in production rather than by a
// test — so this asserts it instead of trusting the prose. The step body is EXTRACTED from the
// deployed YAML, never retyped: a copy here would test my transcription, not the alarm (A-4).
export let alarmVerdict;
// A-19 N-2: set when the alarm-title guard could not run at all. It must not be possible to
// reach a PASS line with this true — see the exit-2 branch in reverify.test.mjs.
export let alarmCouldNotRun = false;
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
