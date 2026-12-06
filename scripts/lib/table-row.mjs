// ONE rule for reading a bounds table in the mirror (A-121, 2026-12-06).
//
// THE RULE. A table is a header line followed directly by a separator line. A separator line holds
// at least one pipe, and each of its cells is only dashes, colons and spaces, with at least one dash.
// The table's rows are the non-blank lines after the separator, up to the first blank line or the
// first line with no pipe. A leading and a trailing pipe on any of these lines are optional, as in
// GitHub's own table syntax. That is the whole rule; nothing here guesses at a table any other way.
//
// WHY IT EXISTS. Until this date every reader took "a table line" to mean "a line that begins with a
// pipe". Upstream's 22c.md (added 2026-12-06) writes its tables without the leading pipe, so
// extract-pins found "no table rows", the constant got no pins, no row on the index and no page,
// and lookup.mjs's boundCell() would have shown a whole row as the bound. This module is the single
// place that rule now lives for extract-pins and lookup.mjs. OTHER READERS STILL USE THE OLD TEST
// (render-site's table-value search and past-pin filter, render-constant-pages' audit identity check,
// gap-table, depth-audit, arxiv-watch, decimal-vs-exact, check-resolvability); they are listed on a
// dated ledger row rather than changed here, and for a no-leading-pipe table they see fewer rows, never
// a wrong one.
//
// WHAT IT DOES NOT DO. It never splits a cell's mathematics. Rows are returned verbatim (trimmed),
// so escaped pipes and LaTeX survive. Cells are split only by firstCell(), and only to find the first.

const UNESCAPED_PIPE = /(?<!\\)\|/;

export function isSeparatorLine(line) {
  const s = String(line ?? "").trim();
  if (!s.includes("|")) return false;
  const cells = s.replace(/^\|/, "").replace(/\|$/, "").split("|");
  return cells.length > 0 && cells.every((c) => /^\s*:?-+:?\s*$/.test(c));
}

// The table in a section of markdown, by THE RULE above. Returns null when the section holds no
// header-plus-separator pair. `extraPipeLines` counts lines outside the table that begin with a pipe,
// and `extraSeparators` counts further separator lines: a caller that must name ONE last row refuses
// on either, because then "the last row of the table" is not well defined.
//
// REFUSALS (Codex r1 on d872536, 2026-12-06). Three shapes where GitHub would read the table differently
// from a "lines with a pipe" scan are not interpreted; they set `problem`, and a caller that must name
// ONE last row refuses on it. (1) The header and separator have different cell counts: GitHub draws
// no table there. (2) A line inside the scanned block is a separator, a heading, a fence or a quote:
// it ends GitHub's table, so a second table glued on without a blank line would otherwise be read as
// more rows. (3) The line right after the last row is non-blank text with no pipe: GitHub reads it as
// one more row, so the row before it is NOT the last-listed one. A table must end at a blank line or
// at the end of the section.
const cellCount = (line) => String(line).trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/).length;
const BLOCK_START = /^(#|```|~~~|>)/;

export function tableIn(section) {
  const lines = String(section ?? "").replace(/\r\n/g, "\n").split("\n");
  let sep = -1;
  for (let i = 1; i < lines.length; i++) {
    if (isSeparatorLine(lines[i]) && lines[i - 1].trim() !== "" && lines[i - 1].includes("|")) { sep = i; break; }
  }
  if (sep < 0) return null;
  const header = lines[sep - 1].trim();
  const out = { header, rows: [], extraPipeLines: 0, extraSeparators: 0, problem: null };
  if (cellCount(header) !== cellCount(lines[sep])) {
    out.problem = `its header has ${cellCount(header)} cells and its separator ${cellCount(lines[sep])}, so GitHub draws no table there`;
    return out;
  }
  let end = sep;
  for (let i = sep + 1; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t === "") break;
    if (!t.includes("|")) {
      out.problem = `the line after its last row has no pipe and no blank line before it, so GitHub reads it as one more row`;
      break;
    }
    if (isSeparatorLine(t) || BLOCK_START.test(t)) {
      out.problem = `a separator, heading, fence or quote follows its rows with no blank line, so the table's end is not well defined`;
      break;
    }
    out.rows.push(t);
    end = i;
  }
  lines.forEach((l, i) => {
    if (i >= sep - 1 && i <= end) return;
    if (l.trim().startsWith("|")) out.extraPipeLines++;
    if (isSeparatorLine(l)) out.extraSeparators++;
  });
  return out;
}

// The FIRST CELL of a table row, untrimmed. A row with a leading pipe gives the text between its
// first and second pipe, exactly as before this module; a row without one gives the text before its
// first pipe. A string with no pipe at all is returned whole: comparing everything is a weaker claim
// than comparing nothing (the reason lookup.mjs gave for that fallback, kept).
// `escaped: "split"` splits on every pipe (boundCell's historical behaviour, which display and search
// depend on); `escaped: "keep"` splits only on unescaped pipes (compareCell's, Codex r1 2026-10-05).
export function firstCell(row, { escaped = "split" } = {}) {
  const s = String(row == null ? "" : row);
  const splitter = escaped === "keep" ? /(?<!\\)\|/ : "|";
  const hasPipe = escaped === "keep" ? UNESCAPED_PIPE.test(s) : s.includes("|");
  if (!hasPipe) return s;
  const parts = s.split(splitter);
  if (s.trimStart().startsWith("|")) return parts.length > 1 ? parts[1] : s;
  return parts[0];
}

