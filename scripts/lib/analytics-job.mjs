#!/usr/bin/env node
// analytics-job — sends this lane's three AGGREGATE job events to PostHog, from a LOCAL run only.
//
// WHY A STDLIB TRANSPORT (orchestrator ruling, bus c15deae5, 2026-12-06, answering caf4dff3 "B"):
// this repo has no dependencies and says so publicly (AGENTS.md, README.md, package.json), so it
// does not install posthog-node. It vendors skylark-site's analytics-capture/scrub.mjs UNEDITED
// (scripts/lib/analytics-capture/, see SYNC.md there) and posts with node's own fetch. What
// server.mjs does for a `platform:'job'` event is reproduced here and pinned by test vectors:
// the required properties, `$geoip_disable`, `$process_person_profile:false`, the
// `<app>:<kind>:<id>` distinct id, and the UUIDv5 seed `<app>:<provider>:<eventId>:<event>` under
// server.mjs's CAPTURE_UUID_NAMESPACE.
//
// WHAT IS SENT: counts, plus two kinds of label, both from CLOSED forms (Codex r1, HIGH: the raw
// GitHub values carried issue numbers and handle-shaped strings, so the shape was changed rather
// than the pattern widened):
//   - a repository path becomes a ROUTE FAMILY from a fixed list (PATH_FAMILIES): an issue page
//     is `/issues/:n`, a file is `/blob`; a path outside this repository is withheld and counted;
//   - a referrer becomes its last two DNS labels (`someone.github.io` -> `github.io`) or one of a
//     fixed list of search-engine labels; anything else is withheld and counted.
// Never an issue title, number or author, never a page URL, nothing from the published page
// (which stays tracker-free).
//
// REFUSALS made before the PostHog request (a reader's own GitHub reads run first): under CI or GITHUB_ACTIONS (CI output is published into
// public issues); under NODE_ENV set to anything but "production"; an event object this module did not build; without the capture token; a token
// that is not a project capture key; a project id other than 454749; required properties that fail
// the standard's check; an unknown value key; any property the scrub would drop. Then ONE request,
// `redirect: "error"`, no retry; a network failure or a non-200 is reported after that attempt.
//
// THE TOKEN: read from user-scope env `POSTHOG_CAPTURE_TOKEN_454749` inside this process and never
// printed. The variable's NAME carries the project id (ruling R11); which project a `phc_` key was
// minted for cannot be checked from here (the shared module's README says the same: owed to the
// registry). On the readers' paths every output line is fixed text plus an event name from
// EVENTS, a uuid, an HTTP status or a reason code from a fixed set; a failure prints a fixed string
// and at most one of two error class names. The children this module starts (git, reg) get an
// environment WITHOUT the token, because NODE_DEBUG=child_process prints a child's environment
// (Codex r2); the readers' own gh children are outside this module and inherit every variable.
// These guarantees are for the readers' use; an exported function called with hostile arguments
// is contained where tested, not proven safe in general.
//
// Usage:
//   node scripts/lib/analytics-job.mjs --selftest        offline proofs (wired into npm test + CI)
//   node scripts/lib/analytics-job.mjs --send-control    ONE is_synthetic:true event (positive control)
//   (the readers call sendFromReader() behind their own --send flag)
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { isEntryModule } from "./entry-module.mjs";
import {
  ALLOWED_PROJECT_IDS, CAPTURE_VERSION, EVENT_NAME_RE,
  buildScrubContext, checkRequired, distinctIdPasses, scrubProperties, valuePasses,
} from "./analytics-capture/scrub.mjs";

export const APP = "bounds-ledger";
export const REPO = "u00dxk2/bounds-ledger";
export const PROJECT_ID = 454749;
export const TOKEN_ENV = `POSTHOG_CAPTURE_TOKEN_${PROJECT_ID}`;
export const HOST = "https://us.i.posthog.com";
export const PROVIDER = "job";
/** server.mjs CAPTURE_UUID_NAMESPACE, unchanged from skylark-site 58cffb64b through 19a628e60
 *  (CAPTURE_VERSION 1.1.4); pinned by the selftest vectors. */
export const CAPTURE_UUID_NAMESPACE = "8b1f3c2e-4d5a-4e6f-9a7b-1c2d3e4f5a6b";
const TOKEN_RE = /^phc_[A-Za-z0-9]{20,64}$/; // server.mjs's own token shape
const TOP_N = 10;

/** Route families a repository path is reduced to. Closed: nothing else can be sent. */
export const PATH_FAMILIES = Object.freeze(["/", "/blob", "/tree", "/issues", "/issues/:n", "/pulls", "/pull/:n", "/commits", "/commit/:sha", "/actions", "/releases", "/other"]);
/** Referrer labels GitHub reports without a domain. Closed list; anything else needs a dot. */
export const REFERRER_LABELS = Object.freeze(["Google", "Bing", "DuckDuckGo", "Yahoo", "Baidu", "Yandex", "Ecosia", "Brave"]);

