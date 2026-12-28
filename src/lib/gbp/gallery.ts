/**
 * lib/gbp/gallery.ts — SERVER-ONLY public read of synced gallery items.
 *
 * Uses the anon Supabase client (the `gbp_media` table has a public SELECT
 * policy) so the page can be cached. Returns an empty list, never invented
 * items, when Supabase is not configured, the migration has not been run or
 * the read fails. Tagged so the sync route can revalidate it after an import.
 */

import { cacheLife, cacheTag } from "next/cache";
import { publicSupabase } from "@/lib/supabase/public";
import {
  GBP_CATEGORIES,
  GBP_MEDIA_TAG,
  isGbpMediaFormat,
  type GbpCategory,
  type GbpGalleryItem,
} from "./types";

type GalleryRow = {
  id: string;
  title: string | null;
  category: string | null;
  media_format: string | null;
  permanent_url: string | null;
  thumbnail_url: string | null;
  gbp_create_time: string | null;
};

function toItem(row: GalleryRow): GbpGalleryItem | null {
  if (typeof row.id !== "string" || typeof row.permanent_url !== "string") return null;
  if (!/^https:\/\//i.test(row.permanent_url)) return null;

  const category: GbpCategory = (GBP_CATEGORIES as readonly string[]).includes(
    row.category ?? "",
  )
    ? (row.category as GbpCategory)
    : "Other";

  const mediaFormat = isGbpMediaFormat(row.media_format) ? row.media_format : "PHOTO";

  const thumbnailUrl =
    typeof row.thumbnail_url === "string" && /^https:\/\//i.test(row.thumbnail_url)
      ? row.thumbnail_url
      : null;

  return {
    id: row.id,
    title: (row.title ?? "").trim() || "Tulsi Jewellers",
    category,
    mediaFormat,
    permanentUrl: row.permanent_url,
    thumbnailUrl,
    createTime: row.gbp_create_time ?? "",
  };
}

export async function getGalleryMedia(): Promise<GbpGalleryItem[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(GBP_MEDIA_TAG);

  const supabase = publicSupabase();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from("gbp_media")
      .select("id, title, category, media_format, permanent_url, thumbnail_url, gbp_create_time")
      .order("gbp_create_time", { ascending: false })
      .limit(500);

    if (error || !data) return [];

    return (data as unknown as GalleryRow[])
      .map(toItem)
      .filter((item): item is GbpGalleryItem => item !== null);
  } catch {
    return [];
  }
}
