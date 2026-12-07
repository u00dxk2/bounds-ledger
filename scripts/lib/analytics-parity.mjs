#!/usr/bin/env node
// analytics-parity — A-120: this lane's stdlib job sender against the shared server.mjs, same input.
//
// WHY: this repo posts its three aggregate job events with node's own fetch instead of posthog-node
// (it has no dependencies), and that was accepted on condition of a parity test against the shared
// server.mjs for the same input. This is that test. It imports server.mjs and the shared test kit from
// the skylark-site checkout at their usual path (so posthog-node resolves from skylark-site's
// node_modules), drives BOTH senders with recording fetches (nothing leaves the process), decodes
// both requests with the test kit, and compares the decoded events.
//
// WHAT IT CHECKS, for five fixed cases (the three events, an empty traffic window, the synthetic
// control): each side's event has exactly the expected event-level keys; event name, distinct_id,
// uuid and timestamp are equal, and distinct_id and the uuid seed also equal fixed literals; every
// property other than $lib, $lib_version and $process_person_profile is present on both sides with
// a structurally equal value; those three hold exact expected values (or are absent) on each side;
// and person processing is off in each transport's own carrier (a `$process_person_profile:false`
// property on our /batch/ request; `options` exactly `{ process_person_profile: false }` in
// posthog-node 6.7.0's v1 body). It does NOT show how hosted PostHog processes either request: that
// is read back from production (A-120). Endpoint, auth placement and body encoding differ by design
// and are not compared.
//
// When server.mjs or test-kit.mjs is absent at that path (always in CI, and on any machine without
// the checkout), this prints SKIPPED and exits 0; the selftest in analytics-job.mjs still runs.
//
// Usage: node scripts/lib/analytics-parity.mjs        exit 0 PASS or SKIPPED, 1 on a difference
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { isEntryModule } from "./entry-module.mjs";
import { APP, EVENTS, HOST, PROJECT_ID, buildJobEvent, jobEventId, sendJobEvent, trafficValues, REPO } from "./analytics-job.mjs";

export const SHARED = "C:/dev/skylark/skylark-site/src/lib/analytics-capture/";
const ENVELOPE = Object.freeze(["event", "distinct_id", "uuid", "timestamp"]);
const OURS_FIELDS = Object.freeze([...ENVELOPE, "properties"].sort());
const SERVER_FIELDS = Object.freeze([...ENVELOPE, "options", "properties"].sort());
/** Properties allowed to differ by transport; each is checked exactly below, never skipped. */
export const TRANSPORT_ONLY = Object.freeze(["$lib", "$lib_version", "$process_person_profile"]);
/** Each event's distinct_id, written out rather than read from the sender. */
const DISTINCT = Object.freeze({
  repo_traffic_sampled: "bounds-ledger:job:traffic-snapshot",
  report_arrivals_counted: "bounds-ledger:job:report-rate",
  upstream_report_states_read: "bounds-ledger:job:check-upstream-reports",
});

const FIX_TOKEN = "phc_" + "SelftestOnlyToken0000000000000000000"; // assembled so no line holds a key shape
const NOW = new Date("2026-12-06T12:00:00Z");
const VERSION = "a1ae6db7b8b1";

/** The same inputs given to both senders: every event, a measured zero, and the control. `seed`,
 *  where given, is the expected uuid seed as a literal (recomputed by hand from the sorted JSON). */
export function cases() {
  const traffic = trafficValues({
    views: { count: 16, uniques: 13, views: [{ timestamp: "2026-12-05T00:00:00Z" }] },
    clones: { count: 2443, uniques: 177 },
    referrers: [{ referrer: "github.com", count: 9 }, { referrer: "Google", count: 3 }, { referrer: "someone.github.io", count: 2 }],
    paths: [{ path: `/${REPO}`, count: 7 }, { path: `/${REPO}/issues/12`, count: 2 }, { path: `/${REPO}/blob/main/README.md`, count: 3 }],
  }, NOW);
  const zeroTraffic = trafficValues({ views: { count: 0, uniques: 0, views: [] }, clones: { count: 0, uniques: 0 }, referrers: [], paths: [] }, NOW);
  return [
    { label: "traffic", event: "repo_traffic_sampled", values: traffic },
    { label: "traffic, empty window", event: "repo_traffic_sampled", values: zeroTraffic },
    { label: "arrivals", event: "report_arrivals_counted", values: { raw_issues: 58, ours_excluded: 57, outside_not_arrival: 0, outside_arrivals: 1, reconciled: true }, seed: "2026-12-06.b1668954946d" },
    { label: "upstream states", event: "upstream_report_states_read", values: { recorded: 4, transitions: 1, unrecorded: 0, not_in_listing: 0 } },
    { label: "control", event: "report_arrivals_counted", values: { raw_issues: 0, ours_excluded: 0, outside_not_arrival: 0, outside_arrivals: 0, reconciled: true }, synthetic: true, seed: "2026-12-06.control" },
  ];
}

