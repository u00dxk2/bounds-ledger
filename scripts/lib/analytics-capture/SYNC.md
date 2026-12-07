# analytics-capture (vendored, partial)

`scrub.mjs` here is a byte-for-byte copy of skylark-site `src/lib/analytics-capture/scrub.mjs` at
commit `a50c464052ec551e18d9cef29a233c628e7c48d5` (CAPTURE_VERSION 1.1.8), copied from the git
blob on `origin/main` (blob `8f2e43859180bd31d62916c400d8bc30c99eec00`, checked with
`git hash-object --no-filters` on the copied bytes), not a working tree. 50398 bytes, sha256
`524cfa217aed81161bc935d56d47436dc48d43577bd9e3d22ce984646f2711f6`. Never edit it here: a change
is made in skylark-site and re-copied, and this note is updated with the new commit and hash.

Re-copied 2026-12-07 from 1.1.4 (commit `19a628e60`) because the analytics-parity leg of
`npm test` refused the stale copy. The change between the two reads every value of a repeated URL
parameter (`notrack`, `synthetic`, `preview`, `ref`, `utm_campaign`, `internal`) instead of only
the first. That reading is browser-side; this lane's three job events carry no URL.

This note is a separate file so that the copy itself stays identical to its source.

1.1.4 is the first version this repository can commit: 1.1.2 and 1.1.3 named a regular
expression `SAFE_TOKEN_RE`, which this repository's pre-commit secret sweep refuses as a secret
assignment. skylark-site renamed it (to `SAFE_SLUG_RE`) at this lane's request.

Only `scrub.mjs` is vendored. This lane sends three aggregate job events with node's own `fetch`
(no `posthog-node`, so no `server.mjs`; no browser, so no `browser.mjs`), per the orchestrator's
ruling of 2026-12-06. `test-kit.mjs` is not copied because its fixtures describe other
applications' credential routes and this repository is public; `scripts/lib/analytics-job.mjs
--selftest` imports the working-tree copy at `C:/dev/skylark/skylark-site/src/lib/analytics-capture/test-kit.mjs`
when that exact path exists, and prints SKIPPED when it does not (always the case in CI).