const COUNT_MAX = 100000000;
const COUNT = Object.freeze({ type: "integer", min: 0, max: COUNT_MAX });
const DAY = Object.freeze({ type: "string", pattern: /^\d{4}-\d{2}-\d{2}$/, maxLength: 10 });
// A DNS label: letters, digits, inner hyphens. The last label (the TLD) must be letters only.
const LABEL = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
const REFERRER = Object.freeze({ type: "string", pattern: new RegExp(`^(?:${LABEL}\\.[a-z]{2,63}|Google|Bing|DuckDuckGo|Yahoo|Baidu|Yandex|Ecosia|Brave)$`), maxLength: 127 });
const FAMILY = Object.freeze({ enum: Object.freeze([...PATH_FAMILIES]) });
const SHA_RE = /^[0-9a-f]{7,40}$/;
/** A real calendar day, not only the shape: 2026-99-99 is refused. */
const realDay = (d) => {
  if (!valuePasses(DAY, d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return Number.isFinite(t.getTime()) && t.toISOString().slice(0, 10) === d; // an invalid date throws in toISOString
};

const topSchemas = (prefix, schema) => Object.fromEntries(
  Array.from({ length: TOP_N }, (_, i) => [[`${prefix}_${i + 1}`, schema], [`${prefix}_${i + 1}_count`, COUNT]]).flat(),
);
const deepFreeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === "object" && !(v instanceof RegExp)) deepFreeze(v); return Object.freeze(o); };

/** The value keys each event may carry, with their schemas. Anything else is refused. Frozen all
 *  the way down (Codex r2: a caller could add a raw path to a mutable enum). */
export const EVENTS = deepFreeze({
  repo_traffic_sampled: {
    script: "traffic-snapshot",
    schemas: {
      window_end: DAY, views_14d: COUNT, viewer_uniques_14d: COUNT, clones_14d: COUNT, cloner_uniques_14d: COUNT,
      referrers_withheld: COUNT, paths_withheld: COUNT,
      ...topSchemas("referrer", REFERRER), ...topSchemas("path", FAMILY),
    },
  },
  report_arrivals_counted: {
    script: "report-rate",
    schemas: { raw_issues: COUNT, ours_excluded: COUNT, outside_not_arrival: COUNT, outside_arrivals: COUNT, reconciled: { type: "boolean" } },
  },
  upstream_report_states_read: {
    script: "check-upstream-reports",
    schemas: { recorded: COUNT, transitions: COUNT, unrecorded: COUNT, not_in_listing: COUNT },
  },
});

/** The only refusal codes that may appear in output. Anything else prints as "refused". */
const REFUSAL_CODES = new Set(["event-unknown", "value-key-unknown", "distinct-id", "app-version", "clock", "scrub-dropped",
  "required:app", "required:env", "required:platform", "required:app_version", "required:site_area", "required:is_internal", "required:is_synthetic"]);
/** Children get the environment WITHOUT the token (Codex r2 HIGH: NODE_DEBUG=child_process prints a
 *  child's environment). Other user-scope secrets in that environment are outside this module. */
const childEnv = () => { const e = { ...process.env }; delete e[TOKEN_ENV]; return e; };