const keysOf = (o) => (o && typeof o === "object" ? Object.keys(o).sort() : null);

/** Compare two decoded events under the stated rule. Returns a list of named differences. */
export function differences(ours, server, libVersion) {
  const out = [];
  if (!isDeepStrictEqual(keysOf(ours), OURS_FIELDS)) out.push("event-level keys (ours)");
  if (!isDeepStrictEqual(keysOf(server), SERVER_FIELDS)) out.push("event-level keys (server)");
  for (const k of ENVELOPE) if (!isDeepStrictEqual(ours?.[k], server?.[k])) out.push(`envelope ${k}`);
  const po = ours?.properties && typeof ours.properties === "object" ? ours.properties : {};
  const ps = server?.properties && typeof server.properties === "object" ? server.properties : {};
  // The transport-only three, by exact presence and value on each side.
  if (po.$lib !== "bounds-ledger-job") out.push("transport-only $lib (ours)");
  if (ps.$lib !== "posthog-node") out.push("transport-only $lib (server)");
  if (Object.hasOwn(po, "$lib_version")) out.push("transport-only $lib_version (ours)");
  if (typeof libVersion !== "string" || ps.$lib_version !== libVersion) out.push("transport-only $lib_version (server)");
  if (!Object.hasOwn(po, "$process_person_profile") || po.$process_person_profile !== false) out.push("person processing not off (ours)");
  if (Object.hasOwn(ps, "$process_person_profile")) out.push("transport-only $process_person_profile (server)");
  if (!isDeepStrictEqual(server?.options, { process_person_profile: false })) out.push("person processing / options (server)");
  // Every other property: present on both, structurally equal.
  for (const k of new Set([...Object.keys(po), ...Object.keys(ps)])) {
    if (TRANSPORT_ONLY.includes(k)) continue;
    if (!Object.hasOwn(po, k)) out.push(`property ${k} only in server.mjs's event`);
    else if (!Object.hasOwn(ps, k)) out.push(`property ${k} only in ours`);
    else if (!isDeepStrictEqual(po[k], ps[k])) out.push(`property ${k} differs`);
  }
  return out;
}

