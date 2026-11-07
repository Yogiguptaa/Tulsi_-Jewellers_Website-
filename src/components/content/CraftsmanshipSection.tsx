"use client";

import { MessageCircle } from "lucide-react";
import { ROUTES, pick, whatsappHref } from "@/lib/config";
import { MEDIA_ASSETS } from "@/lib/catalogue/images";
import { CRAFT_DISCLOSURE, CRAFT_LEAD_KEY, CRAFT_STEPS } from "@/lib/content/craft";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { buttonClasses } from "@/components/ui/Button";
import CraftVideo from "@/components/media/CraftVideo";
import ProductMediaCard from "@/components/media/ProductMediaCard";
import MediaManifest from "@/components/media/MediaManifest";

/**
 * The Art of Fine Craftsmanship — an editorial walk through the jeweller's
 * bench: soldering, stone setting, chain work, polishing, finishing, tools.
 *
 * Every frame is a licensed, hands-only Pixabay photograph of goldsmith work,
 * and the section states plainly that it is illustrative, not the showroom's own
 * workshop. The lead frame is a CraftVideo, so the moment the owner supplies a
 * verified hands-only clip it plays there; until then it shows the photograph.
 */
export default function CraftsmanshipSection() {
  const { lang, t } = useLanguage();
  const wa = whatsappHref(
    "Hello Tulsi Jewellers, I would like to ask about a custom-made piece and the craftsmanship.",
  );
  const video =
    MEDIA_ASSETS.find((asset) => asset.kind === "video" && asset.category === "craft") ?? null;
  const keys = [CRAFT_LEAD_KEY, ...CRAFT_STEPS.map((step) => step.imageKey)];

  return (
    <section id="craftsmanship" className="relative overflow-hidden bg-charcoal text-ivory">
      {/* Warm light, not sparkle: one soft gold wash from the top left. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-gold-600/10 blur-3xl"
      />
      <div className="container-page relative py-16 sm:py-20">
        <header className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-gold-300">
            {t("craft.kicker")}
          </p>
          <h2 className="mt-3 font-[family-name:var(--font-display)] text-3xl leading-tight text-offwhite sm:text-4xl lg:text-5xl">
            {t("craft.title")}
          </h2>
          <span className="ornament mx-auto mt-4 text-gold-300" aria-hidden="true" />
          <p className="mt-4 text-sm leading-relaxed text-cream/75 sm:text-base">
            {t("craft.subtitle")}
          </p>
        </header>

        {/* Lead frame */}
        <figure className="relative mt-10 overflow-hidden border border-gold-600/30 shadow-lift">
          <div className="aspect-[16/10] sm:aspect-[21/9]">
            <CraftVideo
              video={video}
              posterKey={CRAFT_LEAD_KEY}
              alt={
                lang === "hi"
                  ? "सुनार की टॉर्च से सोने की चेन का लिंक सोल्डर करते हाथ"
                  : "Hands soldering a gold chain link with a jeweller's torch"
              }
              sizes="(min-width: 1024px) 88vw, 96vw"
            />
          </div>
          <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-charcoal via-charcoal/70 to-transparent p-5 pt-20 sm:p-7 sm:pt-28">
            <p className="font-[family-name:var(--font-display)] text-xl text-offwhite sm:text-2xl">
              {lang === "hi" ? "बेंच पर" : "At the bench"}
            </p>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-cream/75 sm:text-sm">
              {lang === "hi"
                ? "लौ, प्लायर और हाथ — जहाँ धातु गहने में बदलती है।"
                : "Flame, pliers and hand — where metal becomes a piece of jewellery."}
            </p>
          </figcaption>
        </figure>

        {/* The sequence */}
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CRAFT_STEPS.map((step, index) => (
            <li key={step.id}>
              <ProductMediaCard
                imageKey={step.imageKey}
                title={step.title}
                note={step.note}
                step={String(index + 1).padStart(2, "0")}
              />
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-xl space-y-3">
            <p className="text-xs leading-relaxed text-cream/60">{pick(CRAFT_DISCLOSURE, lang)}</p>
            <MediaManifest keys={keys} label={t("craft.creditsLabel")} />
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {wa ? (
              <a
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses("onDark", "lg")}
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                {t("craft.ask")}
              </a>
            ) : null}
            <a href={ROUTES.designs} className={buttonClasses("onDark", "lg")}>
              {t("craft.designs")}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
