"use client";

import { formatDate, formatINR } from "@/lib/rates/format";
import { useLanguage } from "@/components/providers/LanguageProvider";
import type { RateHistory } from "@/lib/rates/history";

/** Columns shown in the short history table. */
const COLUMNS = [
  { key: "gold:999:INR_PER_10_GRAM", label: "24K / 999", unitKey: "rates.unitPer10g" },
  { key: "gold:916:INR_PER_10_GRAM", label: "22K / 916", unitKey: "rates.unitPer10g" },
  { key: "silver:999:INR_PER_KG", label: "Silver 999", unitKey: "rates.unitPerKg" },
] as const;

/**
 * Daily rate history for the last days, newest first. Rendered only from real
 * daily values; a day with no value shows a dash, never a guessed number.
 */
export default function RateHistoryTable({ history }: { history: RateHistory }) {
  const { lang, t } = useLanguage();

  if (!history.available || history.rows.length === 0) return null;

  const rows = [...history.rows].reverse();

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-2xl text-maroon">
          {t("rates.historyTitle")}
        </h2>
        <p className="mt-1 text-sm text-charcoal/70">
          {t("rates.historyRange", { days: history.days })}
        </p>
      </div>

      <div
        role="region"
        aria-label={t("rates.historyTitle")}
        tabIndex={0}
        className="overflow-x-auto border border-gold/25 bg-offwhite"
      >
        <table className="w-full min-w-[34rem] border-collapse text-sm">
          <caption className="sr-only">{t("rates.historyTitle")}</caption>
          <thead>
            <tr className="border-b border-gold/25 bg-champagne/25 text-left text-[11px] uppercase tracking-[0.12em] text-charcoal/70">
              <th scope="col" className="px-4 py-3 font-semibold">
                {t("rates.date")}
              </th>
              {COLUMNS.map((column) => (
                <th key={column.key} scope="col" className="px-4 py-3 font-semibold">
                  {column.label}
                  <span className="block text-[10px] font-normal normal-case tracking-normal text-charcoal/70">
                    {t(column.unitKey)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gold/20">
            {rows.map((row) => (
              <tr key={row.date}>
                <th scope="row" className="px-4 py-3 text-left font-medium text-charcoal" suppressHydrationWarning>
                  {formatDate(`${row.date}T00:00:00.000Z`, lang)}
                </th>
                {COLUMNS.map((column) => {
                  const value = row.values[column.key];
                  return (
                    <td key={column.key} className="px-4 py-3 text-charcoal">
                      {typeof value === "number" && value > 0
                        ? `₹ ${formatINR(value)}`
                        : t("rates.noValue")}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