/** RFC 4122 UUIDv5 (SHA-1), the same construction as server.mjs's uuidV5. */
export function uuidV5(name, namespace = CAPTURE_UUID_NAMESPACE) {
  const ns = Buffer.from(namespace.replace(/-/g, ""), "hex");
  if (ns.length !== 16) throw new Error("namespace is not a uuid");
  const b = Buffer.from(createHash("sha1").update(ns).update(Buffer.from(String(name), "utf8")).digest().subarray(0, 16));
  b[6] = (b[6] & 0x0f) | 0x50;
  b[8] = (b[8] & 0x3f) | 0x80;
  const x = b.toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
export const captureUuid = (eventId, event) => uuidV5(`${APP}:${PROVIDER}:${eventId}:${event}`);

/** A GitHub traffic path -> its route family, or null when it is not a path of this repository. */
export function pathFamily(p) {
  const pre = `/${REPO}`;
  if (typeof p !== "string" || (p !== pre && !p.startsWith(`${pre}/`))) return null;
  const [a, b] = p.slice(pre.length).split("/").filter(Boolean);
  if (a === undefined) return "/";
  if (["blob", "tree", "pulls", "commits", "actions", "releases"].includes(a)) return `/${a}`;
  if (a === "issues") return b !== undefined && /^\d+$/.test(b) ? "/issues/:n" : "/issues";
  if (a === "pull") return "/pull/:n";
  if (a === "commit") return "/commit/:sha";
  return "/other";
}

/** A GitHub referrer -> a search-engine label or the last two DNS labels, else null. */
export function referrerKey(r) {
  if (typeof r !== "string") return null;
  if (REFERRER_LABELS.includes(r)) return r;
  const labels = r.toLowerCase().split(".");
  if (labels.length < 2 || !labels.every((l) => new RegExp(`^${LABEL}$`).test(l)) || !/^[a-z]{2,63}$/.test(labels[labels.length - 1])) return null;
  return labels.slice(-2).join(".");
}

/**
 * Collapse rows by key, sum their counts, keep the top N as flat numbered properties. A row whose
 * key is null or whose count fails its schema is WITHHELD and counted, so one odd value can never
 * reach the scrub (where a drop would refuse the whole event and lose the counts).
 */
export function collapseTop(rows, { prefix, keyOf, schema }) {
  if (!Array.isArray(rows)) throw UNREAD;
  const sums = new Map();
  let withheld = 0;
  for (const r of rows) {
    const k = keyOf(r);
    const c = r?.count;
    if (k === null || !valuePasses(schema, k) || !valuePasses(COUNT, c)) { withheld++; continue; }
    sums.set(k, Math.min(COUNT_MAX, (sums.get(k) ?? 0) + c)); // a sum never exceeds the schema
  }
  const top = [...sums.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).slice(0, TOP_N);
  const props = {};
  top.forEach(([k, c], i) => { props[`${prefix}_${i + 1}`] = k; props[`${prefix}_${i + 1}_count`] = c; });
  return { props, withheld };
}

/**
 * The values for repo_traffic_sampled from one run's four GitHub traffic responses. Throws "unread"
 * when the referrer or path response is not a list (the caller then sends nothing).
 * window_end is the latest bucket GitHub returned, or the run's UTC day when the window is empty
 * (a measured zero is still an event).
 */
export function trafficValues({ views, clones, referrers, paths }, now = new Date()) {
  const days = (views?.views ?? []).map((v) => String(v?.timestamp).slice(0, 10)).filter(realDay).sort();
  const r = collapseTop(referrers, { prefix: "referrer", keyOf: (x) => referrerKey(x?.referrer), schema: REFERRER });
  // Only `path` and `count` are read from a path row: never `title`.
  const p = collapseTop(paths, { prefix: "path", keyOf: (x) => pathFamily(x?.path), schema: FAMILY });
  return {
    window_end: days.length ? days[days.length - 1] : now.toISOString().slice(0, 10),
    views_14d: views?.count, viewer_uniques_14d: views?.uniques,
    clones_14d: clones?.count, cloner_uniques_14d: clones?.uniques,
    referrers_withheld: r.withheld, paths_withheld: p.withheld,
    ...r.props, ...p.props,
  };
}

const stableJson = (o) => JSON.stringify(Object.keys(o).sort().reduce((a, k) => ((a[k] = o[k]), a), {}));
const BUILT = new WeakSet(); // only objects buildJobEvent returned may be sent

/** The provider event id an event's uuid is seeded on (exported for the A-120 parity test, which
 *  hands the same id to server.mjs). */
export function jobEventId({ values, now, synthetic = false }) {
  const day = now.toISOString().slice(0, 10);
  return synthetic === true ? `${day}.control` : `${day}.${createHash("sha256").update(stableJson(values)).digest("hex").slice(0, 12)}`;
}

/**
 * Build one event, or refuse. Pure: no env, no network.
 * eventId = <UTC day>.<12 hex of the values>, so an identical re-run on the same day is the same
 * uuid (PostHog keeps one) while a changed count is a NEW event (an arrival is never deduplicated
 * away by an earlier zero the same day). A control uses <UTC day>.control.
 */
export function buildJobEvent({ event, values, appVersion, synthetic = false, now = new Date() }) {
  if (typeof event !== "string" || !Object.hasOwn(EVENTS, event) || !EVENT_NAME_RE.test(event)) return { refused: "event-unknown" };
  const spec = EVENTS[event];
  const unknown = Object.keys(values ?? {}).filter((k) => !Object.hasOwn(spec.schemas, k));
  if (unknown.length) return { refused: "value-key-unknown", n: unknown.length };
  const distinctId = `${APP}:job:${spec.script}`;
  if (!distinctIdPasses(APP, distinctId)) return { refused: "distinct-id" };
  // Envelope fields are validated here too (Codex r2): app_version is a git commit id, and the
  // clock is a real Date, so neither can carry arbitrary text into the request.
  if (typeof appVersion !== "string" || !SHA_RE.test(appVersion)) return { refused: "app-version" };
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) return { refused: "clock" };
  const required = { app: APP, env: "production", platform: "job", app_version: appVersion, site_area: "ops", is_internal: false, is_synthetic: synthetic === true };
  const reqErr = checkRequired(required);
  if (reqErr) return { refused: `required:${reqErr}` };
  const ctx = buildScrubContext({ app: APP, properties: spec.schemas });
  const props = { ...values, ...required, $geoip_disable: true, $process_person_profile: false, $lib: "bounds-ledger-job" };
  const s = scrubProperties(ctx, props);
  if (s.dropped.length) return { refused: "scrub-dropped", n: s.dropped.length };
  const eventId = jobEventId({ values, now, synthetic });
  // Stamped AFTER the scrub, as server.mjs does (A-120 parity): `has_click_id` is a reserved
  // derived key the scrub would drop from caller input, and a job has no click id; `$is_server`
  // is what posthog-node adds to every server event.
  const properties = Object.freeze({ ...s.props, has_click_id: false, $is_server: true });
  const built = Object.freeze({ event, distinct_id: distinctId, uuid: captureUuid(eventId, event), timestamp: now.toISOString(), properties });
  BUILT.add(built);
  return built;
}

/** The capture token, from this process's env or (Windows) the user-scope registry. Never printed. */
export function readToken({ env = process.env, platform = process.platform, exec = execFileSync } = {}) {
  const direct = env[TOKEN_ENV];
  if (typeof direct === "string" && direct.length > 0) return direct;
  if (platform !== "win32") return null;
  try {
    // A var added after this shell started is visible only in the registry. stdio is piped, so
    // nothing reaches a terminal; the value is parsed here and the text is dropped.
    const out = exec("reg", ["query", "HKCU\\Environment", "/v", TOKEN_ENV], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], env: childEnv() });
    const m = /REG_(?:EXPAND_)?SZ\s+(\S+)\s*$/m.exec(String(out));
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

