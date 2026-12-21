# Counting readers: the options (A-129)

Written 2026-12-21. A design, not a build. Nothing here is switched on.

**What we want to know.** Whether people and AI agents read the published site, and in particular whether anything fetches `constants.json` or `llms.txt`. Agents are the main audience, and most do not run a page's scripts.

**What we can see today.** GitHub Pages gives us no request log. `npm run traffic` counts visits to the repository, not the site. `npm run reports` counts problem reports filed through our own links. Search Console counts Google searches, so people only. None of these sees a fetch of `constants.json`.

**What the existing analytics code does.** `scripts/lib/analytics-job.mjs` sends three kinds of totals from this machine, at most once per run of each reader (14-day repository traffic with its referrer and path labels, report counts, upstream report states). It never touches the published pages and cannot count a reader.

## The options

| | Option | Counts agents? | Cost | Privacy | What it cannot see |
| --- | --- | --- | --- | --- | --- |
| 1 | A weekly search for outside projects that link to us | Finds projects, not reads | None | Reads public code only | Papers, forums, private code, and files GitHub has not indexed (its code search covers default branches and files under 384 KB) |
| 2 | A script on the page that reports a visit | No, agents rarely run scripts | None or small | Adds a tracker to a page that has none | Every fetch of `constants.json` and `llms.txt` |
| 3 | Our own web address with Cloudflare in front of GitHub Pages, using its built-in traffic totals | Yes if the plan splits totals by path and by the name the client gives, which is not confirmed | A domain, about the price of one registration a year (not priced yet) | Cloudflare handles every request, IP address included; we would keep totals only | Copies made by others, clones, and answers served from a model's memory |
| 4 | Option 3 plus a small Cloudflare program that writes one row per request: path, a coarse client group, our own checks or not | Yes, and we choose exactly what is stored | The same domain; Cloudflare's free allowance is 100,000 rows a day, kept three months | Our own rows would hold no IP address and no full client name; Cloudflare still handles every request, as in 3 | The same as 3. It also puts our code in the path of every request, so a fault there could take the site down |

## The pick

**Option 1 now, option 3 next if David agrees to a new web address. Not option 2. Option 4 only if 3 cannot split by path.**

Option 1 is free, changes nothing a reader sees, and has already paid. Our earlier search read one page of 100 results, and 99 of them were our own files. Leaving out our own account and searching two strings, the site's address and the repository's name, found seven outside projects on 2026-12-21:

| Projects | How they mention this ledger |
| --- | --- |
| 1 | Cites a page here for a bound. This is the citation recorded on 2026-12-15 |
| 1 | Lists it in a catalogue of tools, since 2026-10-30 |
| 1 | Links to mirrored lines at two of our commits, and says a mirror is not an independent citation |
| 3 | Reached the mirror while checking for earlier results |
| 1 | Looked at it as a possible place to announce work, and set it aside |

Read from the matching passages GitHub returned, not from whole files. The projects are not named here because naming them in public output is a form of contact we have not agreed to; the two searches below return them. Only the first relies on this ledger for a number. `G-6` asks for a second outside project that cites a page or file here, seen by an instrument that runs without anyone thinking to look. The project that links to mirrored lines arguably meets the first half: it has linked to our files since 2026-12-15 and re-checked them on 2026-12-19, though it says it does not count a mirror as an independent citation. The second half is not met, because this search was run by hand. Whether the first half counts is David's call.

    gh api -X GET search/code -f q='"u00dxk2.github.io/bounds-ledger" -user:u00dxk2' -f per_page=100
    gh api -X GET search/code -f q='"u00dxk2/bounds-ledger" -user:u00dxk2' -f per_page=100

Option 3 could count fetches of a file by path and by reported client name, if the plan we choose shows both. That is not confirmed. Its real price is not money. It changes the site's address, and at least two outside projects link to the present one.

## Before option 3 is built

1. Confirm that every old `github.io` address, including `c/38a.html`, forwards to the new one. GitHub's documentation did not say so plainly when read on 2026-12-21, so test it on a throwaway repository first.
2. Confirm that Cloudflare's free plan reports totals by path and by client. We have not confirmed which plan that needs.
3. Say on the site that requests are counted, and what is kept.
4. Mark our own checks with a fixed client name so they can be left out. Until then no total is quoted as readers.

## How we would read it

- A client name is whatever the client says it is. Totals by client are claims, not identities.
- A fetch is not a reader, and one agent can fetch many times. Quote fetches, never people.
- Option 1 reports its search space every time, and an unreadable or cut-off search prints UNREAD or PARTIAL, never zero.
- To meet `G-6`, option 1 has to run without anyone remembering it, so it belongs in the session's fixed checks or a schedule. If it runs in public CI it should print counts only: naming a project in a public log is a form of contact we have not agreed to.

## What needs David

Whether to move the site to its own address (options 3 and 4). Nothing else here waits on him.

Sources read 2026-12-21: [Cloudflare analytics limits](https://developers.cloudflare.com/analytics/graphql-api/limits/), [Workers Analytics Engine limits](https://developers.cloudflare.com/analytics/analytics-engine/limits/) and [its pricing](https://developers.cloudflare.com/analytics/analytics-engine/pricing/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [GitHub Pages custom domains](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/about-custom-domains-and-github-pages), [GitHub search API](https://docs.github.com/en/rest/search/search). These were read as search summaries, not full pages.
