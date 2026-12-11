// A-126: what upstream's asterisk means, in upstream's own words, on the index and every constant page.
//
// SHAPE (2026-12-11, after two Codex rounds): this module claims as little as it can. An earlier shape
// detected the mark in each page's bound cells and parsed the README for the definition; both parts
// failed review twice, in the same two classes (a star that is not the mark, such as 64a's theta^*,
// and a definition read from text that was not an active definition). Portable rule 2: change the shape
// instead of patching. So:
//   - no detector: the line goes on every page and never says that any particular star is the mark;
//   - no parser: the defining clause is pinned HERE, and the render refuses whenever the mirrored
//     README does not contain upstream's whole defining sentence byte for byte (a substring check), so a
//     rewording upstream arrives as a red render to be read, never as new words on our pages. A soft line
//     wrap inside that sentence refuses too, deliberately: it is a change to read, and the check claims
//     no more than "these bytes are still there" (Codex r3: a prefix check accepted a changed ending);
//   - no line anchor: the link names upstream's README at the mirrored commit, so a line moving there
//     cannot change our page or its pin.
// Only the defining clause is quoted; the full README sentence says "in the table below", which on our
// pages would point at the wrong table.
//
// Inert on import: this module only exports constants and functions (check-import-inert.mjs, A-98).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const STAR_README_PATH = fileURLToPath(new URL("../../ledger/teorth-optimizationproblems/README.md", import.meta.url));
export const STAR_CLAUSE = "for which the level of available verification is currently at minimal levels";
export const STAR_UPSTREAM_SENTENCE = `Bounds ${STAR_CLAUSE} will be marked with an asterisk in the table below.`;

export function checkStarDefinition(readmeText) {
  if (!String(readmeText).includes(STAR_UPSTREAM_SENTENCE)) {
    throw new Error(`star-definition: refusing — the mirrored README no longer contains "${STAR_UPSTREAM_SENTENCE}"; read upstream's change, then update STAR_CLAUSE in scripts/lib/star-definition.mjs; nothing was rendered.`);
  }
  return { clause: STAR_CLAUSE };
}

export function loadStarDefinition(path = STAR_README_PATH) {
  return checkStarDefinition(readFileSync(path, "utf8"));
}

export function starHref(sha) {
  return `https://github.com/teorth/optimizationproblems/blob/${String(sha)}/README.md`;
}

// The sentence both renderers publish, as HTML. `esc` is the caller's HTML escaper. It is the
// definition alone, in Codex r3's narrower wording: it says nothing about how the mark looks on our
// pages (rows are rewritten for display, and 64a's theta^* would invite a misreading) and nothing
// about any particular star.
export function starSentenceHtml(def, sha, esc) {
  return `Upstream marks bounds &ldquo;${esc(def.clause)}&rdquo; with an asterisk (<a href="${esc(starHref(sha))}">upstream&rsquo;s README</a>).`;
}