export async function parity({ shared = SHARED, log = console.log } = {}) {
  if (!existsSync(`${shared}server.mjs`) || !existsSync(`${shared}test-kit.mjs`)) {
    log(`analytics-parity: SKIPPED (server.mjs or test-kit.mjs absent under ${shared}; always so in CI)`);
    return { skipped: true };
  }
  const server = await import(pathToFileURL(`${shared}server.mjs`).href);
  const kit = await import(pathToFileURL(`${shared}test-kit.mjs`).href);
  const scrubShared = await import(pathToFileURL(`${shared}scrub.mjs`).href);
  const scrubOurs = await import(new URL("./analytics-capture/scrub.mjs", import.meta.url).href);
  assert.equal(scrubOurs.CAPTURE_VERSION, scrubShared.CAPTURE_VERSION, "the vendored scrub.mjs is not the shared checkout's version; re-copy it (SYNC.md)");
  const libVersion = JSON.parse(readFileSync(new URL("../../../node_modules/posthog-node/package.json", pathToFileURL(shared)), "utf8")).version;

  const results = [];
  for (const c of cases()) {
    const synthetic = c.synthetic === true;
    const built = buildJobEvent({ event: c.event, values: c.values, appVersion: VERSION, synthetic, now: NOW });
    assert.ok(!built.refused, `${c.label}: our builder refused (${built.refused})`);
    // Fixed literals, so a change that moves both senders together still goes red.
    assert.equal(built.distinct_id, DISTINCT[c.event], `${c.label}: distinct_id is not the fixed literal`);
    const eventId = jobEventId({ values: c.values, now: NOW, synthetic });
    if (c.seed !== undefined) assert.equal(eventId, c.seed, `${c.label}: uuid seed is not the fixed literal`);
    const recO = kit.createFetchRecorder();
    const rO = await sendJobEvent(built, { env: { PATH: "x" }, fetch: recO.fetch, token: FIX_TOKEN, log: () => {} });
    await recO.settle();

    const recS = kit.createFetchRecorder();
    const cap = server.createServerCapture({
      app: APP, token: FIX_TOKEN, projectId: PROJECT_ID, host: HOST, env: "production", appVersion: VERSION,
      platform: "job", properties: EVENTS[c.event].schemas, isOptedOut: () => false,
    }, { fetch: recS.fetch });
    assert.equal(cap.enabled, true, `server.mjs refused the configuration: ${cap.reason}`);
    const rS = await cap.capture({
      event: c.event, distinctId: DISTINCT[c.event], personless: true, provider: "job", eventId, occurredAt: NOW,
      properties: c.values, siteArea: "ops", labels: { isInternal: false, isSynthetic: synthetic },
    });
    await cap.shutdown();
    await recS.settle();

    // Both sides really sent one event (non-vacuous), then the comparison.
    assert.equal(rO.sent, true, `${c.label}: ours did not submit (${rO.reason})`);
    assert.equal(rS.sent, true, `${c.label}: server.mjs did not submit (${rS.reason})`);
    const eO = kit.eventsFrom(recO.requests), eS = kit.eventsFrom(recS.requests);
    assert.equal(eO.length, 1, `${c.label}: ours decoded to ${eO.length} event(s)`);
    assert.equal(eS.length, 1, `${c.label}: server.mjs decoded to ${eS.length} event(s)`);
    const diff = differences(eO[0], eS[0], libVersion);
    assert.deepEqual(diff, [], `${c.label}: ${diff.join("; ")}`);
    results.push({ label: c.label, keys: Object.keys(eO[0].properties).length });
  }

  // The comparator goes red on each kind of difference (Codex r1 #3's false passes included), and
  // the identical pair compares clean (control).
  const P = { a: 1, n: { x: [1, 2] } };
  const ours = { event: "e", distinct_id: "d", uuid: "u", timestamp: "t", properties: { ...P, $lib: "bounds-ledger-job", $process_person_profile: false } };
  const srv = { event: "e", distinct_id: "d", uuid: "u", timestamp: "t", options: { process_person_profile: false }, properties: { a: 1, n: { x: [1, 2] }, $lib: "posthog-node", $lib_version: libVersion } };
  const without = (o, k) => { const c = { ...o }; delete c[k]; return c; };
  const red = [
    ["control", ours, srv, []],
    ["a value differs", ours, { ...srv, properties: { ...srv.properties, a: 2 } }, ["property a differs"]],
    ["a nested value differs", ours, { ...srv, properties: { ...srv.properties, n: { x: [1, 3] } } }, ["property n differs"]],
    ["a key on one side", ours, { ...srv, properties: { ...srv.properties, b: 1 } }, ["property b only in server.mjs's event"]],
    ["uuid differs", ours, { ...srv, uuid: "v" }, ["envelope uuid"]],
    ["$lib missing on both", { ...ours, properties: without(ours.properties, "$lib") }, { ...srv, properties: without(srv.properties, "$lib") }, ["transport-only $lib (ours)", "transport-only $lib (server)"]],
    ["$lib_version missing on server", ours, { ...srv, properties: without(srv.properties, "$lib_version") }, ["transport-only $lib_version (server)"]],
    ["$lib_version present on ours", { ...ours, properties: { ...ours.properties, $lib_version: libVersion } }, srv, ["transport-only $lib_version (ours)"]],
    ["person property missing on ours", { ...ours, properties: without(ours.properties, "$process_person_profile") }, srv, ["person processing not off (ours)"]],
    ["options empty on server", ours, { ...srv, options: {} }, ["person processing / options (server)"]],
    ["an extra SDK option", ours, { ...srv, options: { process_person_profile: false, extra: 1 } }, ["person processing / options (server)"]],
    ["an extra event-level key", { ...ours, options: { process_person_profile: true } }, srv, ["event-level keys (ours)"]],
  ];
  for (const [label, a, b, want] of red) assert.deepEqual(differences(a, b, libVersion), want, `comparator self-check: ${label}`);

  log(`analytics-parity: PASS (${results.length} cases: ${results.map((r) => `${r.label} ${r.keys} props`).join(", ")}; same event-level keys, envelope and properties as server.mjs ${scrubShared.CAPTURE_VERSION} via posthog-node ${libVersion}, differing only in $lib, $lib_version and the person-processing carrier; distinct ids and 2 uuid seeds match fixed literals; comparator red on ${red.length - 1} kinds of difference)`);
  return { skipped: false, results };
}

if (isEntryModule(import.meta.url)) {
  try { await parity(); } catch (e) { console.log(`analytics-parity: FAIL — ${e instanceof assert.AssertionError ? e.message.split("\n")[0] : "error"}`); process.exitCode = 1; }
}
