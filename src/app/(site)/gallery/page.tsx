import type { Metadata } from "next";
import { getGalleryMedia } from "@/lib/gbp/gallery";
import { breadcrumbJsonLd, buildMetadata, jsonLdGraph } from "@/lib/seo";
import { GalleryView } from "@/components/views/gallery-views";
import JsonLd from "@/components/seo/JsonLd";

export const metadata: Metadata = buildMetadata({
  title: "Photo & Video Gallery | Tulsi Jewellers, Nagpur",
  description:
    "Photos and videos from Tulsi Jewellers, Nagpur — rings, necklaces, earrings, bangles, bracelets and mangalsutras, grouped by category.",
  path: "/gallery",
  keywords: [
    "Tulsi Jewellers gallery",
    "jewellery photos Nagpur",
    "gold jewellery videos",
    "mangalsutra photos",
    "bangles collection Nagpur",
  ],
});

export default async function GalleryPage() {
  const items = await getGalleryMedia();

  return (
    <>
      <JsonLd
        data={jsonLdGraph([
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Gallery", path: "/gallery" },
          ]),
        ])}
      />
      <GalleryView items={items} />
    </>
  );
}
