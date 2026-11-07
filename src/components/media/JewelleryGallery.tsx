"use client";

import Photo from "@/components/catalogue/Photo";
import { imageAlt, imageFor } from "@/lib/catalogue/images";
import type { LocalizedText } from "@/lib/config";
import { pick } from "@/lib/config";
import { useLanguage } from "@/components/providers/LanguageProvider";

export type GalleryItem = {
  /** Manifest key. */
  key: string;
  /** Optional bilingual caption, shown under the photograph. */
  caption?: LocalizedText;
  /** Optional index label, e.g. "01". */
  step?: string;
};

/**
 * JewelleryGallery — one responsive, accessible grid for any set of manifest
 * photographs. It is deliberately dumb: it does not decide what a collection
 * contains, it only lays out the keys it is handed with alt text, sizes and
 * lazy loading already correct.
 *
 * Use it for collection plates, craft sequences and design strips so the same
 * image, caption and credit behaviour is guaranteed everywhere.
 */
export default function JewelleryGallery({
  items,
  columns = 3,
  gap = "gap-3",
  sizes,
  numbered = false,
}: {
  items: readonly GalleryItem[];
  columns?: 2 | 3 | 4;
  gap?: string;
  /** `sizes` for the widest cell; defaults follow `columns`. */
  sizes?: string;
  numbered?: boolean;
}) {
  const { lang } = useLanguage();
  if (items.length === 0) return null;

  const columnClass =
    columns === 2
      ? "sm:grid-cols-2"
      : columns === 4
        ? "grid-cols-2 sm:grid-cols-2 lg:grid-cols-4"
        : "grid-cols-2 lg:grid-cols-3";

  const defaultSizes =
    columns === 2
      ? "(min-width: 640px) 46vw, 92vw"
      : columns === 4
        ? "(min-width: 1024px) 23vw, 45vw"
        : "(min-width: 1024px) 31vw, 45vw";

  return (
    <ul className={`grid ${columnClass} ${gap}`}>
      {items.map((item, index) => (
        <li key={`${item.key}-${index}`} className="group min-w-0">
          <figure className="h-full overflow-hidden border border-gold/25 bg-offwhite">
            <span className="relative block aspect-[4/5] overflow-hidden bg-champagne/25">
              <Photo
                image={imageFor(item.key)}
                alt={pick(imageAlt(item.key, item.caption ?? { en: "", hi: "" }), lang)}
                sizes={sizes ?? defaultSizes}
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              />
              {numbered && item.step ? (
                <span className="absolute left-2 top-2 rounded-sm bg-maroon/85 px-2 py-0.5 text-[11px] font-semibold tracking-[0.14em] text-champagne">
                  {item.step}
                </span>
              ) : null}
            </span>
            {item.caption ? (
              <figcaption className="px-3 py-2 text-xs leading-snug text-charcoal/75">
                {pick(item.caption, lang)}
              </figcaption>
            ) : null}
          </figure>
        </li>
      ))}
    </ul>
  );
}
