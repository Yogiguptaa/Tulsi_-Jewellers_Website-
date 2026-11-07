# Tulsi Jewellers — final audit

Date: 7 November 2026
Scope: `github.com/Yogiguptaa/Tulsi_-Jewellers_Website-`, live at
`https://tulsijewellerswebsite.vercel.app`.
Stack: Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind,
Supabase (optional), Vercel hosting + Vercel Cron, GitHub Actions.

This audit records what was inspected, the root cause of the two reported
failures, what was changed, and what still needs the owner.

---

## 1. Root cause of "fetch failed" after deployments

There were **two** independent faults, and they compounded.

### Fault A — an unguarded `fetch` in the rate providers

`src/lib/rates/providers.ts` (the generic external provider) and
`src/lib/rates/providers/metalsDev.ts` called `fetch()` directly, with:

- no `AbortController` timeout,
- a hand-rolled retry loop in one and no retry in the other,
- no typed error.

When the upstream host was unreachable (a blocked Vercel build container, a DNS
blip, a provider outage), Node's undici rejected with `TypeError: fetch failed`.
That raw message propagated into:

- the admin "Run rate job now" response and `rate_job_logs`,
- the `/api/cron/fetch-rates` JSON body,
- the GitHub Actions log for **Fetch gold and silver rates**, which then exited 1.

The site itself stayed up, but the same call also ran while a page was being
prerendered, so a bad minute could fail the whole `next build`.

### Fault B — build-time network dependency

`HomePage` and `RatesPage` read the rates snapshot during prerender. With an
external provider configured (`RATE_API_KEY` present), the snapshot's live
fallback calls the provider, and the India provider additionally calls
`api.gold-api.com` + a USD→INR FX endpoint for its plausibility check. A build
that has no egress therefore depended on a third party.

### Why the rates looked "11 days old"

No rate had been stored since the last manual entry: the automatic feed was not
configured (`RATE_API_KEY` absent, Supabase absent), so every read fell back to
the bundled benchmark file and then to the honest "call the shop" state. The
date the customer saw was the *stored* row's date, which is correct behaviour —
the system refuses to invent a fresher number.

### Fixes applied in this pass

1. `src/lib/http.ts` — the single outbound helper. 8 s `AbortController` timeout,
   3 attempts, exponential backoff with jitter, retries network/5xx/429 only,
   typed failures, one JSON log line that never contains a URL or key, and
   `fetchJsonOrThrow` for job callers that must stop.
2. Both providers now go through it; no raw `fetch` remains in rate code.
   `tests/http.test.ts` fails the build if one is reintroduced.
3. `src/lib/rates/providers/india.ts` returns `null` immediately during
   `phase-production-build`, so **no prerender can call a third-party feed**.
4. Provider failures are caught in `rowsFromProvider()` and `runRateJob()`, so a
   dead feed yields the last verified rate with its timestamp — never a crash.
5. The rate workflow step is now `continue-on-error: true` and records its
   outcome in the run summary. It is a safety net, not a release gate.

**Guarantee:** `next build` succeeds with zero keys and no internet. Verified by
building with no provider credentials (see §5).

---

## 2. Rates system — current behaviour

Verified by reading and exercising the code:

| Requirement | State |
| --- | --- |
| 24K/22K/18K gold + silver, per 10 g / per 1 g / per kg | Present in `RATE_ROWS` |
| Indian rupee formatting (₹1,23,456) | `formatINR` + tests |
| True "as of" time in IST + source name | `RateBoard`, `RateTicker`, `formatDateTime(..., "en-IN")` |
| No hardcoded/fake rate | `unavailable` state shows "call 7558220117" |
| Older than 24 h → last known + stale notice + real timestamp | `stale` status, `ageLabel`, maroon notice |
| Admin override | `/admin/rates` → `saveManualRates`, audited |
| Plausibility hold + approval | `approval_status = pending`, admin approve/reject |
| Monthly provider budget counter | `usage.ts` reserve/limit, `RATE_API_MONTHLY_LIMIT` |
| 7/30-day charts from stored rows only | `getRateHistory` |
| ISR / revalidate on stale | `use cache` + `cacheLife`, `revalidateTag("rates")`, lazy job |
| Daily Vercel Cron | `vercel.json` → `/api/cron/fetch-rates` 04:00 UTC |
| Source honesty for converted spot | `spotConverted` → "Latest available rate" + customer note |