/**
 * Send one BUILT event. Returns { sent, reason, uuid, status }. Refusals make NO request. Nothing
 * thrown inside escapes: an unexpected failure is reason "internal" with a fixed line.
 * deps: { env, fetch, token, projectId, log } — injected by the selftest.
 */
export async function sendJobEvent(built, deps = {}) {
  let log = console.log;
  const say = (s) => { try { log(`analytics: ${s}`); } catch { /* a logger failure must not throw out */ } };
  let name = "(unbuilt)";
  const refuse = (reason) => { say(`NOT SENT ${name} — ${reason}`); return { sent: false, reason }; };
  try {
    // Destructured INSIDE the try (Codex r2: a throwing getter on the options escaped).
    if (typeof deps?.log === "function") log = deps.log;
    const { env = process.env, fetch = globalThis.fetch, token, projectId = PROJECT_ID } = deps ?? {};
    const isBuilt = built !== null && typeof built === "object" && BUILT.has(built);
    if (isBuilt) name = built.event;
    if (!isBuilt) {
      // Only a code from the fixed set is printed (Codex r2: a caller-made `refused` string could
      // carry anything); a count of keys is an integer the builder set.
      const code = typeof built?.refused === "string" && REFUSAL_CODES.has(built.refused) ? built.refused : null;
      const n = code && Number.isInteger(built.n) ? ` (${built.n} key(s))` : "";
      return refuse(code ? `${code}${n}` : "unbuilt");
    }
    if (env.CI !== undefined || env.GITHUB_ACTIONS !== undefined) return refuse("ci-refused");
    // "Outside production" (A-120, Codex r1 HIGH): a local --send run IS this lane's production job,
    // so the rule is stated as a refusal — an environment that declares itself something else
    // (NODE_ENV set to any value but "production") sends nothing.
    if (env.NODE_ENV !== undefined && env.NODE_ENV !== "production") return refuse("not-production");
    if (projectId !== PROJECT_ID) return refuse("project-id");
    const tok = token === undefined ? readToken({ env }) : token;
    if (typeof tok !== "string" || tok.length === 0) return refuse("token-absent");
    if (!TOKEN_RE.test(tok)) return refuse("token-shape");
    const body = JSON.stringify({ api_key: tok, historical_migration: false, batch: [{ event: built.event, distinct_id: built.distinct_id, uuid: built.uuid, timestamp: built.timestamp, properties: built.properties }] });
    let res;
    try {
      res = await fetch(`${HOST}/batch/`, { method: "POST", headers: { "Content-Type": "application/json" }, body, redirect: "error", signal: AbortSignal.timeout(15000) });
    } catch (e) {
      let label = "error";
      try { const n = e?.name; if (n === "TimeoutError") label = "TimeoutError"; else if (n === "AbortError") label = "AbortError"; } catch { /* fixed label */ }
      return refuse(`network after one attempt (${label})`); // a fixed literal, never the error's own text
    }
    const status = Number(res?.status);
    try { await res?.body?.cancel?.(); } catch { /* nothing to release */ }
    if (status !== 200) { say(`NOT SENT ${name} — http ${Number.isInteger(status) ? status : "?"} after one attempt, uuid=${built.uuid}`); return { sent: false, reason: "http", status, uuid: built.uuid }; }
    say(`SUBMITTED ${name} uuid=${built.uuid} http 200 (arrival is proven from PostHog, not from this line)`);
    return { sent: true, reason: null, status, uuid: built.uuid };
  } catch {
    return refuse("internal");
  }
}

/** The current commit as app_version, or null (which checkRequired refuses). */
export function appVersion({ exec = execFileSync } = {}) {
  try { return exec("git", ["rev-parse", "--short=12", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], env: childEnv() }).trim(); } catch { return null; }
}

/** The error every source-read failure is turned into, by identity (never by reading a message). */
export const UNREAD = Object.freeze(new Error("unread"));

/** What a reader calls behind --send. Never throws; returns the send result. */
export async function sendFromReader(event, valuesOrThunk, deps = {}) {
  let reason = "internal";
  try {
    const values = typeof valuesOrThunk === "function" ? valuesOrThunk() : valuesOrThunk;
    const built = buildJobEvent({ event, values, appVersion: deps?.appVersion ?? appVersion(), synthetic: deps?.synthetic === true });
    return await sendJobEvent(built, deps);
  } catch (e) {
    if (e === UNREAD) reason = "source-unread";
  }
  const known = typeof event === "string" && Object.hasOwn(EVENTS, event) ? event : "(unknown)";
  try { const log = typeof deps?.log === "function" ? deps.log : console.log; log(`analytics: NOT SENT ${known} — ${reason}`); } catch { /* ignore */ }
  return { sent: false, reason };
}

// ---------------------------------------------------------------------------------------------
// Selftest. Each guard is shown firing, and the clean case silent. The transport is a recorder;
// nothing leaves this process.

