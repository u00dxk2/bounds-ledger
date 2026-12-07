// analytics-capture/scrub.mjs — the shared scrub core of the portfolio capture modules.
//
// SYNC: vendored by copy. Source of truth: skylark-site `src/lib/analytics-capture/scrub.mjs`,
// CAPTURE_VERSION below. Lanes copy the WHOLE `analytics-capture/` folder and never edit a copy;
// a change is made in skylark-site and re-copied. Files in this folder import only each other,
// their SDK peer (posthog-js / posthog-node) and node/web builtins.
//
// Contract: docs/analytics/portfolio-analytics-standard.md §2, §5, §6, §12.3, §12.12, §13.3
// (README.md in this folder is the lane-facing summary). Pure functions, no I/O, no globals.
//
// Posture: FAIL-CLOSED. A value that fails its schema is DROPPED, never truncated (§12.3). An
// unknown path is sent as the literal family `/:unmatched`, never as itself. A URL that does not
// parse is dropped. A property this module does not know is dropped.

export const CAPTURE_VERSION = "1.1.8";

/** Projects a capture token may be bound to (§12.1). Drift-tested against
 *  skylark-site scripts/lib/posthog-account.mjs ALLOWED_PROJECT_IDS. UT 458228 is never allowed. */
export const ALLOWED_PROJECT_IDS = Object.freeze([454749, 541050, 552850]);

export const PLATFORMS = Object.freeze(["web", "web-app", "ios", "android", "server", "job", "extension"]);
export const SITE_AREAS = Object.freeze(["marketing", "app", "email", "share", "embed", "ops"]);

/** Ad click ids: never sent; a boolean `has_click_id` is (§12.3). Covers every click-id key
 *  posthog-js extracts as a campaign param, plus the common ones it does not. */
export const CLICK_ID_KEYS = Object.freeze([
  "gclid", "gad_source", "gclsrc", "dclid", "gbraid", "wbraid", "fbclid", "msclkid", "twclid",
  "li_fat_id", "igshid", "ttclid", "rdt_cid", "epik", "qclid", "sccid", "irclid", "_kx",
  "mc_cid", "mc_eid", "yclid", "_gl",
]);