Nothing in the rate cards prints GST. Making charges are described only as
varying by product quality and disclosed at the shop, per the brief.

---

## 3. Media audit

Full inventory, credits and the removal record: `docs/MEDIA_AUDIT.md`.

- Every visible person/woman/model/saree photograph was removed in the earlier
  pass: `bridePortrait.jpg`, `brideDetail.jpg`, `bridalJewelleryIndia.jpg`, plus
  the two showroom photos that had people in frame.
- **New finding in this pass:** `content/catalogue/products.sample.csv` row
  `TJ-I-9001` still pointed at the two deleted bride files, so that product would
  have requested a removed image. Its primary image now points at the credited
  kundan-necklace photograph (`/media/stock/kundanNecklaceMuseum.webp`) and the
  second slot is empty, so nothing requests a removed photo.
- Craftsmanship section uses 7 hands-only bench photographs from Pixabay, each
  with creator, licence, source URL and page recorded in the manifest, and an
  explicit statement that they are representative stock — not Tulsi's workshop.
- No video is shipped for the craft sequence or the intro: no genuine hands-only
  clip is licensed in this environment, and a fabricated or watermarked clip was
  rejected per the brief. `CraftVideo` is video-capable with a poster fallback.
- New gate: `scripts/check-media.mjs`, wired into `npm run verify`. It fails the
  build on a duplicate file, a duplicate key, a missing file, a missing
  bilingual alt/credit, or a `/media/...` path referenced in code or content that
  has no manifest entry. Unused files are reported, not published.

---

## 4. Accessibility, SEO, layout

- One `<h1>` per page, skip-to-content link, visible focus rings, labelled video
  and gallery controls, AA contrast on ivory/charcoal/maroon.
- `metadataBase`, canonical URLs, Open Graph/Twitter cards, `JewelleryStore`
  JSON-LD with the real address, hours, phones and Maps link, `sitemap.xml`,
  `robots.txt`, and a 404 page.
- `GOOGLE_MAPS_URL = https://share.google/Bj2WROz8nXP0pRtjf` is the single
  constant (`CONTACT.mapsLink`), used by Visit Us, About and every "Get
  directions" action. No Google photos are hotlinked.
- Mobile overflow checked at 390 px on the new sections: zero horizontal scroll.

---

## 5. Checks run in this pass

| Check | Result |
| --- | --- |
| `node scripts/check-media.mjs` | pass — 37 credited assets, no duplicates, all referenced files present |
| `npm run verify` | pass — 105/105 tests, tsc clean, eslint 0 warnings |
| `next build` (no provider keys) | pass — compiled in ~2–4 s, 82/82 static pages |
| `node scripts/smoke-live.mjs http://localhost:3200` (production build) | pass — 56 routes, all 200, 5 in-page links, no failing links |
| `/api/health` on that build | 200, `degraded`, rates `unavailable`, media `ok` (37 assets) |

The dev server needed one caveat: under five concurrent requests it can serve a
suspended shell for two PPR pages, so the h1 check reports a false failure there.
On the production build every page carries exactly one `<h1>`.

### Health status change

`/api/health` used to answer **503** whenever no rate had ever been stored. That
is a normal state on a fresh deployment and it made preview checks and uptime
monitors red for no reason. It now answers **200 / `degraded`** for an empty rate
board and reserves **503 / `down`** for a broken configuration (`config`
problems), which is the condition that actually needs a human.

Not run here, and why: Playwright (not a dependency of this repo), Lighthouse
(no headless Chrome budget here), a Vercel preview deployment and the merge to
`main` (no Vercel token, no GitHub credentials and no `.vercel` link exist on this
machine).