function recorder({ status = 200, throwWith = null } = {}) {
  const requests = [];
  async function fetch(url, init = {}) {
    requests.push({ transport: "node-fetch", url: String(url), method: init.method ?? "GET", redirect: init.redirect, headers: { ...(init.headers ?? {}) }, bodyForms: [String(init.body ?? "")] });
    if (throwWith) throw throwWith;
    return { status, body: null };
  }
  return { fetch, requests };
}

const FIX_TOKEN = "phc_" + "SelftestOnlyToken0000000000000000000"; // assembled so no line holds a key shape
const FIX_TITLE = "Selftest Issue Title Fixture";
const FIX_HANDLE = "selftest-author-handle";
const NOW = new Date("2026-12-06T12:00:00Z");
const pathRow = (path, count) => ({ path, count, uniques: 1, get title() { throw new Error("a path title was read"); } });
const TRAFFIC = {
  views: { count: 16, uniques: 13, views: [{ timestamp: "2026-11-23T00:00:00Z" }, { timestamp: "2026-12-06T00:00:00Z" }] },
  clones: { count: 2443, uniques: 177 },
  referrers: [
    { referrer: "github.com", count: 9 }, { referrer: "someone.github.io", count: 2 }, { referrer: "Google", count: 3 },
    { referrer: FIX_HANDLE, count: 1 }, { referrer: "bad referrer with spaces", count: 1 }, { referrer: "mathstodon.xyz", count: -1 },
    { referrer: "-.example", count: 1 }, { referrer: "123.456", count: 1 },
  ],
  paths: [
    pathRow(`/${REPO}`, 7), pathRow(`/${REPO}/issues/123`, 2), pathRow(`/${REPO}/issues/456`, 1), pathRow(`/${REPO}/blob/main/README.md`, 3),
    pathRow("/other-owner/other-repo/issues/9", 4), pathRow(`/${REPO}/settings/${FIX_TOKEN}`, 1),
  ],
};

