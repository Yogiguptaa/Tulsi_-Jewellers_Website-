import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { assetForKey } from "@/lib/catalogue/images";

/**
 * MediaManifest — a compact, honest provenance list for a set of photographs.
 *
 * For each manifest key it prints the title, the creator, the library and a
 * link to the licence. It renders nothing for a key that has no manifest entry,
 * so a missing credit can never be silently hidden behind a picture.
 *
 * Used under editorial photography (the craftsmanship sequence) so a visitor can
 * see, in place, where each frame came from.
 */
export default function MediaManifest({
  keys,
  label,
}: {
  keys: readonly string[];
  /** Summary text for the disclosure toggle. */
  label: string;
}) {
  const assets = Array.from(new Set(keys))
    .map((key) => assetForKey(key))
    .filter((asset): asset is NonNullable<ReturnType<typeof assetForKey>> => Boolean(asset));

  if (assets.length === 0) return null;

  return (
    <details className="group border border-gold/25 bg-ivory/70">
      <summary className="cursor-pointer list-none px-4 py-3 text-xs font-medium text-charcoal/75 marker:hidden hover:text-maroon">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-gold-600 transition-transform group-open:rotate-90" />
          {label}
        </span>
      </summary>
      <ul className="divide-y divide-gold/15 border-t border-gold/20">
        {assets.map((asset) => (
          <li key={asset.key} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-2.5 text-[11px]">
            <span className="font-mono text-charcoal/60">{asset.src}</span>
            <span className="text-charcoal/80">{asset.credit.creator}</span>
            <span className="text-charcoal/55">· {asset.credit.provider}</span>
            {asset.credit.licenseUrl ? (
              <a
                href={asset.credit.licenseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto inline-flex items-center gap-1 text-maroon underline-offset-2 hover:underline"
              >
                {asset.credit.license}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : (
              <span className="ml-auto text-charcoal/55">{asset.credit.license}</span>
            )}
          </li>
        ))}
      </ul>
      <div className="border-t border-gold/15 px-4 py-2 text-[11px]">
        <Link href="/image-credits" className="text-maroon underline-offset-2 hover:underline">
          All image credits
        </Link>
      </div>
    </details>
  );
}
