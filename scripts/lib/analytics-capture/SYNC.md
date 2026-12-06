# analytics-capture (vendored, partial)

`scrub.mjs` here is a byte-for-byte copy of skylark-site `src/lib/analytics-capture/scrub.mjs` at
commit `19a628e60a03e8525997a05f23672f8180d4090a` (CAPTURE_VERSION 1.1.4), copied from the git
blob on `origin/main`, not a working tree. 49743 bytes, sha256
`1de22da5cacfaea9298357de8eb61f007431104a1c6db83f24edf6596fb3fd8f`. Never edit it here: a change
is made in skylark-site and re-copied, and this note is updated with the new commit and hash.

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
