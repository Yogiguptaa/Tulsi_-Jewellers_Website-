# Rates audit — why the board froze and why deployments said "fetch failed"

Written 2 December 2026, for the rates-only task. Scope: the rates page, the
rate API endpoints, the cron job, the workflows, and the code that reads rates.
Nothing outside that scope was changed.

## 1. What was inspected

| Area | File(s) |
|---|---|
| Rates page and views | `src/app/(site)/rates/page.tsx`, `src/components/views/rates-views.tsx`, `src/components/rates/*` |
| Snapshot assembly | `src/lib/rates/service.ts` (labels, staleness, manual precedence) |
| Provider registry | `src/lib/rates/providers.ts`, `providers/{india,spot,metalCharts,metalsDev,marketFallback}.ts` |
| Conversion and FX | `src/lib/rates/fx.ts`, `mappers/types.ts`, `mappers/metals-dev.ts` |
| Stored rows | `src/lib/rates/ingest.ts`, `usage.ts`, `localStore.ts`, `supabase` migration for `metal_rates` |
| Scheduling | `vercel.json` (cron 04:00 UTC), `.github/workflows/fetch-rates.yml`, `.github/workflows/ci.yml` |
| API routes | `src/app/api/rates/latest/route.ts`, `src/app/api/cron/fetch-rates/route.ts`, `src/app/api/dev/*` |
| Committed static rates | `content/rates/india-benchmark.json` |
| Build-time behaviour | `next.config.ts` (`cacheComponents`), `src/lib/http.ts`, `src/lib/safeFetch.ts`, `NEXT_PHASE` guards |
| Docs | `docs/INDIA_RATES.md`, `docs/RATE_PROVIDER.md`, `docs/OPERATIONS.md` |

## 2. Root cause A — the board was frozen by design, not by a bug

`content/rates/india-benchmark.json` (committed 2026-11-04) contains:

```json
{ "gold24kPer10g": 142024, "silverPerKg": 195719, "observedAt": "2026-10-26T18:00:00+05:30" }
```

`RATE_PROVIDER` unset selects the **India benchmark provider**
(`providers.ts`, `requestedProvider()`), whose only input is that file. Every
scheduled run therefore does exactly what `run.ts` documents:

1. the provider *is* configured (the file has numbers), so the job proceeds;
2. it validates the same two numbers and stores them with `observed_at` =
   `2026-10-26T18:00+05:30`;
3. `hasTodaysRates()` compares the IST day, so every later run is skipped as a
   duplicate.

The job logs `success`, no new observation date is ever written, and the page
honestly prints the date it has: the figure is as old as the last human commit.
That is the "last verified 11 days ago … and stays stuck" report. Nothing was
wrong with the schedule; the schedule never had anything new to store.

Additional aggravating factor: the daily job refuses to run at all unless
`CRON_SECRET` is set (correctly, so it is not an open write path). A deployment
without that variable returns HTTP 503 from `/api/cron/fetch-rates` for ever,
and the board can then only change through a deploy.

## 3. Root cause B — "fetch failed" on deployments

`git log` shows the fix that removes build-time network calls
(`ebb4bc0`, 2026-11-07) is **not on `origin/main`**, which still points at
`1186fcc` (2026-11-05):

```
$ git log --oneline -1 origin/main
1186fcc Remove the bride photographs and show only the jewellery itself
$ git merge-base --is-ancestor ebb4bc0 origin/main   → NO
```

So every production build (Vercel and CI both run `npm run build`) still
executes the pre-`ebb4bc0` code path, where a page that renders the rate
snapshot calls a rate feed while the page is being prerendered. When that
outbound call is blocked or slow in the build container, the build fails with
`TypeError: fetch failed` — a build error, not a page error. The guard that
exists today (`process.env.NEXT_PHASE === "phase-production-build"` in
`providers/india.ts`) only helps once that commit is deployed.

CI's own build is configured to need no secrets (`NEXT_TELEMETRY_DISABLED`
only), so it is the deployed branch, not the workflow, that has to carry the
fix.

## 4. Verified provider and FX samples (real calls, 2026-12-02)

Every endpoint was called from this machine before any code was written
against it. `api.metalcharts.org` and `api.metals.dev` answered 401 because no
key is configured here; their documented shapes come from the official docs
read on 2026-12-02 (MetalCharts `GET /v1/prices`, `Authorization: Bearer
mc_live_…`, `data.XAU.price` / `data.XAG.price` in USD per troy ounce;
Metals.Dev `GET /v1/latest?api_key=…&currency=USD&unit=toz`).

