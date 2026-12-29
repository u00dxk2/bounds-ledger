#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isEntryModule } from "./lib/entry-module.mjs";
import { readIndexBlobs, toLines } from "./lib/index-blobs.mjs";

const USER_PATH = /(?:(?<![a-z])[a-z]:|(?<![\w.-])\/[a-z])[\\/]+users[\\/]/gi;

export function findPaths(lines) {
  const hits = [];
  for (const { file, line, text } of lines) for (const _ of text.matchAll(USER_PATH)) hits.push({ file, line });
  return hits;
}

// Every index blob, read by object id, including THIS file: it has no exemption. Its fixtures are
// assembled at run time (the section sign is removed), so its source never contains a match.
function check() {
  const blobs = readIndexBlobs();
  if (!blobs.length) {
    console.log("REFUSED — the index lists no files; the tree was not read.");
    return 2;
  }
  const hits = findPaths(toLines(blobs));
  if (!hits.length) {
    console.log(`user-folder path check: none (${blobs.length} tracked file(s) read from the index)`);
    return 0;
  }
  console.log(`USER-FOLDER PATH IN A PUBLIC TREE — ${hits.length} place(s); name the file without its folder:`);
  for (const h of hits) console.log(`  ${h.file}:${h.line}  (path not printed)`);
  return 1;
}

const J = (s) => s.replaceAll("\u00a7", "");

function selftest() {
  const fails = [];
  const n = (text) => findPaths([{ file: "f", line: 1, text: J(text) }]).length;
  if (n("node C:§/Users/someone/x.mjs") !== 1) fails.push("did not fire on forward slashes");
  if (n("node C:§\\Users\\someone\\x.mjs") !== 1) fails.push("did not fire on backslashes");
  if (n('"path": "C:§\\\\Users\\\\someone"') !== 1) fails.push("did not fire on JSON-escaped backslashes");
  if (n("cd /c§/Users/someone and d:§/users/other/") !== 2) fails.push("did not fire on the /c/ form and a lower-case path");
  if (n("C:§/dev/project/x.mjs") !== 0) fails.push("fired on another local folder");
  if (n("https:§//users/list and https:§//example.org/c§/users/9") !== 0) fails.push("fired on a web address");
  if (n("the Users folder on drive C: is described here without a path") !== 0) fails.push("fired on plain words");
  // No exemption for this file, so its own source must be clean.
  const own = readFileSync(fileURLToPath(import.meta.url), "utf8");
  if (findPaths(toLines([{ file: "self", text: own }])).length) fails.push("this file's own source contains a match; build fixtures with the section-sign join");
  if (fails.length) {
    for (const f of fails) console.error(`check-user-paths selftest FAIL: ${f}`);
    return 1;
  }
  console.log("check-user-paths selftest: PASS (fires on either slash, escaped slashes and the /c/ form; silent on another folder, a web address and plain words; its own source is clean)");
  return 0;
}

if (isEntryModule(import.meta.url)) try {
  process.exitCode = process.argv.includes("--selftest") ? selftest() : check();
} catch (err) {
  console.error(`check-user-paths: could not run (${err.message.split("\n")[0]})`);
  process.exitCode = 2;
}
