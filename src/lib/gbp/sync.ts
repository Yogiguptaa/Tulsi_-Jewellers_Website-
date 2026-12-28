/**
 * lib/gbp/sync.ts — the GBP media sync pipeline.
 *
 *   1. Refresh a Google access token from the stored refresh token.
 *   2. List media items from the Business Profile location.
 *   3. Drop items already stored (match by resource name or createTime).
 *   4. For each new item: classify with Gemini Vision, download the file,
 *      upload it to Storage under /{category}/photos or /{category}/videos,
 *      then insert the gbp_media row with permanent URLs.
 *
 * A failed item is skipped and retried on the next run; it never blocks the
 * rest of the batch. The response contains counts and short reasons only —
 * never a token, key or signed URL.
 */

import { readGbpConfig, type GbpConfig } from "./env";
import {
  defaultFetch,
  getGoogleAccessToken,
  listGbpMedia,
  type FetchLike,
  type GbpApiMediaItem,
} from "./google";
import { classifyMediaImage, sanitizeTitle } from "./classify";
import {
  dedupeNewItems,
  isHttpsUrl,
  mediaBaseId,
  mediaExtension,
  mediaStoragePath,
  normalizeIsoTime,
} from "./media";
import { createSupabaseGbpStore, type GbpMediaRecord, type GbpStore } from "./store";

export type GbpSyncSummary = {
  ok: boolean;
  skipped?: boolean;
  message?: string;
  /** Media items returned by Google in this run. */
  fetched: number;
  /** Items skipped because they are already stored. */
  existing: number;
  /** New items found in this run. */
  candidates: number;
  /** Items stored in this run. */
  imported: number;
  photos: number;
  videos: number;
  /** Items that failed and will be retried next run. */
  failed: number;
  /** New items left for the next run because of the per-run cap. */
  remaining: number;
};

export type GbpSyncOptions = {
  /** Test hook: bypass environment reading. */
  config?: GbpConfig;
  /** Test hook: bypass Supabase. */
  store?: GbpStore;
  /** Test hook: replace fetch. */
  fetchImpl?: FetchLike;
};

const CLASSIFY_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
const VIDEO_MAX_BYTES = 45 * 1024 * 1024;

type Downloaded =
  | { ok: true; bytes: Uint8Array; contentType: string }
  | { ok: false; message: string };

function emptySummary(): GbpSyncSummary {
  return {
    ok: false,
    fetched: 0,
    existing: 0,
    candidates: 0,
    imported: 0,
    photos: 0,
    videos: 0,
    failed: 0,
    remaining: 0,
  };
}

/**
 * Download bytes from a Google media URL. Tries with the OAuth bearer first
 * (Google-hosted media may need it), then without it (public links).
 */
async function fetchBytes(
  url: string,
  accessToken: string,
  fetchImpl: FetchLike,
  maxBytes: number,
): Promise<Downloaded> {
  if (!isHttpsUrl(url)) return { ok: false, message: "Media link is not a secure web address." };

  const attempts: Array<string | null> = [accessToken, null];
  let lastMessage = "Media download failed.";

  for (const token of attempts) {
    const headers: Record<string, string> = { Accept: "*/*" };
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    try {
      response = await fetchImpl(url, {
        headers,
        cache: "no-store",
        redirect: "follow",
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      lastMessage = "Media download could not be made.";
      continue;
    }

    if (!response.ok) {
      lastMessage = `Media download failed (HTTP ${response.status}).`;
      if (token) continue;
      return { ok: false, message: lastMessage };
    }

    const declared = Number(response.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, message: "Media file is larger than the upload limit." };
    }

    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await response.arrayBuffer());
    } catch {
      lastMessage = "Media download could not be read.";
      continue;
    }

    if (bytes.byteLength === 0) return { ok: false, message: "Media file was empty." };
    if (bytes.byteLength > maxBytes) {
      return { ok: false, message: "Media file is larger than the upload limit." };
    }

    const contentType =
      (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase() ||
      "application/octet-stream";
    return { ok: true, bytes, contentType };
  }

  return { ok: false, message: lastMessage };
}

type ImportContext = {
  config: GbpConfig;
  store: GbpStore;
  fetchImpl: FetchLike;
  accessToken: string;
};

