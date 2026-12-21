# erdosproblems.com/36 was updated

Found 2026-12-21 by the watch on that page (`W-3`), through the advisory lines that `node scripts/check-claims.mjs` prints for claims C-7 and C-9.

## What changed

| | Read on 2026-07-25 | Read on 2026-12-21 |
| --- | --- | --- |
| Bounds shown as current | 0.379005 < c < 0.380876 | 0.38068352 ≤ c ≤ 0.380854836… |
| Link to the curated table's 1b page | not recorded | present |
| Last edited | 23 January 2026 | 21 December 2026 |

The page also now thanks Terence Tao. It still names White's 0.379005 as the record lower bound in its main text; the newer pair is under "Recent developments", where the page says that inclusion is not an endorsement of the correctness of any claim.

The December reading was three plain fetches from this machine, HTTP 200 each. The same responses carry the problem's own text and the White citation, so it is the right page.

## How it compares with this ledger's mirror

At the mirrored upstream commit `6bea031` (an upstream sha; it does not exist in this repo) the last-listed rows for `1b` are 0.380700126785831 (lower) and 0.380854836288325093 (upper), both carrying upstream's asterisk. The page's upper figure agrees with that row to the digits it prints. Its lower figure is an earlier row of the same table. Neither bound was checked here beyond reading the sources the two rows cite.

## What this does not show

Why the page was edited. A correction naming the stale figure was emailed on 2026-07-24. The page credits Terence Tao and not this project, and no reply is recorded here. So this is a record of the page changing, not of our correction being accepted.

## What was corrected here

- C-7 pinned 0.380876 and now pins 0.380854836.
- C-9 pinned the old edit date and now pins the new one.
- `docs/lane-brief.md` said the page still showed the old figure, and now says when it changed.

`check-claims` exited 0 while both claims were out of date. That is by design: the site refuses our CI runners, so both are marked manual and only their advisory lines can show a change. The watch exists because someone has to read those lines.
