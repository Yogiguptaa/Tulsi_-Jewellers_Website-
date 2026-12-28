/**
 * lib/gbp/media.ts — pure helpers for the GBP media sync (no network, no DB).
 */

import { GBP_CATEGORIES, type GbpCategory, type GbpMediaFormat } from "./types";
import type { GbpApiMediaItem } from "./google";

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "video/3gpp": "3gp",
};

const ALLOWED_EXT = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "heic",
  "heif",
  "mp4",
  "mov",
  "webm",
  "3gp",
]);

/** True only for an absolute https URL with a host. */
export function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

/** File extension for the uploaded copy, preferring the response content type. */
export function mediaExtension(
  contentType: string | null | undefined,
  url: string,
  fallback: string,
): string {
  const mime = (contentType ?? "").split(";")[0].trim().toLowerCase();
  const byMime = EXT_BY_MIME[mime];
  if (byMime) return byMime;

  try {
    const match = /\.([a-z0-9]{2,5})$/i.exec(new URL(url).pathname);
    const ext = match?.[1]?.toLowerCase();
    if (ext && ALLOWED_EXT.has(ext)) return ext;
  } catch {
    // fall through to the default
  }
  return fallback;
}

/**
 * Storage object path: /{category}/photos/{filename} or /{category}/videos/{filename}.
 * The category is checked against the fixed list; anything else becomes Other.
 */
export function mediaStoragePath(
  category: GbpCategory | string,
  format: GbpMediaFormat,
  filename: string,
): string {
  const safeCategory = (GBP_CATEGORIES as readonly string[]).includes(category)
    ? category
    : "Other";
  const safeFilename =
    filename
      .replace(/[^A-Za-z0-9._-]/g, "-")
      .replace(/^\.+/, "")
      .slice(0, 120) || "media";
  const folder = format === "VIDEO" ? "videos" : "photos";
  return `${safeCategory}/${folder}/${safeFilename}`;
}

/** Stable base filename from the Google media resource name. */
export function mediaBaseId(gbpName: string): string {
  const raw = gbpName.split("/").filter(Boolean).pop() ?? "item";
  const cleaned = raw.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
  return cleaned ? `gbp-${cleaned}` : "gbp-item";
}

/** Normalise a Google createTime into an ISO string, or null when unreadable. */
export function normalizeIsoTime(value: string): string | null {
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

/**
 * Drop items that are already stored, matching by Google resource name OR by
 * createTime (compared as timestamps, so formatting differences do not matter).
 * Duplicate names inside one page are also removed.
 */
export function dedupeNewItems(
  items: GbpApiMediaItem[],
  existingNames: Iterable<string>,
  existingCreateTimes: Iterable<string>,
): GbpApiMediaItem[] {
  const names = new Set(existingNames);
  const times = new Set<number>();
  for (const value of existingCreateTimes) {
    const ms = Date.parse(value);
    if (Number.isFinite(ms)) times.add(ms);
  }

  const seenNames = new Set<string>();
  const fresh: GbpApiMediaItem[] = [];
  for (const item of items) {
    if (seenNames.has(item.name)) continue;
    seenNames.add(item.name);
    if (names.has(item.name)) continue;

    const ms = Date.parse(item.createTime);
    if (Number.isFinite(ms) && times.has(ms)) continue;

    fresh.push(item);
  }
  return fresh;
}