// The Nth cell (0-based) of a table row, split on UNESCAPED pipes only, untrimmed; undefined when the
// row has no such cell. A leading pipe is dropped first, so cell 1 is the reference column whether or
// not the row begins with a pipe (render-constant-pages' citedKeys read `split(...)[2]`, which on 22c's
// rows was the comment column).
export function cellAt(row, n) {
  if (typeof row !== "string" || !UNESCAPED_PIPE.test(row)) return undefined;
  const parts = row.split(/(?<!\\)\|/);
  if (row.trimStart().startsWith("|")) parts.shift();
  return parts[n];
}

export function selftest() {
  const fails = [];
  const check = (cond, msg) => { if (!cond) fails.push(msg); };
  // Meaning first: the rule finds a table WITHOUT leading pipes (22c's shape) and returns its last row.
  const bare = "\nBound | Reference | Comments\n--- | --- | ---\n$32.8$ | [K] | first\n$32.7429345$ | [PP2014] | last\n\n* a note\n";
  const tb = tableIn(bare);
  check(tb && tb.rows.length === 2 && tb.rows[1] === "$32.7429345$ | [PP2014] | last", "a table with no leading pipes is found and its last row returned verbatim");
  check(firstCell("$32.7429345$ | [PP2014] | last") === "$32.7429345$ ", "the first cell of a row with no leading pipe is the text before its first pipe");
  check(firstCell("$32.20121853$* | [S] | x", { escaped: "keep" }) === "$32.20121853$* ", "compare form keeps the asterisk and splits at the first unescaped pipe");
  // The old shape still reads exactly as before.
  const piped = "\n| Bound | Reference |\n| ----- | --------- |\n| $0.5$ | [A] |\n| $\\|\\|A\\|\\|_2 \\le 0.41$ | [B] |\n";
  const tp = tableIn(piped);
  check(tp && tp.rows.length === 2 && tp.rows[1] === "| $\\|\\|A\\|\\|_2 \\le 0.41$ | [B] |", "a leading-pipe table reads its last row verbatim, escaped pipes intact");
  check(firstCell("| $3$ | src |") === " $3$ ", "a leading-pipe row gives the text between its first two pipes, as before");
  check(firstCell("| $\\|x\\|$ | src |", { escaped: "keep" }) === " $\\|x\\|$ ", "compare form does not split an escaped pipe");
  check(firstCell("| $\\|x\\|$ | src |") === " $\\", "display form splits every pipe, as before (pre-existing, kept)");
  check(firstCell("0.380868") === "0.380868", "a string with no pipe is returned whole");
  check(cellAt("$32.7429345$ | [PP2014] | comment", 1) === " [PP2014] ", "cell 1 of a row with no leading pipe is its reference column");
  check(cellAt("| $2$ | [A] | c |", 1) === " [A] ", "cell 1 of a leading-pipe row is its reference column, as before");
  check(cellAt("| $\\|x\\|$ | [A] |", 1) === " [A] ", "cellAt does not split an escaped pipe");
  check(cellAt("no pipe here", 1) === undefined, "a string with no pipe has no cells");
  // Refusal inputs a caller must see.
  check(tableIn("just prose\nno table here\n") === null, "a section with no header-plus-separator pair has no table");
  check(tableIn("a | b\nnot a separator\n") === null, "a pipe line not followed by a separator is not a table");
  const after = tableIn(piped + "\nExample:\n\n| 0.0001 | [Z] |\n");
  check(after && after.extraPipeLines === 1, "a pipe line after the table is counted, so a caller can refuse");
  const two = tableIn(bare + "\nx | y\n--- | ---\n1 | 2\n");
  check(two && two.extraSeparators === 1, "a second table is counted, so a caller can refuse");
  // Codex r1 refusals, meaning first: each shape GitHub reads differently from a pipe scan sets `problem`.
  const glued = tableIn("Bound | Ref\n--- | ---\n$1$ | [A]\n### Example | notes\nx | y\n--- | ---\n$9$ | [Z]\n");
  check(glued && glued.problem && glued.rows.length === 1, "a heading or second table glued to the rows with no blank line is refused, never read as more rows");
  const narrow = tableIn("Bound | Reference | Comments\n--- | ---\n$1$ | [A] | c\n");
  check(narrow && narrow.problem && /cells/.test(narrow.problem) && narrow.rows.length === 0, "a separator narrower than its header is refused: GitHub draws no table there");
  const lazy = tableIn("Bound | Ref\n--- | ---\n$1$ | [A]\n$2$\n\nafter\n");
  check(lazy && lazy.problem && /one more row/.test(lazy.problem), "a pipe-free line directly after the last row is refused: GitHub reads it as another row");
  check(tableIn(bare).problem === null && tableIn(piped).problem === null, "positive control: both well-formed shapes carry no problem");
  check(isSeparatorLine("--- | --- | ---") && isSeparatorLine("| :--- | ---: |") && !isSeparatorLine("-- text | ---") && !isSeparatorLine("---"), "separator lines: dashes and colons only, and a pipe required");
  return fails;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("scripts/lib/table-row.mjs") && process.argv.includes("--selftest")) {
  const fails = selftest();
  if (fails.length) { for (const f of fails) console.error(`table-row selftest FAIL: ${f}`); process.exit(1); }
  console.log("table-row selftest: PASS (no-leading-pipe tables found and their first cell read; the leading-pipe shape unchanged; refusal counts for stray pipe lines and second tables)");
}
