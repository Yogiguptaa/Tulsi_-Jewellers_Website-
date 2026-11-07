"use client";

import Link from "next/link";
import Photo from "@/components/catalogue/Photo";
import { imageAlt, imageFor } from "@/lib/catalogue/images";
import { pick, type LocalizedText } from "@/lib/config";
import { useLanguage } from "@/components/providers/LanguageProvider";

/**
 * ProductMediaCard — a photograph with a name, a short note and one action.
 *
 * The action is either a link to a style/collection page or a WhatsApp enquiry.
 * It never shows a price, a weight or an "add to cart": those are either final
 * at the counter or belong to real inventory, and a style card is neither.
 */
export default function ProductMediaCard({
  imageKey,
  title,
  note,
  href,
  action,
  step,
  sizes = "(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw",
}: {
  imageKey: string;
  title: LocalizedText;
  note?: LocalizedText;
  /** Internal link target. */
  href?: string;
  /** External enquiry link (WhatsApp). */
  action?: { href: string; label: string };
  /** Optional step badge, e.g. "01". */
  step?: string;
  sizes?: string;
}) {
  const { lang } = useLanguage();
  const body = (
    <>
      <span className="relative block aspect-[4/3] overflow-hidden bg-champagne/25">
        <Photo
          image={imageFor(imageKey)}
          alt={pick(imageAlt(imageKey, title), lang)}
          sizes={sizes}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        {step ? (
          <span className="absolute left-2 top-2 rounded-sm bg-maroon/85 px-2 py-0.5 text-[11px] font-semibold tracking-[0.14em] text-champagne">
            {step}
          </span>
        ) : null}
      </span>
      <span className="block px-3.5 py-3">
        <span className="block font-[family-name:var(--font-display)] text-base leading-snug text-maroon">
          {pick(title, lang)}
        </span>
        {note ? (
          <span className="mt-1 block text-xs leading-relaxed text-charcoal/70">
            {pick(note, lang)}
          </span>
        ) : null}
      </span>
    </>
  );

  return (
    <figure className="group flex h-full flex-col overflow-hidden border border-gold/25 bg-offwhite">
      {href ? (
        <Link href={href} className="flex h-full flex-col">
          {body}
        </Link>
      ) : (
        <div className="flex h-full flex-col">{body}</div>
      )}
      {action ? (
        <a
          href={action.href}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto border-t border-gold/20 px-3.5 py-2 text-[11px] font-medium text-maroon underline-offset-2 hover:underline"
        >
          {action.label}
        </a>
      ) : null}
    </figure>
  );
}
