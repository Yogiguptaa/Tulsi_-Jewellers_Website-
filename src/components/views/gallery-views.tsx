"use client";

import { useMemo, useState } from "react";
import { Film, Image as ImageIcon } from "lucide-react";
import { ROUTES } from "@/lib/config";
import type { Lang } from "@/lib/config";
import type { TranslationKey } from "@/lib/i18n";
import { useLanguage } from "@/components/providers/LanguageProvider";
import PageHero from "@/components/ui/PageHero";
import {
  GBP_CATEGORIES,
  type GbpCategory,
  type GbpGalleryItem,
} from "@/lib/gbp/types";
import {
  filterGalleryItems,
  groupGalleryItems,
  type GalleryCategoryFilter,
  type GalleryMediaFilter,
} from "@/lib/gbp/gallery-model";

const CATEGORY_KEYS: Record<GbpCategory, TranslationKey> = {
  Rings: "gallery.category.rings",
  Necklaces: "gallery.category.necklaces",
  Earrings: "gallery.category.earrings",
  Bangles: "gallery.category.bangles",
  Bracelets: "gallery.category.bracelets",
  Mangalsutras: "gallery.category.mangalsutras",
  Other: "gallery.category.other",
};

const MEDIA_FILTERS: Array<{ value: GalleryMediaFilter; label: TranslationKey }> = [
  { value: "ALL", label: "gallery.allMedia" },
  { value: "PHOTO", label: "gallery.photosOnly" },
  { value: "VIDEO", label: "gallery.videosOnly" },
];

function chipClass(active: boolean): string {
  return `inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
    active
      ? "border-maroon bg-maroon text-offwhite"
      : "border-gold/50 bg-offwhite text-charcoal hover:bg-champagne/60"
  }`;
}

function formatDate(value: string, lang: Lang): string {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return "";
  try {
    return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(new Date(ms));
  } catch {
    return "";
  }
}

function MediaCard({ item }: { item: GbpGalleryItem }) {
  const { t, lang } = useLanguage();
  const date = formatDate(item.createTime, lang);

  return (
    <article className="overflow-hidden rounded-xl border border-charcoal/10 bg-offwhite/80">
      <div className="relative aspect-[4/3] w-full bg-charcoal/5">
        {item.mediaFormat === "VIDEO" ? (
          <video
            controls
            playsInline
            preload="metadata"
            poster={item.thumbnailUrl ?? undefined}
            aria-label={item.title}
            className="h-full w-full object-cover"
          >
            <source src={item.permanentUrl} />
          </video>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- gallery files live on the project's Supabase Storage host
          <img
            src={item.permanentUrl}
            alt={item.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        )}
        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-ink/75 px-2 py-0.5 text-[11px] font-medium text-cream">
          {item.mediaFormat === "VIDEO" ? (
            <Film className="h-3 w-3" aria-hidden="true" />
          ) : (
            <ImageIcon className="h-3 w-3" aria-hidden="true" />
          )}
          {t(item.mediaFormat === "VIDEO" ? "gallery.video" : "gallery.photo")}
        </span>
      </div>
      <div className="space-y-1 p-3">
        <h3 className="text-sm font-medium text-charcoal">{item.title}</h3>
        {date ? (
          <p className="text-xs text-charcoal/60">{t("gallery.updated", { date })}</p>
        ) : null}
      </div>
    </article>
  );
}

/** /gallery — category sections with category tabs and a media-type toggle. */
export function GalleryView({ items }: { items: GbpGalleryItem[] }) {
  const { t } = useLanguage();
  const [category, setCategory] = useState<GalleryCategoryFilter>("All");
  const [media, setMedia] = useState<GalleryMediaFilter>("ALL");

  const sections = useMemo(
    () => groupGalleryItems(filterGalleryItems(items, category, media)),
    [items, category, media],
  );

  return (
    <>
      <PageHero
        kicker={t("gallery.kicker")}
        title={t("gallery.title")}
        subtitle={t("gallery.subtitle")}
        crumbs={[{ href: ROUTES.home, label: t("common.home") }, { label: t("nav.gallery") }]}
      />

      <section className="container-page space-y-8 py-12 sm:py-16">
        {items.length === 0 ? (
          <div className="rounded-xl border border-charcoal/10 bg-offwhite/80 p-8 text-center">
            <h2 className="font-[family-name:var(--font-display)] text-2xl text-maroon">
              {t("gallery.emptyTitle")}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-charcoal/75">
              {t("gallery.emptyBody")}
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("gallery.filterCategory")}>
                <button
                  type="button"
                  aria-pressed={category === "All"}
                  onClick={() => setCategory("All")}
                  className={chipClass(category === "All")}
                >
                  {t("gallery.allCategories")}
                </button>
                {GBP_CATEGORIES.map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={category === name}
                    onClick={() => setCategory(name)}
                    className={chipClass(category === name)}
                  >
                    {t(CATEGORY_KEYS[name])}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("gallery.filterMedia")}>
                {MEDIA_FILTERS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={media === option.value}
                    onClick={() => setMedia(option.value)}
                    className={chipClass(media === option.value)}
                  >
                    {t(option.label)}
                  </button>
                ))}
              </div>
            </div>

            {sections.length === 0 ? (
              <p className="rounded-xl border border-charcoal/10 bg-offwhite/70 p-6 text-center text-sm text-charcoal/70">
                {t("gallery.emptyFilter")}
              </p>
            ) : (
              <div className="space-y-12">
                {sections.map((section) => (
                  <section
                    key={section.category}
                    id={`gallery-${section.category.toLowerCase()}`}
                    className="space-y-4"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-gold/30 pb-2">
                      <h2 className="font-[family-name:var(--font-display)] text-2xl text-maroon">
                        {t(CATEGORY_KEYS[section.category])}
                      </h2>
                      <span className="text-xs text-charcoal/60">{section.items.length}</span>
                    </div>
                    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {section.items.map((item) => (
                        <li key={item.id} className="w-full">
                          <MediaCard item={item} />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