/** Campaign keys whose VALUES must be registered (§13.3). */
export const CAMPAIGN_KEYS = Object.freeze(["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "ref", "src"]);

/** Query keys consumed as labels / opt-outs, never forwarded. */
export const MARKER_KEYS = Object.freeze(["synthetic", "preview", "internal", "notrack"]);

const APP_RE = /^[a-z][a-z0-9-]{1,40}$/;
const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const DIGIT_RUN_RE = /\d{7,}/;
const HOST_RE = /^[a-z0-9.-]{1,253}(:\d{1,5})?$/;
/** Remainders after the `<app>-` / `<app>:` prefix check (literal regexes; 1.1.3). */
const CAMPAIGN_ID_REST_RE = /^\d{8}-\d{1,4}$/;
const DISTINCT_ID_REST_RE = /^[a-z][a-z_]{0,30}:[A-Za-z0-9._-]{1,128}$/;

// ---------------------------------------------------------------------------------------------
// Value schemas (§12.3: every allowed property has one; a failing value is dropped).
//   { enum: [...] } | { type: 'string', pattern: RegExp, maxLength } | { type: 'number', min, max }
//   { type: 'integer', min, max } | { type: 'boolean' }
// A string schema MUST carry a pattern: free text is never allowed (§3).

export function checkSchema(schema) {
  if (!schema || typeof schema !== "object") return "schema missing";
  if (Array.isArray(schema.enum)) {
    if (schema.enum.length === 0) return "empty enum";
    for (const v of schema.enum) if (!["string", "number", "boolean"].includes(typeof v)) return "enum value not scalar";
    return null;
  }
  if (schema.type === "string") {
    if (!(schema.pattern instanceof RegExp)) return "string schema needs a RegExp pattern (no free text)";
    if (schema.pattern.flags.includes("g") || schema.pattern.flags.includes("y")) return "pattern must not be global/sticky";
    if (!Number.isInteger(schema.maxLength) || schema.maxLength < 1 || schema.maxLength > 200) return "string schema needs maxLength 1..200";
    return null;
  }
  if (schema.type === "number" || schema.type === "integer" || schema.type === "boolean") return null;
  if (schema.type === "array") {
    // 1.1.3: `{type:'array', items:<scalar schema>, maxItems}` (default 50, hard cap 200).
    if (!schema.items || typeof schema.items !== "object" || schema.items.type === "array") return "array schema needs a scalar items schema";
    const ie = checkSchema(schema.items);
    if (ie) return `array items: ${ie}`;
    if (schema.maxItems !== undefined && (!Number.isInteger(schema.maxItems) || schema.maxItems < 1 || schema.maxItems > MAX_ARRAY_ITEMS)) return `array maxItems must be 1..${MAX_ARRAY_ITEMS}`;
    return null;
  }
  return "unknown schema type";
}

const MAX_ARRAY_ITEMS = 200;
const DEFAULT_ARRAY_ITEMS = 50;

/**
 * Apply a schema to a value: `{ok, value}`. Scalars: the value itself when it passes. Arrays (1.1.3):
 * an array LONGER than maxItems is dropped whole (never truncated, §12.3; no `_truncated` flag is
 * sent); otherwise each item that fails the item schema is dropped, and an array left empty is
 * absent (`ok:false`).
 */
export function applySchema(schema, value) {
  if (schema && schema.type === "array") {
    if (!Array.isArray(value)) return { ok: false, value: undefined };
    const max = Number.isInteger(schema.maxItems) ? Math.min(schema.maxItems, MAX_ARRAY_ITEMS) : DEFAULT_ARRAY_ITEMS;
    // Read the items ONCE into a plain copy (Codex cap113 r1 #6: an own `filter` override, or index
    // getters, could otherwise answer differently from what is validated); the copy is what leaves.
    const copy = plainItems(value, max);
    if (copy === null) return { ok: false, value: undefined };
    const kept = [];
    for (let i = 0; i < copy.length; i++) if (valuePasses(schema.items, copy[i])) kept.push(copy[i]);
    return kept.length ? { ok: true, value: kept } : { ok: false, value: undefined };
  }
  return valuePasses(schema, value) ? { ok: true, value } : { ok: false, value: undefined };
}

/** True when `value` passes `schema`. */
export function valuePasses(schema, value) {
  if (!schema) return false;
  if (Array.isArray(schema.enum)) return schema.enum.includes(value);
  switch (schema.type) {
    case "string":
      return typeof value === "string" && value.length >= 1 && value.length <= schema.maxLength &&
        schema.pattern.test(value) && (schema.allowDigitRuns === true || !DIGIT_RUN_RE.test(value)) && !value.includes("@");
    case "number":
    case "integer":
      if (typeof value !== "number" || !Number.isFinite(value)) return false;
      if (schema.type === "integer" && !Number.isInteger(value)) return false;
      if (typeof schema.min === "number" && value < schema.min) return false;
      if (typeof schema.max === "number" && value > schema.max) return false;
      return true;
    case "boolean":
      return typeof value === "boolean";
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------------------------
// Path templates (§6, §12.3). Syntax: literal segments, `:name` = exactly one segment,
// a final `*` = any remainder. Output is the template text itself.

export function compileTemplate(template) {
  if (typeof template !== "string" || !template.startsWith("/")) throw new Error(`path template must start with "/": ${String(template)}`);
  const segs = template.split("/").filter(Boolean);
  segs.forEach((s, i) => {
    if (s === "*" && i !== segs.length - 1) throw new Error(`"*" only as the last segment: ${template}`);
    if (s !== "*" && !s.startsWith(":") && !/^[A-Za-z0-9._~-]+$/.test(s)) throw new Error(`bad literal segment "${s}" in ${template}`);
  });
  const literals = segs.filter((s) => s !== "*" && !s.startsWith(":")).length;
  // Literal segments compare against the CANONICAL (lower-cased) path, so compare lower-cased.
  const cmp = segs.map((s) => (s === "*" || s.startsWith(":") ? s : s.toLowerCase()));
  return { template: segs.length ? "/" + segs.join("/") : "/", segs, cmp, literals, rest: segs[segs.length - 1] === "*" };
}

const MAX_DECODES = 3;

/**
 * The ONE canonical form of a path (1.1.2), read by BOTH the no-send check and the templating.
 * The SEGMENT STRUCTURE comes from the raw path only (`\` counts as `/`): split first, then each
 * segment is percent-decoded until stable (at most 3 passes) and lower-cased; empty and `.`
 * segments are dropped and a RAW `..` removes the previous segment. Decoding never creates
 * structure: a segment that decodes to something holding `/` or `\`, or to `.` / `..`, makes the
 * whole path UNREADABLE, as do a segment that does not decode, one still holding `%` after 3
 * passes, and a control character. Returns null for UNREADABLE; callers treat it as no-send
 * (refused) and as unmatched (never sent as itself).
 * @returns {string|null}
 */
export function canonicalPath(pathname) {
  if (typeof pathname !== "string") return null;
  const out = [];
  for (const raw of pathname.replace(/\\/g, "/").split("/")) {
    if (raw === "" || raw === ".") continue;
    if (raw === "..") { out.pop(); continue; }
    let seg = raw;
    for (let i = 0; i < MAX_DECODES && seg.includes("%"); i++) {
      try { seg = decodeURIComponent(seg); } catch { return null; }
    }
    if (seg.includes("%") || seg.includes("/") || seg.includes("\\") || seg === "." || seg === "..") return null;
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001f\u007f]/.test(seg)) return null;
    out.push(seg.toLowerCase());
  }
  return "/" + out.join("/");
}

/** The template a pathname matches (most literal segments wins), or null (also when UNREADABLE). */
export function matchTemplate(compiled, pathname) {
  return matchCanonical(compiled, canonicalPath(typeof pathname === "string" ? pathname : ""));
}

/** Same as matchTemplate, for a path that is ALREADY canonical (computed once by the caller). */
function matchCanonical(compiled, canon) {
  if (canon === null) return null;
  const parts = canon.split("/").filter(Boolean);
  let best = null;
  for (const t of compiled) {
    const fixed = t.rest ? t.segs.length - 1 : t.segs.length;
    if (t.rest ? parts.length < fixed : parts.length !== fixed) continue;
    let ok = true;
    for (let i = 0; i < fixed; i++) {
      const s = t.cmp[i];
      if (s.startsWith(":")) { if (!parts[i]) { ok = false; break; } continue; }
      if (s !== parts[i]) { ok = false; break; }
    }
    if (!ok) continue;
    if (!best || t.literals > best.literals || (t.literals === best.literals && !t.rest && best.rest)) best = t;
  }
  return best;
}

export const UNMATCHED_PATH = "/:unmatched";

export function templatePath(ctx, pathname) {
  const m = matchTemplate(ctx.templates, pathname);
  return m ? m.template : UNMATCHED_PATH;
}

/** One canonicalisation, both judgements: `{noSend, template}` (template null = unmatched).
 *  An UNREADABLE path is noSend (fail closed: refused, never sent) and unmatched. */
export function judgePath(ctx, pathname) {
  const canon = canonicalPath(typeof pathname === "string" ? pathname : "");
  if (canon === null) return { noSend: true, template: null };
  const m = matchCanonical(ctx.templates, canon);
  return { noSend: matchCanonical(ctx.noSend, canon) !== null, template: m ? m.template : null };
}

/** True on a no-send path, and on an UNREADABLE one (fail closed: it is refused, never sent). */
export function isNoSendPath(ctx, pathname) {
  return judgePath(ctx, pathname).noSend;
}

// ---------------------------------------------------------------------------------------------
// Config → context. Throws on an invalid config (callers turn the throw into a refusal).

/**
 * @param {object} cfg
 * @param {string} cfg.app            roster id
 * @param {string[]} cfg.pathTemplates every route the app serves, as templates ("/" is implicit)
 * @param {string[]} [cfg.noSendPaths] templates where nothing is ever sent
 * @param {Record<string, object>} [cfg.queryAllowlist] extra query key -> value schema
 * @param {Record<string, string[]>} [cfg.campaigns] registered values per CAMPAIGN_KEYS key
 * @param {Record<string, object>} [cfg.properties] event property -> value schema
 * @param {Record<string, object>} [cfg.personProperties] person property -> value schema
 * @param {string[]} [cfg.ownHosts] hosts treated as same-site for referrers
 * @param {boolean} [cfg.campaignIdPattern] true = `utm_campaign` values of the form
 *        `<app>-<yyyymmdd>-<n>` count as registered (§13.3). Default false (since 1.1.1).
 * @param {string[]} [cfg.referrerHosts] external referrer hosts this app registers, in addition to
 *        DEFAULT_REFERRER_HOSTS and the AI-engine hosts (1.1.3); any other external referrer is `other`
 * @param {boolean} [cfg.uaClass] true = user agent reduced to `$browser` family + `$device_type` (1.1.3)
 * @param {string[]} [cfg.exceptionMessages] registered `$exception` message literals (1.1.3); any
 *        other message leaves as UNREGISTERED_MESSAGE
 */
export function buildScrubContext(cfg) {
  if (!cfg || typeof cfg !== "object") throw new Error("config missing");
  if (!APP_RE.test(cfg.app ?? "")) throw new Error("app must be a roster id (lowercase, dashes)");
  const templates = ["/", ...(cfg.pathTemplates ?? [])].map(compileTemplate);
  const noSend = (cfg.noSendPaths ?? []).map(compileTemplate);
  const queryAllowlist = {};
  for (const [k, schema] of Object.entries(cfg.queryAllowlist ?? {})) {
    if (CLICK_ID_KEYS.includes(k) || CAMPAIGN_KEYS.includes(k) || MARKER_KEYS.includes(k) || k.startsWith("utm_")) throw new Error(`query key ${k} is handled by the module, not the allow-list`);
    const err = checkSchema(schema);
    if (err) throw new Error(`query key ${k}: ${err}`);
    queryAllowlist[k] = schema;
  }
  const campaigns = {};
  for (const [k, vals] of Object.entries(cfg.campaigns ?? {})) {
    if (!CAMPAIGN_KEYS.includes(k)) throw new Error(`campaigns key ${k} is not a campaign key`);
    if (!Array.isArray(vals)) throw new Error(`campaigns.${k} must be an array`);
    for (const v of vals) if (typeof v !== "string" || !SAFE_SLUG_RE.test(v) || DIGIT_RUN_RE.test(v)) throw new Error(`campaigns.${k} value not registrable: ${String(v)}`);
    campaigns[k] = new Set(vals);
  }
  const properties = {};
  for (const [k, schema] of Object.entries(cfg.properties ?? {})) {
    if (!/^[a-z][a-z0-9_]{0,63}$/.test(k)) throw new Error(`property name ${k} is not snake_case`);
    if (RESERVED_PROPS.includes(k) || isCampaignShapedName(k)) throw new Error(`property name ${k} is reserved (SDK-added, module-derived or campaign-shaped)`);
    const err = checkSchema(schema);
    if (err) throw new Error(`property ${k}: ${err}`);
    properties[k] = schema;
  }
  const personProperties = {};
  for (const [k, schema] of Object.entries(cfg.personProperties ?? {})) {
    if (!/^[a-z][a-z0-9_]{0,63}$/.test(k)) throw new Error(`person property name ${k} is not snake_case`);
    if (RESERVED_PROPS.includes(k) || isCampaignShapedName(k)) throw new Error(`person property name ${k} is reserved (SDK-added, module-derived or campaign-shaped)`);
    const err = checkSchema(schema);
    if (err) throw new Error(`person property ${k}: ${err}`);
    personProperties[k] = schema;
  }
  const ownHosts = new Set((cfg.ownHosts ?? []).map((h) => String(h).toLowerCase()));
  if (cfg.campaignIdPattern !== undefined && typeof cfg.campaignIdPattern !== "boolean") throw new Error("campaignIdPattern must be a boolean");
  const campaignIdPattern = cfg.campaignIdPattern === true;
  if (cfg.referrerHosts !== undefined && !Array.isArray(cfg.referrerHosts)) throw new Error("referrerHosts must be an array of hosts");
  const referrerHosts = [...DEFAULT_REFERRER_HOSTS, ...Object.keys(AI_ENGINE_HOSTS)];
  for (const h of cfg.referrerHosts ?? []) {
    const n = typeof h === "string" ? h.trim().toLowerCase().replace(/^www\./, "") : "";
    if (!REGISTRABLE_HOST_RE.test(n)) throw new Error(`referrerHosts value not a host: ${String(h).slice(0, 60)}`);
    referrerHosts.push(n);
  }
  if (cfg.uaClass !== undefined && typeof cfg.uaClass !== "boolean") throw new Error("uaClass must be a boolean");
  const exceptionMessages = checkExceptionMessages(cfg.exceptionMessages);
  return { app: cfg.app, templates, noSend, queryAllowlist, campaigns, properties, personProperties, ownHosts, campaignIdPattern, referrerHosts, uaClass: cfg.uaClass === true, exceptionMessages };
}

// ---------------------------------------------------------------------------------------------
// Visitor-controlled strings (1.1.3; portable rule 2, the third appearance of the class: change the
// shape, not patch the matcher). An EXTERNAL referrer leaves only as a REGISTERED host key (never
// the visitor's actual subdomain) or the literal `other`; the user agent, when the app opts into
// `uaClass: true`, leaves only as a browser family + device type.

/** Generic platforms every app registers as referrer hosts. A host matches a key when it EQUALS the
 *  key or ends with `.key` (one leading `www.` removed); what leaves is the KEY, so a personal
 *  subdomain (`kim.substack.com`) leaves as `substack.com`. */
export const DEFAULT_REFERRER_HOSTS = Object.freeze([
  "google.com", "bing.com", "duckduckgo.com", "yahoo.com", "ecosia.org", "search.brave.com", "yandex.com", "baidu.com",
  "t.co", "x.com", "twitter.com", "facebook.com", "instagram.com", "linkedin.com", "reddit.com", "youtube.com",
  "tiktok.com", "threads.net", "pinterest.com", "news.ycombinator.com", "github.com", "substack.com", "medium.com",
  "bsky.app", "mastodon.social",
]);
/** What an unregistered external referrer (host and URL) becomes. */
export const OTHER_REFERRER = "other";
const REGISTRABLE_HOST_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const REFERRING_DOMAIN_PROPS = Object.freeze(["$referring_domain", "$initial_referring_domain", "$session_entry_referring_domain"]);

/** The registered key for an external host, or null. */
export function referrerHostKey(ctx, host) {
  if (typeof host !== "string") return null;
  const h = host.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "").replace(/^www\./, "");
  if (!REGISTRABLE_HOST_RE.test(h)) return null;
  let best = null;
  for (const k of ctx.referrerHosts ?? DEFAULT_REFERRER_HOSTS) {
    if ((h === k || h.endsWith(`.${k}`)) && (!best || k.length > best.length)) best = k;
  }
  return best;
}

/** posthog-js 1.457.11 browser families kept under `uaClass: true`; anything else is `Other`. */
export const UA_BROWSER_FAMILIES = Object.freeze([
  "Chrome", "Chrome iOS", "Safari", "Mobile Safari", "Firefox", "Firefox iOS", "Microsoft Edge", "Opera", "Opera Mini",
  "Samsung Internet", "Android Mobile", "Facebook Mobile", "Internet Explorer", "UC Browser", "Yandex", "Brave", "Other",
]);
export const UA_DEVICE_TYPES = Object.freeze(["Mobile", "Tablet", "Desktop", "Console", "Wearable"]);
/** Dropped under `uaClass: true`. */
const UA_DETAIL_PROPS = Object.freeze(["$raw_user_agent", "$browser_version", "$os", "$os_name", "$os_version", "$device", "$browser_type"]);

// ---------------------------------------------------------------------------------------------
// source_class — INLINED from skylark-site src/lib/cc-ai-engines.mjs (the ONE AI-engine host list and
// the ONE `source_class` rule, standard §8 / §14.1). Inlined, not imported, so scrub.mjs still imports
// nothing (raw-capture lanes vendor it alone). Drift-tested: skylark-site
// src/lib/__tests__/analytics-capture-v113.test.ts compares the host table and the rule's output.

export const AI_ENGINE_IDS = Object.freeze(["chatgpt", "perplexity", "claude", "gemini", "copilot", "you", "deepseek", "grok", "meta_ai", "phind"]);
export const AI_ENGINE_HOSTS = Object.freeze({
  "chatgpt.com": "chatgpt", "chat.openai.com": "chatgpt", "perplexity.ai": "perplexity", "claude.ai": "claude",
  "gemini.google.com": "gemini", "copilot.microsoft.com": "copilot", "you.com": "you", "chat.deepseek.com": "deepseek",
  "grok.com": "grok", "meta.ai": "meta_ai", "phind.com": "phind",
});
const REELS_PLATFORMS = Object.freeze(["instagram", "youtube", "tiktok", "facebook", "threads"]);
const PAID_MEDIUMS = Object.freeze(["cpc", "ppc", "paid", "paid_social", "paid-social", "paidsocial", "display", "cpm", "cpv"]);
const EMAIL_MEDIUMS = Object.freeze(["email", "e-mail", "newsletter"]);
export const SOURCE_CLASSES = Object.freeze([
  "paid", "email", "share", ...REELS_PLATFORMS.map((p) => `reels/${p}`), ...AI_ENGINE_IDS.map((e) => `ai_${e}`), "organic", "direct",
]);

function aiNormHost(input) {
  if (typeof input !== "string") return null;
  let s = input.trim().toLowerCase();
  if (!s) return null;
  if (s.includes("/")) {
    try { s = new URL(s.includes("//") ? s : `https://${s}`).hostname; } catch { return null; }
  }
  s = s.replace(/:\d+$/, "").replace(/\.$/, "").replace(/^www\./, "");
  return REGISTRABLE_HOST_RE.test(s) ? s : null;
}

export function aiEngineForHost(host) {
  const h = aiNormHost(host);
  if (!h) return null;
  if (Object.prototype.hasOwnProperty.call(AI_ENGINE_HOSTS, h)) return AI_ENGINE_HOSTS[h];
  for (const key of Object.keys(AI_ENGINE_HOSTS)) if (h.endsWith(`.${key}`)) return AI_ENGINE_HOSTS[key];
  return null;
}

const lowerOrNull = (v) => (typeof v === "string" && v.trim() ? v.trim().toLowerCase() : null);

/** The §8 `source_class` (same precedence as cc-ai-engines.mjs). Output is always in SOURCE_CLASSES. */
export function sourceClass(input) {
  const { referrerHost, utmSource, utmMedium, isShareArrival, isPaid } = input && typeof input === "object" ? input : {};
  const src = lowerOrNull(utmSource);
  const med = lowerOrNull(utmMedium);
  if (isPaid === true || (med && PAID_MEDIUMS.includes(med))) return "paid";
  if (med && EMAIL_MEDIUMS.includes(med)) return "email";
  if (isShareArrival === true) return "share";
  if (src && REELS_PLATFORMS.includes(src)) return `reels/${src}`;
  if (src) {
    if (src.startsWith("ai_") && AI_ENGINE_IDS.includes(src.slice(3))) return src;
    const fromTag = REGISTRABLE_HOST_RE.test(src) ? aiEngineForHost(src) : null;
    if (fromTag) return `ai_${fromTag}`;
  }
  const fromRef = aiEngineForHost(referrerHost);
  if (fromRef) return `ai_${fromRef}`;
  if (src || aiNormHost(referrerHost)) return "organic";
  return "direct";
}

// ---------------------------------------------------------------------------------------------
// `$exception` (1.1.3; standard §12.7 "message templates only, stack frames without query strings,
// no request bodies or URLs with values", §12.18 a named owner). Pure; no I/O.

/** A lane slug naming who resolves the issue (§12.18). */
export const EXCEPTION_OWNER_RE = /^[a-z][a-z0-9-]{1,40}$/;
export const EXCEPTION_LEVELS = Object.freeze(["fatal", "error", "warning", "info", "debug"]);
export const EXCEPTION_PLATFORMS = Object.freeze(["web:javascript", "node:javascript", "custom"]);
const EXCEPTION_MECHANISMS = Object.freeze(["generic", "onerror", "onunhandledrejection"]);
const MAX_FRAMES = 50;
const MAX_EXCEPTIONS = 5;

/** What a message that is not a REGISTERED literal becomes (CLAIM LESS after Codex cap113 r1: a
 *  matcher that templated free text left names, path tails and escaped quotes behind, the fourth
 *  appearance of the visitor-controlled-string class; so the message is now a registered constant
 *  or this placeholder, never a transformed string). */
export const UNREGISTERED_MESSAGE = "<unregistered message>";
/** Error types that may leave; any other `name` (code can set it to anything) leaves as `Error`. */
export const EXCEPTION_TYPES = Object.freeze([
  "Error", "TypeError", "RangeError", "ReferenceError", "SyntaxError", "URIError", "EvalError", "AggregateError",
  "DOMException", "AbortError", "TimeoutError", "NetworkError", "NotFoundError", "NotAllowedError", "SecurityError",
  "QuotaExceededError", "InvalidStateError", "ChunkLoadError", "NonError",
]);
const MAX_REGISTERED_MESSAGES = 200;
const FUNCTION_RE = /^[A-Za-z_$][A-Za-z0-9_$.<>]{0,99}$/;
/** A registered message: letters, spaces and light punctuation only (Codex cap113 r2 #5: no digits,
 *  `/`, `?`, `=`, `:`, `@` or control characters, so no path, query, id or email can be registered). */
const REGISTRABLE_MESSAGE_RE = /^[A-Za-z][A-Za-z ,.'()!-]{0,199}$/;

/** Copy an array's items into a plain array, reading each index ONCE (no `slice`, no iterator, no
 *  species): what is validated is what is kept (Codex cap113 r2 #5-#7, #9). null when the length is
 *  not a sane integer or exceeds `max`. */
export function plainItems(arr, max = Infinity) {
  const n = arr.length;
  if (!Number.isInteger(n) || n < 0 || n > max) return null;
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = arr[i];
  return out;
}

/** Validate an app's registered exception messages (lane-written literals). Throws on a bad one. */
export function checkExceptionMessages(list) {
  if (list === undefined) return [];
  const items = Array.isArray(list) ? plainItems(list, MAX_REGISTERED_MESSAGES) : null;
  if (!items) throw new Error(`exceptionMessages must be an array of at most ${MAX_REGISTERED_MESSAGES} literals`);
  for (const m of items) {
    if (typeof m !== "string" || !REGISTRABLE_MESSAGE_RE.test(m)) throw new Error(`exceptionMessages value not registrable: ${String(m).slice(0, 40)}`);
  }
  return items;
}

/** The message that leaves: the registered literal it EQUALS, else UNREGISTERED_MESSAGE. */
export function exceptionMessageValue(message, registered) {
  const reg = Array.isArray(registered) ? registered : [];
  return typeof message === "string" && reg.includes(message) ? message : UNREGISTERED_MESSAGE;
}

/**
 * One frame: function name, line, column, platform, in_app. NO FILE NAME (SMALLEST CONTRACT after
 * Codex cap113 r2 #1, the second appearance of "a frame's file carries URL / path data": r1 found
 * hosts and user directories, r2 found URL authorities, page tokens ending `.js` and fake `node:`
 * paths in the basename rule). Every field is read ONCE.
 */
function exceptionFrame(f, platformDefault) {
  if (!f || typeof f !== "object") return null;
  const rawFile = typeof f.filename === "string" ? f.filename : f.abs_path;
  const rawFn = f.function; const rawPlatform = f.platform; const ln = f.lineno; const col = f.colno; const inApp = f.in_app;
  const fn = typeof rawFn === "string" && FUNCTION_RE.test(rawFn) && !DIGIT_RUN_RE.test(rawFn) ? rawFn : "?";
  const out = { platform: EXCEPTION_PLATFORMS.includes(rawPlatform) ? rawPlatform : platformDefault, function: fn };
  if (Number.isInteger(ln) && ln >= 0 && ln < 1e7) out.lineno = ln;
  if (Number.isInteger(col) && col >= 0 && col < 1e7) out.colno = col;
  out.in_app = typeof inApp === "boolean" ? inApp : !(typeof rawFile === "string" && rawFile.startsWith("node:"));
  return out;
}

/** V8 (`at fn (file:l:c)`, `at file:l:c`) and Firefox/Safari (`fn@file:l:c`) stack lines -> frames,
 *  OLDEST first (the throwing frame last). A stack with any V8 line is parsed as V8 only; every line
 *  of the message itself is skipped in both forms. */
function parseStack(stack, platform, message) {
  if (typeof stack !== "string") return [];
  const lines = stack.split(/\r\n|\r|\n/);
  const v8 = lines.some((l) => /^\s+at /.test(l));
  const messageLines = new Set(typeof message === "string" ? message.split(/\r\n|\r|\n/).map((l) => l.trim()).filter(Boolean) : []);
  const frames = [];
  for (const line of lines) {
    let m; let fn; let file; let ln; let col;
    if (messageLines.has(line.trim())) continue;
    if (v8) {
      m = line.match(/^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?\s*$/);
      if (!m) continue;
      [, fn, file, ln, col] = m;
    } else {
      m = line.match(/^\s*([^@\s]*)@(.+?):(\d+):(\d+)\s*$/);
      if (!m) continue;
      [, fn, file, ln, col] = m;
    }
    const fr = exceptionFrame({ function: fn || undefined, filename: file, lineno: Number(ln), colno: Number(col) }, platform);
    if (fr) frames.push(fr);
    if (frames.length >= MAX_FRAMES) break;
  }
  return frames.reverse();
}

/**
 * `$exception_list` for one thrown value (PostHog's list shape: type, value, mechanism, raw
 * stacktrace frames). `messages` = the app's registered literals; any other message (and every
 * non-Error throw) leaves as UNREGISTERED_MESSAGE. A non-Error throw is never stringified.
 */
export function buildExceptionList(err, { platform = "web:javascript", handled = true, mechanism = "generic", messages = [] } = {}) {
  const plat = EXCEPTION_PLATFORMS.includes(platform) ? platform : "web:javascript";
  const isErr = err !== null && typeof err === "object" && typeof err.message === "string" && typeof err.stack !== "undefined";
  const type = isErr ? (EXCEPTION_TYPES.includes(err.name) ? err.name : "Error") : "NonError";
  return [{
    type, value: isErr ? exceptionMessageValue(err.message, messages) : UNREGISTERED_MESSAGE,
    mechanism: { handled: handled !== false, synthetic: false, type: EXCEPTION_MECHANISMS.includes(mechanism) ? mechanism : "generic" },
    stacktrace: { type: "raw", frames: isErr ? parseStack(err.stack, plat, err.message) : [] },
  }];
}

/** Rebuild ANY `$exception_list` (the SDK's or a caller's) from allowed fields only; null if unusable.
 *  `messages` = the app's registered literals (a value not among them leaves as the placeholder). */
export function scrubExceptionList(list, messages = []) {
  if (!Array.isArray(list)) return null;
  const items = plainItems(list, 1000);
  if (!items || items.length === 0) return null;
  const out = [];
  // Every field is read ONCE into a local before it is checked and copied (Codex cap113 r2 #6).
  for (const e of items.slice(0, MAX_EXCEPTIONS)) {
    if (!e || typeof e !== "object") continue;
    const type = e.type; const value = e.value; const mech = e.mechanism; const st = e.stacktrace;
    const m = mech && typeof mech === "object" ? { handled: mech.handled, synthetic: mech.synthetic, type: mech.type } : {};
    const fr = st && typeof st === "object" ? st.frames : undefined;
    const rawFrames = Array.isArray(fr) ? (plainItems(fr, 10000) ?? []).slice(-MAX_FRAMES) : [];
    out.push({
      type: EXCEPTION_TYPES.includes(type) ? type : "Error",
      value: exceptionMessageValue(value, messages),
      mechanism: { handled: m.handled !== false, synthetic: m.synthetic === true, type: EXCEPTION_MECHANISMS.includes(m.type) ? m.type : "generic" },
      stacktrace: { type: "raw", frames: rawFrames.map((f) => exceptionFrame(f, "web:javascript")).filter(Boolean) },
    });
  }
  return out.length ? out : null;
}

/** The raw-capture helper (no SDK: dreamflyer, urban-beaver): the `$exception` event's own
 *  properties. The app adds its required properties and sends it through its scrub as usual.
 *  Pass the SAME `messages` the app registers as `exceptionMessages` in its scrub config.
 *  Returns null when `owner` is not a lane slug. */
export function exceptionProperties(err, { owner, platform = "web:javascript", level = "error", handled = true, messages = [] } = {}) {
  if (typeof owner !== "string" || !EXCEPTION_OWNER_RE.test(owner)) return null;
  return {
    $exception_list: buildExceptionList(err, { platform, handled, messages }),
    $exception_level: EXCEPTION_LEVELS.includes(level) ? level : "error",
    exception_owner: owner,
  };
}

// ---------------------------------------------------------------------------------------------
// Campaign values (§13.3).

/** @returns {string|null} the value when registered, else null (caller marks utm_unregistered). */
export function campaignValue(ctx, key, value) {
  if (typeof value !== "string" || value.length === 0) return null;
  const v = value.trim().toLowerCase();
  const reg = ctx.campaigns[key];
  if (reg && reg.has(v)) return v;
  // The campaign-id form applies only when the app registers it (1.1.1): an app with no campaign
  // list and no `campaignIdPattern: true` registers NO campaign value at all.
  // Literal regex on the remainder after a prefix check (1.1.3: no RegExp built from a variable).
  if (key === "utm_campaign" && ctx.campaignIdPattern === true && v.startsWith(`${ctx.app}-`) && CAMPAIGN_ID_REST_RE.test(v.slice(ctx.app.length + 1))) return v;
  return null;
}

/** URL properties that carry the PREVIOUS page (a referrer). A same-site referrer passes the path
 *  templates like `$current_url`; with no matching template, or on a no-send path, it is reduced
 *  to its origin (§6; 1.1.1). */
export const REFERRER_URL_PROPS = Object.freeze(["$referrer", "$initial_referrer", "$session_entry_referrer"]);

// ---------------------------------------------------------------------------------------------
// URLs.

/**
 * Scrub one URL. Same-site: origin + template + allowed query, no fragment. External (1.1.3): the
 * REGISTERED host key as `https://<key>/`, else the literal `other`.
 * With `{referrer: true}`, a same-site URL whose path matches no template, or is a no-send path,
 * is reduced to origin + "/" (no path, no query).
 * @returns {{url: string|null, path: string|null, external: boolean, noSend: boolean, hasClickId: boolean, unregistered: boolean}}
 */
export function scrubUrl(ctx, raw, selfHost, { referrer = false } = {}) {
  const out = { url: null, path: null, external: false, noSend: false, hasClickId: false, unregistered: false };
  if (typeof raw !== "string" || raw.length === 0 || raw === "$direct") return out;
  let u;
  try { u = new URL(raw, selfHost ? `https://${selfHost}` : undefined); } catch { return out; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return out;
  const host = u.host.toLowerCase();
  if (!HOST_RE.test(host)) return out;
  const same = (selfHost && host === String(selfHost).toLowerCase()) || ctx.ownHosts.has(host);
  if (!same) {
    // 1.1.3: an external URL leaves as a REGISTERED host key or the literal `other`, never the
    // visitor's own host (a personal blog, a private subdomain).
    out.external = true;
    const key = referrerHostKey(ctx, u.hostname);
    out.url = key ? `https://${key}/` : OTHER_REFERRER;
    out.hostKey = key;
    out.rawHost = u.hostname.toLowerCase();
    return out;
  }
  const judged = judgePath(ctx, u.pathname);
  out.noSend = judged.noSend;
  const path = judged.template ?? UNMATCHED_PATH;
  if (referrer && (out.noSend || judged.template === null)) {
    out.url = `${u.protocol}//${host}/`;
    return out;
  }
  out.path = path;
  const q = new URLSearchParams();
  for (const [k, v] of u.searchParams) {
    if (CLICK_ID_KEYS.includes(k)) { out.hasClickId = true; continue; }
    if (MARKER_KEYS.includes(k)) continue;
    if (CAMPAIGN_KEYS.includes(k)) {
      const ok = campaignValue(ctx, k, v);
      if (ok === null) { out.unregistered = true; continue; }
      q.append(k, ok);
      continue;
    }
    const schema = ctx.queryAllowlist[k];
    if (schema && valuePasses(schema, v)) q.append(k, v);
  }
  const qs = q.toString();
  out.url = `${u.protocol}//${host}${path}${qs ? `?${qs}` : ""}`;
  return out;
}

// ---------------------------------------------------------------------------------------------
// Properties.

/** posthog SDK builtins kept as-is when their value is a scalar that passes the generic check.
 *  Pinned to the SDK versions in README.md; a new builtin is dropped until it is added here. */
export const BUILTIN_PASS = Object.freeze([
  "token", "distinct_id", "$device_id", "$user_id", "$anon_distinct_id", "$session_id", "$window_id", "$pageview_id",
  "$insert_id", "$time", "$sent_at", "$lib", "$lib_version", "$lib_version__major", "$lib_version__minor", "$lib_version__patch", "$lib_custom_api_host", "$lib_rate_limit_remaining_tokens",
  "$os", "$os_name", "$os_version", "$browser", "$browser_version", "$browser_language", "$browser_language_prefix",
  "$device", "$device_type", "$screen_height", "$screen_width", "$viewport_height", "$viewport_width",
  "$timezone", "$timezone_offset", "$raw_user_agent", "$is_identified", "$process_person_profile",
  "$configured_session_timeout_ms", "$session_entry_host", "$recording_status", "$replay_script_config",
  "$geoip_disable", "$prev_pageview_duration", "$prev_pageview_last_scroll", "$prev_pageview_last_scroll_percentage",
  "$prev_pageview_max_scroll", "$prev_pageview_max_scroll_percentage", "$prev_pageview_last_content", "$prev_pageview_last_content_percentage",
  "$prev_pageview_max_content", "$prev_pageview_max_content_percentage", "$prev_pageview_id",
  "$dead_clicks_enabled_server_side", "$web_vitals_enabled_server_side", "$exception_capture_enabled_server_side",
  "$autocapture_disabled_server_side", "$console_log_recording_enabled_server_side", "$session_recording_canvas_recording",
  "$feature_flag_request_id", "$had_persisted_distinct_id", "$is_first_pageview", "$sdk_debug_retry_queue_size",
  "$groups", "$set_once_initial", "$cookieless_mode", "$opt_in", "$referrer_source",
  "$browser_type", "$timezone_fallback", "$session_entry_referring_domain",
]);

/** Builtins that carry a URL or path and are re-written through the template + query rules. */
export const URL_PROPS = Object.freeze(["$current_url", "$referrer", "$initial_current_url", "$initial_referrer", "$session_entry_url", "$session_entry_referrer", "$prev_pageview_url", "$external_click_url"]);
export const PATH_PROPS = Object.freeze(["$pathname", "$initial_pathname", "$session_entry_pathname", "$prev_pageview_pathname"]);
export const HOST_PROPS = Object.freeze(["$host", "$referring_domain", "$initial_referring_domain", "$initial_host", "$session_entry_referring_domain", "$session_entry_host"]);

/** The required properties (§2), stamped on every event from trusted module state. */
export const REQUIRED_KEYS = Object.freeze(["app", "env", "platform", "app_version", "ota_update_id", "site_area", "is_internal", "is_synthetic"]);

export const DERIVED_KEYS = Object.freeze(["has_click_id", "utm_unregistered", "has_campaign", "source_class"]);

/** Names an app may not register: SDK-added (`title` is posthog-js's pageview copy of
 *  document.title), module-derived, or identity fields the module owns. `exception_owner` is set
 *  only by the module's `$exception` helpers (1.1.3), so a caller's `capture()` cannot set it. */
export const RESERVED_PROPS = Object.freeze(["title", "token", "distinct_id", "has_click_id", "utm_unregistered", "has_campaign", "source_class", "exception_owner", "exception_nonce", ...["app", "env", "platform", "app_version", "ota_update_id", "site_area", "is_internal", "is_synthetic"]]);

const CALLER_URL_KEYS = Object.freeze(["$current_url", "$pathname", "$referrer"]);

/** Campaign values travel only through the §13.3 rule, so no app property may be named like one
 *  (`utm_*`, `ref`, `src`) or like a click id. A stated name rule, not a value matcher. */
export function isCampaignShapedName(k) {
  return k.startsWith("utm_") || CAMPAIGN_KEYS.includes(k) || CLICK_ID_KEYS.includes(k);
}

/** Strip what a CALLER may never set on an event: `$` keys, identity fields, required and
 *  derived properties (all set by the module or the SDK). */
export function callerProps(props) {
  const out = {};
  for (const [k, v] of Object.entries(props ?? {})) {
    // A caller may pass the three URL builtins (a server-side page view needs them); they are
    // templated by the scrub like any SDK-added URL. Every other `$` key is the SDK's.
    if ((k.startsWith("$") && !CALLER_URL_KEYS.includes(k)) || RESERVED_PROPS.includes(k)) continue;
    out[k] = v;
  }
  return out;
}

function genericBuiltinOk(v) {
  if (v === null || typeof v === "boolean") return true;
  if (typeof v === "number") return Number.isFinite(v);
  if (typeof v === "string") return v.length <= 512 && !v.includes("@");
  return false;
}

function campaignPropKey(k) {
  const bare = k.startsWith("$initial_") ? k.slice("$initial_".length) : k.startsWith("$session_entry_") ? k.slice("$session_entry_".length) : k;
  return { bare, prefix: k.slice(0, k.length - bare.length) };
}

/**
 * Scrub a property bag. `kind` = "event" | "person".
 * @returns {{props: object, hasClickId: boolean, unregistered: boolean, noSend: boolean, dropped: string[]}}
 */
export function scrubProperties(ctx, props, { kind = "event", selfHost = null } = {}) {
  const out = {};
  const dropped = [];
  let hasClickId = false;
  let unregistered = false;
  let noSend = false;
  const appSchemas = kind === "person" ? ctx.personProperties : ctx.properties;
  // source_class (1.1.3): an ARRIVAL's class, derived from this event's own `$referrer` (external or
  // `$direct`) and campaign values; output is always a member of SOURCE_CLASSES.
  let referrerSeen = false;
  let externalReferrerHost = null;
  let sameSiteReferrer = false;
  for (const [k, v] of Object.entries(props ?? {})) {
    if (k.startsWith("$exception")) {
      // §12.7: only the module-rebuilt list and the level leave; every other `$exception*` key
      // (raw message, raw stack, person URL, source URL) is dropped. Person bags never carry them.
      if (kind === "event" && k === "$exception_list") {
        const l = scrubExceptionList(v, ctx.exceptionMessages);
        if (l) out[k] = l; else dropped.push(k);
      } else if (kind === "event" && k === "$exception_level" && EXCEPTION_LEVELS.includes(v)) out[k] = v;
      else dropped.push(k);
      continue;
    }
    if (k === "exception_owner") {
      if (kind === "event" && typeof v === "string" && EXCEPTION_OWNER_RE.test(v)) out[k] = v; else dropped.push(k);
      continue;
    }
    if (ctx.uaClass && kind === "event") {
      if (UA_DETAIL_PROPS.includes(k)) { dropped.push(k); continue; }
      if (k === "$browser") { out[k] = UA_BROWSER_FAMILIES.includes(v) ? v : "Other"; continue; }
      if (k === "$device_type") { if (UA_DEVICE_TYPES.includes(v)) out[k] = v; else dropped.push(k); continue; }
    }
    if (REFERRING_DOMAIN_PROPS.includes(k)) {
      if (v === "$direct") { out[k] = v; continue; }
      const h = typeof v === "string" ? v.trim().toLowerCase() : "";
      if (!HOST_RE.test(h)) { dropped.push(k); continue; }
      if ((selfHost && h === String(selfHost).toLowerCase()) || ctx.ownHosts.has(h)) { out[k] = h; continue; }
      out[k] = referrerHostKey(ctx, h) ?? OTHER_REFERRER;
      continue;
    }
    if (REQUIRED_KEYS.includes(k)) {
      if (kind === "person") { dropped.push(k); continue; } // labels live on EVENTS (§4: readers filter the event property)
      out[k] = v; continue; // re-stamped from module state by every caller
    }
    if (DERIVED_KEYS.includes(k)) { dropped.push(k); continue; } // only the module derives these
    if (k === "$title" || k === "title" || k === "$ip" || k === "$elements" || k === "$elements_chain" || k === "$el_text") { dropped.push(k); continue; }
    if ((k === "$set" || k === "$set_once") && kind === "event" && v && typeof v === "object" && !Array.isArray(v)) {
      // posthog-js puts setPersonProperties/identify updates INSIDE properties: scrub as person props.
      out[k] = scrubProperties(ctx, v, { kind: "person", selfHost }).props;
      continue;
    }
    const { bare, prefix } = campaignPropKey(k);
    if (CLICK_ID_KEYS.includes(bare)) { hasClickId = hasClickId || (v !== null && v !== undefined && v !== ""); dropped.push(k); continue; }
    if (CAMPAIGN_KEYS.includes(bare) && (prefix === "" || prefix === "$initial_" || prefix === "$session_entry_")) {
      if (v === null || v === undefined) { out[k] = null; continue; }
      const ok = campaignValue(ctx, bare, v);
      if (ok === null) { unregistered = true; dropped.push(k); continue; }
      out[k] = ok;
      continue;
    }
    if (URL_PROPS.includes(k)) {
      if (v === "$direct" || v === null) { if (k === "$referrer" && v === "$direct") referrerSeen = true; out[k] = v; continue; }
      const s = scrubUrl(ctx, v, selfHost, { referrer: REFERRER_URL_PROPS.includes(k) });
      if (s.url === null) { dropped.push(k); continue; }
      if (k === "$referrer") { referrerSeen = true; if (s.external) externalReferrerHost = s.rawHost; else sameSiteReferrer = true; }
      // 1.1.2: only the EVENT's own location refuses the event; any other URL property naming a
      // no-send page (session entry, initial, previous pageview, click, and an SDK person bag's
      // unprefixed `$current_url`) is dropped, never templated. Referrers already reduced to the origin.
      if (s.noSend && kind === "event" && k === "$current_url") noSend = true;
      else if (s.noSend && !REFERRER_URL_PROPS.includes(k)) { dropped.push(k); continue; }
      hasClickId = hasClickId || (k === "$current_url" && s.hasClickId);
      unregistered = unregistered || (k === "$current_url" && s.unregistered);
      out[k] = s.url;
      continue;
    }
    if (PATH_PROPS.includes(k)) {
      if (typeof v !== "string") { dropped.push(k); continue; }
      const j = judgePath(ctx, v);
      if (j.noSend) {
        if (kind === "event" && k === "$pathname") noSend = true;
        else { dropped.push(k); continue; } // 1.1.2: never the template of a no-send page
      }
      out[k] = j.template ?? UNMATCHED_PATH;
      continue;
    }
    if (HOST_PROPS.includes(k)) {
      if (v === "$direct" || (typeof v === "string" && HOST_RE.test(v.toLowerCase()))) out[k] = v;
      else dropped.push(k);
      continue;
    }
    if (BUILTIN_PASS.includes(k)) {
      // Person bags never take SDK transport builtins (`token`, `distinct_id`, …): a person
      // property leaves only if the app registered it, or it is a templated `$initial_*` /
      // `$session_entry_*` URL, path, host or registered-campaign field handled above.
      if (kind === "person") { dropped.push(k); continue; }
      if (genericBuiltinOk(v)) out[k] = v; else dropped.push(k);
      continue;
    }
    const schema = appSchemas[k];
    if (schema) { const r = applySchema(schema, v); if (r.ok) { out[k] = r.value; continue; } }
    dropped.push(k);
  }
  // §12.7 "no URLs with values" on `$exception`. SMALLEST CONTRACT after Codex cap113 r2 #2 (second
  // appearance of "a URL value rides on an exception": r1 top-level query values, r2 person bags):
  // an event carrying `$exception_list` carries NO URL, path, host or referrer property, no
  // person bag and no source_class at all.
  if (kind === "event" && Object.prototype.hasOwnProperty.call(props ?? {}, "$exception_list")) {
    for (const key of Object.keys(out)) {
      if (URL_PROPS.includes(key) || PATH_PROPS.includes(key) || HOST_PROPS.includes(key) || REFERRING_DOMAIN_PROPS.includes(key) || key === "$set" || key === "$set_once") delete out[key];
    }
    return { props: out, hasClickId, unregistered, noSend, dropped };
  }
  if (kind === "event" && referrerSeen && !sameSiteReferrer) {
    const p = props ?? {};
    out.source_class = sourceClass({ referrerHost: externalReferrerHost, utmSource: p.utm_source, utmMedium: p.utm_medium, isPaid: hasClickId });
  }
  return { props: out, hasClickId, unregistered, noSend, dropped };
}

/** Event names: `object_verb` snake_case, or a PostHog `$` builtin. */
export const EVENT_NAME_RE = /^(\$[a-z][a-z_]{1,40}|[a-z][a-z0-9_]{1,63})$/;

/** distinct ids: `<app>:<kind>:<id>` (§4, §12.10) — no email, no free text. */
export function distinctIdPasses(app, id) {
  if (typeof id !== "string" || id.length > 200 || id.includes("@")) return false;
  if (typeof app !== "string" || !APP_RE.test(app) || !id.startsWith(`${app}:`)) return false;
  return DISTINCT_ID_REST_RE.test(id.slice(app.length + 1));
}

/** `?synthetic=` values that label a visit synthetic (1.1.3; any other value labels nothing): the
 *  fleet's marker kinds (skylark-site src/lib/cc-persona-synthetic-identity.mjs SYNTHETIC_KINDS:
 *  `persona`, `probe`), the legacy `1` / `true`, and journey-walk ids `jw-<yyyymmdd>`. Case-insensitive. */
export const SYNTHETIC_MARKER_VALUES = Object.freeze(["1", "true", "probe", "persona"]);
const SYNTHETIC_MARKER_PATTERN = /^jw-\d{8}$/;

/**
 * The ONE `notrack` rule (§5), used by every browser check (startup, navigation, send time) and
 * by server.mjs: refuse when ANY `notrack` value is `1`, not only the first (1.1.8, agentic-dir
 * Codex r2: `?notrack=0&notrack=1` started capture in the browser). Takes a URLSearchParams.
 */
export function notrackRequested(searchParams) {
  return searchParams.getAll("notrack").includes("1");
}

/**
 * Synthetic / internal markers from a URL + user agent (§5).
 * `{urlSwitches: false}` (an app whose ruling retired the public URL label switches, e.g.
 * urban-beaver S3) ignores EVERY URL marker (`?internal=`, `?synthetic=`, `?preview=1`,
 * `?ref=agent-verify`, a `-proof`/`-agent` campaign); the user-agent marker still counts.
 */
export function labelMarkers(url, userAgent, { urlSwitches = true } = {}) {
  const m = { synthetic: false, internal: null };
  if (urlSwitches !== false) try {
    const u = new URL(url);
    const sp = u.searchParams;
    // 1.1.8: EVERY value of a repeated parameter is read (getAll), never only the first, so
    // `?preview=0&preview=1` labels like `?preview=1`. `internal`: any `1` wins over any `0`.
    if (sp.getAll("synthetic").some((v) => { const s = v.toLowerCase(); return SYNTHETIC_MARKER_VALUES.includes(s) || SYNTHETIC_MARKER_PATTERN.test(s); })) m.synthetic = true;
    if (sp.getAll("preview").includes("1")) m.synthetic = true;
    if (sp.getAll("ref").includes("agent-verify")) m.synthetic = true;
    if (sp.getAll("utm_campaign").some((c) => /-(proof|agent)$/i.test(c))) m.synthetic = true;
    const internal = sp.getAll("internal");
    if (internal.includes("1")) m.internal = true;
    else if (internal.includes("0")) m.internal = false;
  } catch { /* unparsable URL: no markers */ }
  if (typeof userAgent === "string" && /(SkylarkProbe|SkylarkPersona)\//.test(userAgent)) m.synthetic = true;
  return m;
}

/** Validate the required-property values (§2). Returns an error string or null. */
export function checkRequired(req) {
  if (!APP_RE.test(req.app ?? "")) return "app";
  if (req.env !== "production") return "env";
  if (!PLATFORMS.includes(req.platform)) return "platform";
  if (typeof req.app_version !== "string" || !/^[A-Za-z0-9._+-]{1,64}$/.test(req.app_version)) return "app_version";
  if ((req.platform === "ios" || req.platform === "android") && (typeof req.ota_update_id !== "string" || !/^([0-9a-f-]{36}|embedded)$/.test(req.ota_update_id))) return "ota_update_id";
  if (!SITE_AREAS.includes(req.site_area)) return "site_area";
  if (typeof req.is_internal !== "boolean") return "is_internal";
  if (typeof req.is_synthetic !== "boolean") return "is_synthetic";
  return null;
}
