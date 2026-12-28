/**
 * lib/gbp/types.ts — shared, dependency-free types for the GBP media gallery.
 *
 * Safe to import from client components: no environment access, no database
 * client, no server-only modules.
 */

/** Fixed category list requested for the gallery and the Gemini classifier. */
export const GBP_CATEGORIES = [
  "Rings",
  "Necklaces",
  "Earrings",
  "Bangles",
  "Bracelets",
  "Mangalsutras",
  "Other",
] as const;

export type GbpCategory = (typeof GBP_CATEGORIES)[number];

/** Google Business Profile media formats that the sync accepts. */
export const GBP_MEDIA_FORMATS = ["PHOTO", "VIDEO"] as const;
export type GbpMediaFormat = (typeof GBP_MEDIA_FORMATS)[number];

/** Cache tag for the public gallery read. Revalidated after an import. */
export const GBP_MEDIA_TAG = "gbp-media";

/** One gallery item as the frontend renders it. */
export type GbpGalleryItem = {
  id: string;
  title: string;
  category: GbpCategory;
  mediaFormat: GbpMediaFormat;
  /** Permanent Storage URL of the photo or video file. */
  permanentUrl: string;
  /** Permanent Storage poster URL for a video; equals permanentUrl for a photo. */
  thumbnailUrl: string | null;
  /** Original Google Business Profile createTime, ISO string. */
  createTime: string;
};

export function isGbpCategory(value: unknown): value is GbpCategory {
  return typeof value === "string" && (GBP_CATEGORIES as readonly string[]).includes(value);
}

export function isGbpMediaFormat(value: unknown): value is GbpMediaFormat {
  return value === "PHOTO" || value === "VIDEO";
}
