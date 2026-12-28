# Google Business Profile media sync

New photos and videos added to the shop's Google Business Profile are copied to
this website automatically, sorted by jewellery category, and shown on
`/gallery`.

## How it works

`GET /api/sync-gbp-media` (cron, every 15 minutes) runs this pipeline:

1. **Fresh access token** — `POST https://oauth2.googleapis.com/token` with
   `grant_type=refresh_token`, using `GOOGLE_CLIENT_ID`,
   `GOOGLE_CLIENT_SECRET` and `GOOGLE_REFRESH_TOKEN`.
2. **List media** — `GET https://mybusiness.googleapis.com/v4/accounts/{GBP_ACCOUNT_ID}/locations/{GBP_LOCATION_ID}/media`
   (all pages). Items already in `gbp_media` are skipped when the resource
   `name` or `createTime` matches.
3. **Classify** — Gemini Vision (`gemini-2.5-flash`) receives the photo
   (`googleUrl`) or the video poster (`thumbnailUrl`) and must return JSON:
   `{ "category": "Rings|Necklaces|Earrings|Bangles|Bracelets|Mangalsutras|Other", "title": "at most 4 words" }`.
   The response uses Gemini's JSON schema mode. An unclear answer becomes
   `Other`; a network failure leaves the item for the next run.
4. **Store the file** — the photo or video is downloaded and uploaded to the
   public Supabase Storage bucket (default `product-images`) at
   `/{category}/photos/{filename}` or `/{category}/videos/{filename}`.
   A video poster is saved as `/{category}/videos/{id}-poster.jpg`.
5. **Save the row** — `gbp_media` gets `permanent_url`, `thumbnail_url`,
   `media_format`, `category`, `title` and `gbp_create_time` (Google's
   createTime). Google URLs are never used for playback on the site.

After an import the cached gallery is revalidated, so `/gallery` updates
without a redeploy.

## One-time setup

1. **Database** — run `supabase/migrations/2026-12-28_gbp_media_sync.sql` in the
   Supabase SQL Editor. It creates `gbp_media` (public read, admin write) and
   ensures the `product-images` bucket is public-read.
2. **Google Cloud** — enable the Business Profile APIs (My Business Account
   Management, My Business Business Information) and the Generative Language
   API. Create an OAuth client and a refresh token with scope
   `https://www.googleapis.com/auth/business.manage`.
3. **IDs** — read the account id from
   `https://mybusinessbusinessinformation.googleapis.com/v1/accounts` and the
   location id from `.../accounts/{accountId}/locations`.
4. **Gemini** — create an API key at <https://aistudio.google.com/apikey>.
5. **Vercel** — Project → Settings → Environment Variables (Production and
   Preview), then redeploy:

   | Variable | Value |
   | --- | --- |
   | `GOOGLE_CLIENT_ID` | OAuth client id |
   | `GOOGLE_CLIENT_SECRET` | OAuth client secret |
   | `GOOGLE_REFRESH_TOKEN` | refresh token for the shop's Google account |
   | `GBP_ACCOUNT_ID` | numeric account id |
   | `GBP_LOCATION_ID` | numeric location id |
   | `GEMINI_API_KEY` | Gemini API key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (already used by rates) |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
   | `CRON_SECRET` | shared secret; Vercel sends it as `Authorization: Bearer …` |
   | `GBP_MEDIA_BUCKET` | optional, default `product-images` |
   | `GBP_SYNC_MAX_ITEMS` | optional, default `10` (cap 25) |

   None of these values are ever logged or sent to the browser.

## Schedule

`vercel.json` declares two Vercel Schedules (the Hobby plan allows a schedule
every 15 minutes through Schedules; legacy Cron Jobs on Hobby are daily only):

- `sync-gbp-media` → `/api/sync-gbp-media` → `*/15 * * * *` (GET)
- `fetch-rates` → `/api/cron/fetch-rates` → `0 4 * * *` (GET, unchanged daily run)

Vercel sends `Authorization: Bearer $CRON_SECRET`. Any other scheduler can call
`GET /api/sync-gbp-media?secret=...` instead. Without `CRON_SECRET` the route
refuses to run.

## Run it by hand

```bash
curl -s -H "Authorization: Bearer $CRON_SECRET" https://<site>/api/sync-gbp-media
```

The response has counts only: `fetched`, `existing`, `candidates`, `imported`,
`photos`, `videos`, `failed`, `remaining`. Items beyond `GBP_SYNC_MAX_ITEMS`
stay queued (`remaining`) for the next run. A failed item is retried on the
next run and never blocks the rest of the batch.

## Notes

- The gallery page is `/gallery`: category tabs (All, Rings, Necklaces,
  Earrings, Bangles, Bracelets, Mangalsutras, Other), a media toggle (All
  Media, Photos Only, Videos Only), and one section per category, newest first.
- Videos play in an HTML5 `<video>` player with the stored poster image.
- Sync only adds media. Removing a photo in Google does not remove it from the
  site; delete the `gbp_media` row and Storage file if it must come down.
