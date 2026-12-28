/**
 * lib/gbp/gallery-model.ts — pure gallery sorting, filtering and grouping.
 * Shared by the gallery view and the unit tests.
 */

import { GBP_CATEGORIES, type GbpCategory, type GbpGalleryItem } from "./types";

export type GalleryCategoryFilter = "All" | GbpCategory;
export type GalleryMediaFilter = "ALL" | "PHOTO" | "VIDEO";

/** Newest createTime first. Invalid or equal times fall back to string order. */
export function sortGalleryNewestFirst(items: GbpGalleryItem[]): GbpGalleryItem[] {
  return [...items].sort((a, b) => {
    const aMs = Date.parse(a.createTime);
    const bMs = Date.parse(b.createTime);
    if (Number.isFinite(aMs) && Number.isFinite(bMs) && aMs !== bMs) return bMs - aMs;
    return b.createTime.localeCompare(a.createTime);
  });
}

export function filterGalleryItems(
  items: GbpGalleryItem[],
  category: GalleryCategoryFilter,
  media: GalleryMediaFilter,
): GbpGalleryItem[] {
  return sortGalleryNewestFirst(items).filter(
    (item) =>
      (category === "All" || item.category === category) &&
      (media === "ALL" || item.mediaFormat === media),
  );
}

/** Group into fixed category order; empty categories are left out. */
export function groupGalleryItems(
  items: GbpGalleryItem[],
): Array<{ category: GbpCategory; items: GbpGalleryItem[] }> {
  const sorted = sortGalleryNewestFirst(items);
  return GBP_CATEGORIES.map((category) => ({
    category,
    items: sorted.filter((item) => item.category === category),
  })).filter((group) => group.items.length > 0);
}
