/**
 * GET|POST /api/sync-gbp-media — sync Google Business Profile photos and videos.
 *
 * AUTHENTICATION: requires `Authorization: Bearer $CRON_SECRET` (or `?secret=`
 * for schedulers that cannot send headers). Without a configured secret the
 * endpoint refuses to run, so it is never an open write path.
 *
 * BEHAVIOUR (see src/lib/gbp/sync.ts)
 *  • Refreshes a Google access token from GOOGLE_REFRESH_TOKEN.
 *  • Lists GBP media, skips items already in `gbp_media` (name or createTime).
 *  • Classifies each new photo/video with Gemini (gemini-2.5-flash).
 *  • Copies the file to Storage under /{category}/photos or /{category}/videos.
 *  • Saves a row with permanent Storage URLs, format, category, title, createTime.
 *  • Revalidates the cached gallery when anything new was imported.
 *
 * Upstream trouble returns HTTP 200 with `ok: false` and a short reason so the
 * scheduler stays green; the gallery keeps the rows already stored. Tokens,
 * keys and raw upstream bodies are never echoed.
 *
 * SCHEDULE: vercel.json → schedules.sync-gbp-media → every 15 minutes (GET).
 */

import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { syncGbpMedia } from "@/lib/gbp/sync";
import { GBP_MEDIA_TAG } from "@/lib/gbp/types";

function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  return (
    header === `Bearer ${secret}` || new URL(request.url).searchParams.get("secret") === secret
  );
}

async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({
      ok: false,
      skipped: true,
      message: "CRON_SECRET is not configured; the job refuses to run.",
    });
  }
  if (!authorised(request)) {
    return NextResponse.json({ ok: false, message: "Unauthorised." }, { status: 401 });
  }

  try {
    const summary = await syncGbpMedia();
    if (summary.imported > 0) {
      revalidateTag(GBP_MEDIA_TAG, { expire: 0 });
      revalidatePath("/gallery");
    }
    return NextResponse.json(summary, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: "The gallery sync stopped before it finished." },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