async function importItem(
  item: GbpApiMediaItem,
  ctx: ImportContext,
): Promise<"imported" | "duplicate" | "failed"> {
  const createTime = normalizeIsoTime(item.createTime);
  if (!createTime) return "failed";

  const fallbackTitle =
    item.mediaFormat === "VIDEO" ? "Tulsi Jewellers video" : "Tulsi Jewellers photo";

  // The image Gemini looks at: the photo itself, or the video's poster frame.
  const classifyUrl =
    item.mediaFormat === "VIDEO" ? item.thumbnailUrl ?? item.googleUrl : item.googleUrl;
  if (!classifyUrl) return "failed";

  const classifyDownload = await fetchBytes(
    classifyUrl,
    ctx.accessToken,
    ctx.fetchImpl,
    CLASSIFY_IMAGE_MAX_BYTES,
  );
  if (!classifyDownload.ok) return "failed";

  const classifyMime = classifyDownload.contentType.startsWith("image/")
    ? classifyDownload.contentType
    : "image/jpeg";

  let classification;
  try {
    classification = await classifyMediaImage({
      apiKey: ctx.config.geminiApiKey,
      bytes: classifyDownload.bytes,
      mimeType: classifyMime,
      fallbackTitle,
      fetchImpl: ctx.fetchImpl,
    });
  } catch {
    // Retry this item on the next scheduled run.
    return "failed";
  }

  const category = classification.category;
  const title = sanitizeTitle(classification.title, fallbackTitle);

  let mediaBytes: Uint8Array;
  let mediaMime: string;
  let mediaUrl: string;

  if (item.mediaFormat === "PHOTO") {
    // A photo has already been downloaded for Vision; upload those same bytes.
    mediaBytes = classifyDownload.bytes;
    mediaMime = classifyDownload.contentType;
    mediaUrl = item.googleUrl ?? classifyUrl;
  } else {
    if (!item.googleUrl) return "failed";
    const mediaDownload = await fetchBytes(
      item.googleUrl,
      ctx.accessToken,
      ctx.fetchImpl,
      VIDEO_MAX_BYTES,
    );
    if (!mediaDownload.ok) return "failed";
    mediaBytes = mediaDownload.bytes;
    mediaMime = mediaDownload.contentType;
    mediaUrl = item.googleUrl;
  }

  const fallbackExt = item.mediaFormat === "VIDEO" ? "mp4" : "jpg";
  const ext = mediaExtension(mediaMime, mediaUrl, fallbackExt);
  const baseId = mediaBaseId(item.name);
  const storagePath = mediaStoragePath(category, item.mediaFormat, `${baseId}.${ext}`);

  const uploadMime = mediaMime.startsWith("image/") || mediaMime.startsWith("video/")
    ? mediaMime
    : item.mediaFormat === "VIDEO"
      ? "video/mp4"
      : "image/jpeg";

  const upload = await ctx.store.upload(storagePath, mediaBytes, uploadMime);
  if (!upload.ok) return "failed";

  // Photos reuse their permanent URL as the thumbnail. Videos get their poster
  // frame uploaded too, so the poster URL never expires either.
  let thumbnailUrl: string | null = upload.publicUrl;
  if (item.mediaFormat === "VIDEO") {
    thumbnailUrl = null;
    if (classifyDownload.contentType.startsWith("image/")) {
      const posterExt = mediaExtension(classifyDownload.contentType, classifyUrl, "jpg");
      const posterPath = mediaStoragePath(category, "VIDEO", `${baseId}-poster.${posterExt}`);
      const posterUpload = await ctx.store.upload(
        posterPath,
        classifyDownload.bytes,
        classifyDownload.contentType || "image/jpeg",
      );
      if (posterUpload.ok) thumbnailUrl = posterUpload.publicUrl;
    }
  }

  const record: GbpMediaRecord = {
    gbpName: item.name,
    gbpCreateTime: createTime,
    mediaFormat: item.mediaFormat,
    category,
    title,
    permanentUrl: upload.publicUrl,
    thumbnailUrl,
    storagePath,
  };

  const inserted = await ctx.store.insert(record);
  if (inserted.ok) return "imported";
  if (inserted.duplicate) return "duplicate";
  return "failed";
}

export async function syncGbpMedia(options: GbpSyncOptions = {}): Promise<GbpSyncSummary> {
  const summary = emptySummary();

  let config: GbpConfig;
  if (options.config) {
    config = options.config;
  } else {
    const read = readGbpConfig();
    if (!read.ok) {
      return {
        ...summary,
        skipped: true,
        message: `GBP media sync is not configured. Set ${read.missing.join(", ")}.`,
      };
    }
    config = read.config;
  }

  const fetchImpl = options.fetchImpl ?? defaultFetch;
  const store = options.store ?? createSupabaseGbpStore(config.bucket);
  if (!store) {
    return {
      ...summary,
      skipped: true,
      message: "Supabase is not configured, so gallery media cannot be stored.",
    };
  }

  const tokenResult = await getGoogleAccessToken(config, fetchImpl);
  if (!tokenResult.ok) return { ...summary, message: tokenResult.message };

  const listResult = await listGbpMedia(config, tokenResult.token, fetchImpl);
  if (!listResult.ok) return { ...summary, message: listResult.message };

  summary.fetched = listResult.items.length;

  let existing;
  try {
    existing = await store.existingKeys();
  } catch {
    return { ...summary, message: "The gallery database could not be read." };
  }

  const fresh = dedupeNewItems(listResult.items, existing.names, existing.createTimes);
  // Newest first, so a new upload appears on the site soonest.
  fresh.sort((a, b) => Date.parse(b.createTime) - Date.parse(a.createTime));

  summary.existing = Math.max(0, summary.fetched - fresh.length);
  summary.candidates = fresh.length;

  const toProcess = fresh.slice(0, config.maxItems);
  summary.remaining = fresh.length - toProcess.length;

  for (const item of toProcess) {
    let outcome: "imported" | "duplicate" | "failed";
    try {
      outcome = await importItem(item, {
        config,
        store,
        fetchImpl,
        accessToken: tokenResult.token,
      });
    } catch {
      outcome = "failed";
    }

    if (outcome === "imported") {
      summary.imported += 1;
      if (item.mediaFormat === "VIDEO") summary.videos += 1;
      else summary.photos += 1;
    } else if (outcome === "duplicate") {
      summary.existing += 1;
    } else {
      summary.failed += 1;
    }
  }

  return {
    ...summary,
    ok: true,
    message: summary.failed > 0 ? `${summary.failed} item(s) will be retried on the next run.` : undefined,
  };
}