export async function selftest() {
  assert.ok(ALLOWED_PROJECT_IDS.includes(PROJECT_ID), "this lane's project must be on the shared allow-list");

  // (1) The uuid construction equals server.mjs's. Vectors computed by EXECUTING server.mjs's own
  // uuidV5/captureUuid source sliced from skylark-site 58cffb64b and again at 19a628e60 (same
  // values); a retyped imitation would prove nothing.
  assert.equal(captureUuid("2026-12-06.0123456789ab", "repo_traffic_sampled"), "908ce443-960c-54ca-979c-3cbd888dadb2");
  assert.equal(captureUuid("2026-12-06.control", "report_arrivals_counted"), "fd847e92-2d04-5171-8ef1-0d5fde7f9c26");
  assert.notEqual(uuidV5(`${APP}:${PROVIDER}:2026-12-06.control:report_arrivals_counted`, "00000000-0000-4000-8000-000000000000"),
    "fd847e92-2d04-5171-8ef1-0d5fde7f9c26", "the vector must depend on the namespace (control)");

  // (2) Closed forms for paths and referrers (Codex r1 HIGH). The MEANING guards come first.
  const tv = trafficValues(TRAFFIC, NOW);
  const tvText = JSON.stringify(tv);
  for (const s of ["123", "456", FIX_HANDLE, "someone", "other-owner", FIX_TOKEN, "README", "settings"]) {
    assert.ok(!tvText.includes(s), `a raw path or referrer fragment survived into the values: ${s.length} chars`);
  }
  assert.equal(tv.paths_withheld, 1, "a path outside this repository is withheld and counted");
  assert.equal(tv.referrers_withheld, 5, "a dotless non-label, a spaced name, a negative count, a bad label and a numeric TLD are withheld");
  assert.equal(pathFamily(`/${REPO}/issues/new`), "/issues", "only a numbered issue is /issues/:n");
  assert.equal(pathFamily(`/${REPO}/issues/123`), "/issues/:n");
  assert.equal(collapseTop([{ k: "a", count: 99999999 }, { k: "a", count: 99999999 }], { prefix: "x", keyOf: (r) => r.k, schema: { enum: ["a"] } }).props.x_1_count, 100000000, "a summed count is capped at the schema maximum");
  assert.equal(trafficValues({ views: { count: 0, uniques: 0, views: [{ timestamp: "2026-99-99T00:00:00Z" }] }, clones: {}, referrers: [], paths: [] }, NOW).window_end, "2026-12-06", "an impossible bucket date is not used");
  const pathMap = Object.fromEntries(Array.from({ length: TOP_N }, (_, i) => [tv[`path_${i + 1}`], tv[`path_${i + 1}_count`]]).filter(([k]) => k));
  assert.deepEqual(pathMap, { "/": 7, "/issues/:n": 3, "/blob": 3, "/other": 1 }, "paths collapse to families with summed counts");
  const refMap = Object.fromEntries(Array.from({ length: TOP_N }, (_, i) => [tv[`referrer_${i + 1}`], tv[`referrer_${i + 1}_count`]]).filter(([k]) => k));
  assert.deepEqual(refMap, { "github.com": 9, Google: 3, "github.io": 2 }, "referrers collapse to two labels or a known label");
  assert.equal(tv.window_end, "2026-12-06");
  assert.throws(() => trafficValues({ ...TRAFFIC, paths: { message: "Not Found" } }, NOW), /unread/, "a non-list path response is UNREAD, not an empty list");
  const zero = trafficValues({ views: { count: 0, uniques: 0, views: [] }, clones: { count: 0, uniques: 0 }, referrers: [], paths: [] }, NOW);
  assert.equal(zero.window_end, "2026-12-06", "an empty window still yields an event dated by the run");
  assert.ok(!buildJobEvent({ event: "repo_traffic_sampled", values: zero, appVersion: "a1ae6db", now: NOW }).refused, "a measured zero must build");

  // (3) A well-formed event: the properties server.mjs stamps on a job event, and nothing else.
  const ev = buildJobEvent({ event: "repo_traffic_sampled", values: tv, appVersion: "a1ae6db7b8b1", now: NOW });
  assert.ok(!ev.refused, `a well-formed traffic event must build (refused: ${ev.refused})`);
  assert.equal(ev.distinct_id, "bounds-ledger:job:traffic-snapshot");
  for (const [k, v] of Object.entries({ app: APP, env: "production", platform: "job", site_area: "ops", is_internal: false, is_synthetic: false, $geoip_disable: true, $process_person_profile: false, has_click_id: false, $is_server: true })) {
    assert.equal(ev.properties[k], v, `property ${k}`);
  }
  assert.ok(!("$ip" in ev.properties));
  const ctl = buildJobEvent({ event: "report_arrivals_counted", values: { raw_issues: 0, ours_excluded: 0, outside_not_arrival: 0, outside_arrivals: 0, reconciled: true }, appVersion: "a1ae6db7b8b1", synthetic: true, now: NOW });
  assert.equal(ctl.properties.is_synthetic, true, "the control carries is_synthetic:true");
  assert.equal(ctl.uuid, "fd847e92-2d04-5171-8ef1-0d5fde7f9c26", "the control's uuid is the pinned vector");

  // (4) Dedup semantics: same values same day = same uuid; a changed count = a new uuid.
  const arr = (n) => buildJobEvent({ event: "report_arrivals_counted", values: { raw_issues: 57 + n, ours_excluded: 57, outside_not_arrival: 0, outside_arrivals: n, reconciled: true }, appVersion: "a1ae6db", now: NOW }).uuid;
  assert.notEqual(arr(0), arr(1), "an arrival must never share a uuid with that day's earlier zero");
  assert.equal(arr(0), arr(0));

  // (5) Fail-closed builder.
  const smuggled = buildJobEvent({ event: "report_arrivals_counted", values: { raw_issues: 1, [FIX_TOKEN]: 1, title: FIX_TITLE }, appVersion: "a1ae6db", now: NOW });
  assert.equal(smuggled.refused, "value-key-unknown");
  assert.equal(buildJobEvent({ event: "report_arrivals_counted", values: { raw_issues: -1 }, appVersion: "a1ae6db", now: NOW }).refused, "scrub-dropped");
  assert.equal(buildJobEvent({ event: "report_arrivals_counted", values: {}, appVersion: null, now: NOW }).refused, "app-version");
  assert.equal(buildJobEvent({ event: "report_arrivals_counted", values: {}, appVersion: FIX_TOKEN, now: NOW }).refused, "app-version", "a version that is not a commit id is refused");
  assert.equal(buildJobEvent({ event: "report_arrivals_counted", values: {}, appVersion: "a1ae6db", now: FIX_TOKEN }).refused, "clock", "a clock that is not a Date is refused");
  assert.throws(() => { EVENTS.repo_traffic_sampled.schemas.path_1 = { enum: [`/${REPO}/issues/123`] }; }, TypeError, "an event's schema map is frozen (deep freeze)");
  assert.throws(() => EVENTS.repo_traffic_sampled.schemas.path_1.enum.push(`/${REPO}/issues/123`), TypeError, "an enum is frozen");
  assert.equal(buildJobEvent({ event: "page_viewed", values: {}, appVersion: "a1ae6db", now: NOW }).refused, "event-unknown");
  assert.equal(buildJobEvent({ event: "constructor", values: {}, appVersion: "a1ae6db", now: NOW }).refused, "event-unknown", "an inherited property is not an event");
  assert.equal(buildJobEvent({ event: "report_arrivals_counted", values: { toString: 1 }, appVersion: "a1ae6db", now: NOW }).refused, "value-key-unknown", "an inherited property is not a value key");

  // (6) Transport refusals: each makes ZERO requests; the clean run makes exactly one.
  const clean = { PATH: "x" };
  const runs = [
    ["CI set", { ...clean, CI: "true" }, FIX_TOKEN, PROJECT_ID, 0, "ci-refused"],
    ["CI set to an empty string", { ...clean, CI: "" }, FIX_TOKEN, PROJECT_ID, 0, "ci-refused"],
    ["GITHUB_ACTIONS set", { ...clean, GITHUB_ACTIONS: "true" }, FIX_TOKEN, PROJECT_ID, 0, "ci-refused"],
    ["GITHUB_ACTIONS set to an empty string", { ...clean, GITHUB_ACTIONS: "" }, FIX_TOKEN, PROJECT_ID, 0, "ci-refused"],
    ["another allowed project (urban-beaver's)", clean, FIX_TOKEN, 541050, 0, "project-id"],
    ["UT's project", clean, FIX_TOKEN, 458228, 0, "project-id"],
    ["NODE_ENV development", { ...clean, NODE_ENV: "development" }, FIX_TOKEN, PROJECT_ID, 0, "not-production"],
    ["NODE_ENV empty", { ...clean, NODE_ENV: "" }, FIX_TOKEN, PROJECT_ID, 0, "not-production"],
    ["NODE_ENV production", { ...clean, NODE_ENV: "production" }, FIX_TOKEN, PROJECT_ID, 1, null],
    ["token absent", clean, "", PROJECT_ID, 0, "token-absent"],
    ["token not a project key", clean, "phx_" + "SelftestOnlyToken0000000000000000000", PROJECT_ID, 0, "token-shape"],
    ["clean local run", clean, FIX_TOKEN, PROJECT_ID, 1, null],
  ];
  const allLogs = [];
  const logTo = (s) => allLogs.push(s);
  let recorded = null;
  for (const [label, env, token, projectId, wantCalls, wantReason] of runs) {
    const rec = recorder();
    const r = await sendJobEvent(ev, { env, fetch: rec.fetch, token, projectId, log: logTo });
    assert.equal(rec.requests.length, wantCalls, `${label}: ${wantCalls} request(s) expected, ${rec.requests.length} made`);
    assert.equal(r.reason, wantReason, `${label}: reason`);
    if (wantCalls) recorded = rec.requests;
  }
  assert.equal(recorded[0].url, `${HOST}/batch/`);
  assert.equal(recorded[0].redirect, "error", "a redirect must never re-send the body");
  const sentBody = JSON.parse(recorded[0].bodyForms[0]);
  assert.equal(sentBody.batch[0].uuid, ev.uuid);
  assert.equal(sentBody.batch[0].properties.$process_person_profile, false);
  // Only a built event may be sent: a refused build, and a hand-made object carrying a title.
  const recR = recorder();
  assert.equal((await sendJobEvent(smuggled, { env: clean, fetch: recR.fetch, token: FIX_TOKEN, log: logTo })).reason, "value-key-unknown (2 key(s))");
  assert.equal((await sendJobEvent({ ...ev, properties: { ...ev.properties, title: FIX_TITLE } }, { env: clean, fetch: recR.fetch, token: FIX_TOKEN, log: logTo })).reason, "unbuilt");
  assert.equal((await sendJobEvent({ refused: "phc_" + "lowercaseshapedrefusalcode0000000" }, { env: clean, fetch: recR.fetch, token: FIX_TOKEN, log: logTo })).reason, "unbuilt", "a refusal code outside the fixed set is never echoed");
  const badDeps = { log: logTo, get env() { throw new Error(FIX_TOKEN); } };
  assert.equal((await sendJobEvent(ev, badDeps)).reason, "internal", "a throwing option getter is contained");
  const nameGetter = new Error("x");
  Object.defineProperty(nameGetter, "name", { get: (() => { let n = 0; return () => (n++ === 0 ? "Other" : FIX_TOKEN); })() });
  assert.equal((await sendJobEvent(ev, { env: clean, fetch: recorder({ throwWith: nameGetter }).fetch, token: FIX_TOKEN, log: logTo })).reason, "network after one attempt (error)", "an error's name is read once and never printed");
  assert.equal(recR.requests.length, 0);

  // (7) The token reaches no output line: success, refusals, a thrown error CARRYING it, a non-200,
  // a smuggled key NAMED like it (refusal lines carry counts, never names), and a throwing logger.
  await sendJobEvent(ev, { env: clean, fetch: recorder({ throwWith: new Error(`boom ${FIX_TOKEN}`) }).fetch, token: FIX_TOKEN, log: logTo });
  assert.equal((await sendJobEvent(ev, { env: clean, fetch: recorder({ status: 401 }).fetch, token: FIX_TOKEN, log: logTo })).reason, "http");
  assert.equal((await sendJobEvent(ev, { env: clean, fetch: recorder().fetch, token: FIX_TOKEN, log: () => { throw new Error("x"); } })).sent, true, "a throwing logger does not break a send");
  assert.equal((await sendFromReader("repo_traffic_sampled", () => trafficValues({ ...TRAFFIC, referrers: null }, NOW), { log: logTo, appVersion: "a1ae6db" })).reason, "source-unread");
  assert.equal((await sendFromReader("report_arrivals_counted", () => { throw new Error(`boom ${FIX_TOKEN}`); }, { log: logTo, appVersion: "a1ae6db" })).reason, "internal", "a throw inside the reader's values is contained");
  assert.ok(allLogs.length >= 14, "the log capture must have captured lines (control)");
  assert.ok(allLogs.some((l) => l.includes("SUBMITTED")), "control: a success line was captured");
  for (const l of allLogs) assert.ok(!l.includes(FIX_TOKEN), `the token reached output: a line of ${l.length} chars`);

  // (8) The registry fallback: read when the process env lacks the var, never on other platforms.
  const regOut = `\r\nHKEY_CURRENT_USER\\Environment\r\n    ${TOKEN_ENV}    REG_SZ    ${FIX_TOKEN}\r\n\r\n`;
  assert.equal(readToken({ env: {}, platform: "win32", exec: () => regOut }), FIX_TOKEN);
  assert.equal(readToken({ env: { [TOKEN_ENV]: "phc_fromenv" }, platform: "win32", exec: () => regOut }), "phc_fromenv", "the process env wins");
  assert.equal(readToken({ env: {}, platform: "win32", exec: () => { throw new Error(FIX_TOKEN); } }), null);
  assert.equal(readToken({ env: {}, platform: "linux", exec: () => regOut }), null);
  // Children never receive the token in their environment (NODE_DEBUG=child_process prints it).
  const had = Object.hasOwn(process.env, TOKEN_ENV);
  const prev = process.env[TOKEN_ENV];
  process.env[TOKEN_ENV] = FIX_TOKEN;
  try {
    const seen = [];
    const spy = (cmd, args, opts) => { seen.push(opts?.env); return cmd === "git" ? "a1ae6db7b8b1\n" : regOut; };
    assert.equal(appVersion({ exec: spy }), "a1ae6db7b8b1");
    readToken({ env: {}, platform: "win32", exec: spy });
    assert.equal(seen.length, 2, "both children were spawned through the spy");
    for (const e of seen) assert.ok(e && !Object.hasOwn(e, TOKEN_ENV), "a child's environment carried the token");
  } finally {
    if (had) process.env[TOKEN_ENV] = prev; else delete process.env[TOKEN_ENV];
  }

  // (9) Nothing that identifies a person or quotes someone else's words left in the request.
  const text = recorded[0].bodyForms[0];
  // ("123" is checked on the values in leg 2, not here: a uuid's hex could contain it by chance.)
  for (const s of [FIX_TITLE, FIX_HANDLE, "someone", "other-owner"]) assert.ok(!text.includes(s), "a fixture identity string left in the request");
  assert.ok(!/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(text), "an email-shaped string left in the request");

  // (10) The shared test kit's own leak finder, when the skylark-site checkout is present at its
  // usual path (it is NOT vendored here: its fixtures name other apps' credential routes and this
  // repo is public). Both answers: clean = ok and non-vacuous; a deliberately leaky event = red.
  const KIT = "C:/dev/skylark/skylark-site/src/lib/analytics-capture/test-kit.mjs";
  let kitLine = `test-kit leg SKIPPED (${KIT} absent, which is the case in CI); legs 6-9 cover the same ground here`;
  if (existsSync(KIT)) {
    const kit = await import(pathToFileURL(KIT).href);
    const kRec = kit.createFetchRecorder();
    await sendJobEvent(ev, { env: clean, fetch: kRec.fetch, token: FIX_TOKEN, log: () => {} });
    await kRec.settle();
    const ok = kit.findLeaks(kRec.requests, { secrets: [FIX_TITLE, FIX_HANDLE] });
    assert.equal(ok.vacuous, false, "the kit must decode the request into an event (else the clean read is vacuous)");
    assert.equal(ok.ok, true, `the kit found a leak in a clean event: ${ok.findings.map((f) => f.where).join(", ")}`);
    const leakyName = `${FIX_HANDLE}.example`;
    const leaky = buildJobEvent({ event: "repo_traffic_sampled", values: { ...tv, referrer_5: leakyName, referrer_5_count: 1 }, appVersion: "a1ae6db", now: NOW });
    const lRec = kit.createFetchRecorder();
    await sendJobEvent(leaky, { env: clean, fetch: lRec.fetch, token: FIX_TOKEN, log: () => {} });
    await lRec.settle();
    assert.equal(kit.findLeaks(lRec.requests, { secrets: [leakyName] }).ok, false, "the kit must go red on a leaky event (positive control)");
    kitLine = "test-kit leg PASS (skylark-site's findLeaks: clean event ok and non-vacuous, leaky event red)";
  }

  console.log(`analytics-job selftest: PASS (uuid equals server.mjs's on 2 executed vectors and depends on its namespace; paths reduce to route families and referrers to two labels or a known label, with outside paths, dotless non-labels and bad counts withheld and counted, issue numbers, handles and a token-shaped segment never surviving; a non-list response is unread and an empty window still an event; job event carries the required properties, $geoip_disable and $process_person_profile:false and no $ip; same values same uuid, a changed count a new one; unknown or inherited keys, bad value, missing version, unknown or inherited event refused; CI or GITHUB_ACTIONS (set or empty), NODE_ENV other than production (set or empty), another project, UT's project, an absent token and a personal-key token each make 0 requests while a clean run makes 1 with redirect "error"; an unbuilt object is refused; the token reaches no output line across ${allLogs.length} captured; registry fallback read only on win32 and only without the env var) · scrub CAPTURE_VERSION ${CAPTURE_VERSION}`);
  console.log(`analytics-job selftest: ${kitLine}`);
}

async function sendControl() {
  const r = await sendFromReader("report_arrivals_counted", () => ({ raw_issues: 0, ours_excluded: 0, outside_not_arrival: 0, outside_arrivals: 0, reconciled: true }), { synthetic: true });
  process.exitCode = r.sent ? 0 : 4;
}

if (isEntryModule(import.meta.url)) {
  if (process.argv.includes("--selftest")) await selftest();
  else if (process.argv.includes("--send-control")) await sendControl();
  else { console.log("usage: analytics-job.mjs --selftest | --send-control"); process.exitCode = 2; }
}
