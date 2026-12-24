#!/usr/bin/env node
// Self-check for reverify.mjs drift detection — no network. Copies the ledger snapshot,
// verifies a pristine copy reads clean (exit 0) and a tampered digit is flagged (exit 1).
//
// This file runs the parts in reverify-test/ one after another and prints one verdict. They are
// imported with await, never with static imports: two parts that both use top-level await would
// then run at the same time, and they share console.log and the folder tmp/.

const { stepCount, testCount } = await import("./reverify-test/docs-and-workflow.test.mjs");
await import("./reverify-test/retry.test.mjs");
const { victim } = await import("./reverify-test/drift.test.mjs");
const { alarmVerdict, alarmCouldNotRun } = await import("./reverify-test/alarm-title.test.mjs");

const summary = `synthetic drift in ${victim} detected; pristine copy clean; README leg fires on an asterisked row, silent when restored, REMOVED when deleted, and untouched by a constants-only edit; A-20 retry recovers after one 502 with a visible retry and exhausts three 503 attempts as UNREACHABLE/exit 1; ${stepCount} workflow steps, piped steps pipefail-guarded; ${testCount} self-tests present in CI; ${alarmVerdict}`;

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