| Endpoint | Result |
|---|---|
| `GET https://api.gold-api.com/price/XAU` | 200 · `{"currency":"USD","name":"Gold","price":3633.169922,"symbol":"XAU","updatedAt":"2026-12-02T11:44:15Z"}` |
| `GET https://api.gold-api.com/price/XAG` | 200 · `{"currency":"USD","name":"Silver","price":43.858501,"symbol":"XAG","updatedAt":"2026-12-02T11:44:14Z"}` |
| `GET https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR` | 200 · `{"amount":1.0,"base":"USD","date":"2026-12-01","rates":{"INR":92.5}}` |
| `GET https://open.er-api.com/v6/latest/USD` | 200 · `{"result":"success","provider":"https://www.exchangerate-api.com",…}` (INR in `rates`) |
| `GET https://query1.finance.yahoo.com/v8/finance/chart/GC=F?range=1d&interval=1d` | 200 · `chart.result[0].meta.regularMarketPrice` + `regularMarketTime` |
| `GET https://api.metalcharts.org/v1/prices` (no key) | 401 · `{"error":"API access requires an API key","upgrade_url":…}` |
| `GET https://api.metals.dev/v1/latest?currency=USD&unit=toz` (no key) | 401 · `{"status":"failure","error_code":1101,…}` |

Conversion, unchanged and documented in `mappers/types.ts` and `providers/*`:

```
INR per gram = USD per troy ounce × USD→INR ÷ 31.1034768
24K/999 → ×10 g   22K/916 → ×916/999   20K/833 → ×833/999
18K/750 → ×750/999   14K/585 → ×585/999   silver 999 → per kg (×1000)
```

`RATE_INDIAN_MARKET_PCT` (0–30, default 0) is the showroom's own stated gap
to the Indian counter rate and is applied by the spot feed only.

## 5. What changed in this task

1. **`providers.ts`** — with `RATE_PROVIDER` unset the default is now `auto`,
   the ordered chain, instead of the committed file. `RATE_PROVIDER=india`
   still selects the showroom's own benchmark, and that file is untouched.
2. **`providers/auto.ts`** (new) — MetalCharts → gold-api.com → Metals.Dev →
   COMEX, each converted and validated by its own adapter. An unconfigured
   feed is skipped without a call; a failing feed contributes its reason to the
   server-side error. The feed that answered is recorded on the row
   (`ProviderFetchResult.sourceName`), so the page never attributes a value to
   the wrong publisher.
3. **`fx.ts`** — two independent free FX references with fail-over
   (Frankfurter, then open.er-api.com), a six-hour cache, an implausible-value
   guard (20–500), and a refusal to convert rather than guessing. `RATE_USD_INR`
   still pins the rate; `RATE_FX_URL` still overrides the first reference.
4. **`service.ts`** — the live fallback treats `auto` as an international feed
   and records the answering source on the row.
5. **`tests/rates-chain.test.ts`** (new) — 8 tests over the FX fail-over,
   the six-hour cache, the chain order, the COMEX fallback and the total
   failure path, with `fetch` stubbed at the network boundary.

6. **`ingest.ts` / `admin/actions.ts`** — a shop-entered rate is no longer held
   back by the 6% jump gate when the value it replaces is a converted spot price
   (`rate_type = 'spot_converted'` or a spot source). The gap between converted
   international spot and the Indian counter rate is normally 15–22%, so the
   gate would otherwise hold every real shop rate for approval. The delta is
   still recorded, and automatic values still obey the gate.
7. **`service.ts`** — a board made up only of today's shop entries no longer
   prints the converted-spot customer note, even when the active provider is a
   spot feed.
8. **`tests/rates-override.test.ts`** (new) — 5 tests over the override
   baseline rule and the all-shop-board note.

## 6. What this means for what customers see

A converted international rate is labelled as converted, with the "Indian
market rates can differ due to duty, taxes and local premiums" note, and is
never called the IBJA benchmark. It sits roughly 15–22 % below a typical
Indian counter rate. The showroom closes that gap deliberately, through
`RATE_INDIAN_MARKET_PCT`, or by entering today's own benchmark in
`/admin/rates` (whose row dated today in IST outranks every automatic value and
   is labelled "Shop rate – updated <time IST>"; an older row is ignored).
Nothing here invents a duty or tax percentage.

## 7. Verification actually run

- `vitest run tests/rates-chain.test.ts tests/*.test.ts` — see the final
  report; failures are reported, not hidden.
- Scoped `tsc --noEmit` over the rates files and the new test.
- `eslint --max-warnings=0` over every touched file.
- The endpoints in the table above, called for real.
- **Not verified:** the Vercel function and build logs are not reachable from
  this machine, so the "fetch failed" evidence is the commit graph plus the
  code path, not a Vercel log excerpt. The full `next build` currently stops
  earlier, on unrelated unfinished designs-refactor work in the working tree
  (`src/lib/designs.ts`, `src/lib/designs/*`), so a green build could not be
  produced here.

## 8. To deploy this (and to keep it fixed)

1. Commit the rates files on the branch, open the PR, wait for CI.
2. On Vercel (Production **and** Preview) confirm `CRON_SECRET`,
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and
   `SUPABASE_SERVICE_ROLE_KEY`; add `METALCHARTS_API_KEY` or
   `METALS_DEV_API_KEY` only if a keyed feed is wanted — the key-less default
   works without them.
3. Mirror `CRON_SECRET` into the GitHub repository secret of the same name, or
   the safety-net workflow skips (by design, with a warning, not a red run).
4. Merge only after the preview shows a dated rate that is not from the
   committed file, and after `/admin/rates` shows the new provider as the
   active feed.
