"use client";

import Link from "next/link";
import { Calculator } from "lucide-react";
import { CONTACT, RATE_DISCLAIMER, ROUTES, telDisplay, telHref, whatsappHref } from "@/lib/config";
import type { RatesSnapshot } from "@/lib/rates/types";
import { useLanguage } from "@/components/providers/LanguageProvider";
import PageHero from "@/components/ui/PageHero";
import Notice from "@/components/ui/Notice";
import RateBoard from "@/components/rates/RateBoard";
import GoldCalculator from "@/components/rates/GoldCalculator";

/** /rates */
export function RatesView({ snapshot }: { snapshot: RatesSnapshot }) {
  const { t, lang } = useLanguage();
  const whatsapp = whatsappHref(
    lang === "hi"
      ? "नमस्ते, मुझे हीरे के दाम की जानकारी चाहिए।"
      : "Hello, I would like a diamond price quote.",
  );
  const phone = CONTACT.primaryPhone;

  return (
    <>
      <PageHero
        kicker={t("rates.kicker")}
        title={t("rates.title")}
        subtitle={t("rates.subtitle")}
        crumbs={[{ href: ROUTES.home, label: t("common.home") }, { label: t("nav.rates") }]}
      >
        <Link
          href="/rates/calculator"
          className="inline-flex items-center gap-2 rounded-sm bg-maroon px-4 py-2.5 text-sm font-medium text-offwhite hover:bg-maroon-700"
        >
          <Calculator className="h-4 w-4" aria-hidden="true" />
          {t("rates.openCalculator")}
        </Link>
      </PageHero>

      <section className="container-page space-y-8 py-12 sm:py-16">
        <RateBoard snapshot={snapshot} />

        <div className="space-y-4">
          <h2 className="font-[family-name:var(--font-display)] text-2xl text-maroon">
            {t("rates.calculatorTitle")}
          </h2>
          <p className="text-sm text-charcoal/70">{t("rates.calculatorSubtitle")}</p>
          <Link
            href="/rates/calculator"
            className="inline-flex items-center gap-2 rounded-sm bg-maroon px-5 py-2.5 text-sm font-medium text-offwhite hover:bg-maroon-700"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            {t("rates.openCalculator")}
          </Link>
        </div>

        {/* Diamonds are deliberately NOT automated: there is no public daily
            rate and the trade price lists are licensed. The card says so and
            sends the customer to the counter instead of inventing a price. */}
        <section className="border border-gold/25 bg-offwhite p-6 sm:p-8">
          <h2 className="font-[family-name:var(--font-display)] text-2xl text-maroon">
            {lang === "hi" ? "हीरे" : "Diamonds"}
          </h2>
          <p className="mt-3 max-w-2xl text-sm text-charcoal/75">
            {lang === "hi"
              ? "कीमत कैरेट, कट, रंग, क्लैरिटी और प्रमाणपत्र पर निर्भर करती है। कोटेशन के लिए शोरूम आएं या व्हाट्सएप पर पूछें।"
              : "Prices depend on carat, cut, colour, clarity and certification. Visit the store or enquire on WhatsApp for a quote."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {whatsapp ? (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-sm bg-maroon px-5 py-2.5 text-sm font-medium text-offwhite hover:bg-maroon-700"
              >
                {t("common.whatsapp")}
              </a>
            ) : null}
            <a
              href={telHref(phone)}
              className="inline-flex items-center gap-2 rounded-sm border border-gold/50 px-5 py-2.5 text-sm font-medium text-charcoal hover:bg-champagne/60"
            >
              {t("common.call")} {telDisplay(phone)}
            </a>
          </div>
        </section>

        <Notice tone="info" title={t("rates.disclaimerTitle")}>
          {RATE_DISCLAIMER}
        </Notice>
      </section>
    </>
  );
}

/** /rates/calculator */
export function CalculatorView({
  snapshot,
  providerNote,
}: {
  snapshot: RatesSnapshot;
  /** Resolved on the server: the client bundle cannot read non-public env vars. */
  providerNote: string | null;
}) {
  const { t } = useLanguage();

  return (
    <>
      <PageHero
        kicker={t("calc.kicker")}
        title={t("calc.title")}
        subtitle={t("calc.subtitle")}
        crumbs={[
          { href: ROUTES.home, label: t("common.home") },
          { href: ROUTES.rates, label: t("nav.rates") },
          { label: t("calc.title") },
        ]}
      />

      <section className="container-page space-y-6 py-12 sm:py-16">
        <GoldCalculator snapshot={snapshot} />
        <Notice tone="info" title={t("rates.disclaimerTitle")}>
          {RATE_DISCLAIMER}
        </Notice>
        {providerNote ? <p className="text-xs text-charcoal/70">{providerNote}</p> : null}
      </section>
    </>
  );
}
