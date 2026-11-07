# Media audit — visual redesign pass

Audit date: 7 November 2026
Scope: every photograph and video reference used by the storefront.

## Method

1. Enumerated `public/media/manifest.json` (the only image source components
   read) and every `imageFor` / `imageSrc` / `fallbackKey` / `MEDIA_ASSETS`
   reference in `src/`.
2. Searched alt text and keys for person-centric wording
   (`bride`, `woman`, `women`, `girl`, `model`, `portrait`, `person`, `people`,
   `wearing`, `man`, `female`).
3. Reviewed each stock photograph visually before it entered the manifest.
4. Checked licences: only CC0, public domain, CC BY, CC BY-SA and the Pixabay
   Content License. No NC/ND asset is used.
5. Searched the available licensed video libraries for genuine hands-only
   goldsmith footage (see "Video status" below).

## Result

* 37 assets in the manifest, across 10 categories.
* **0 assets** flagged for model, portrait, bride, woman or person wording.
* Providers: Wikimedia Commons, Pixabay.
* No AI-generated imagery. No watermarks. No visible faces.

| Category | Count |
|---|---|
| necklaces | 5 |
| gemstones | 6 |
| bangles | 4 |
| rings | 4 |
| earrings | 3 |
| silver | 3 |
| coins | 2 |
| showroom | 2 |
| chains | 1 |
| craft | 7 |

## Unsuitable photographs replaced

The previous pass already removed three female/bride photographs from
`public/media/stock/` and the manifest:

* `bridePortrait.jpg`
* `brideDetail.jpg`
* `bridalJewelleryIndia.jpg`

Every design that referenced them now shows a jewellery-object photograph only.
No design or collection page renders a person.

## New assets added in this pass

Seven genuine, hands-only goldsmith bench photographs (Pixabay Content
License), stored as optimized WebP under `public/media/craft/`:

| Key | File | Creator | Source |
|---|---|---|---|
| craftWorkbench | craftWorkbench.webp | zapCulture | pixabay.com/photos/goldsmith-workshop-do-it-yourself-5909681/ |
| craftPolishing | craftPolishing.webp | danielkirsch | pixabay.com/photos/jewellery-brilliant-polishing-4603232/ |
| craftStoneSetting | craftStoneSetting.webp | danielkirsch | pixabay.com/photos/jewellery-brilliant-stud-earrings-4603231/ |
| craftChainWork | craftChainWork.webp | photosforyou | pixabay.com/photos/hand-industry-workers-handmade-3278027/ |
| craftBuffing | craftBuffing.webp | karnbadjatia | pixabay.com/photos/jewelry-manufacturing-manufacturing-1381501/ |
| craftSoldering | craftSoldering.webp | danielkirsch | pixabay.com/photos/jewellery-soldering-chain-goldsmith-4603233/ |
| craftBurrs | craftBurrs.webp | danielkirsch | pixabay.com/photos/milling-cutters-ball-milling-cutter-4690151/ |

Every entry records provider, creator, licence, licence URL, source page and
source file in the manifest, and is printed on `/image-credits`.

## Video status

No genuine, hands-only goldsmith **video** could be sourced from the licensed
libraries available to this project (Pixabay video; no Pexels key configured).
Pixabay's jewellery video results are model hands, abstract gemstone renders,
or unrelated footage — all excluded under the no-models / no-AI rules.

Rather than dress stock footage up as the showroom's own workshop:

* the "Art of Fine Craftsmanship" section ships as a curated sequence of the
  seven genuine hands-only **bench photographs** above;
* the lead frame uses the `CraftVideo` component, which will play a verified
  clip the moment one is supplied (drop an MP4/WebM in `public/media/`, register
  it in the manifest with `kind: "video"` and `category: "craft"`);
* the section states plainly, in both languages, that the photographs are
  illustrative licensed stock and **not** the Tulsi Jewellers workshop.

## Optimization

* All new photographs are WebP at ≤1600 px on the long edge.
* `next/image` serves responsive widths; `sizes` is set per gallery column count.
* All gallery images are lazy-loaded with blur placeholders (except the single
  LCP hero image, which uses `preload`).
* Craft videos, when present, use `preload="none"`, a poster and a visible
  play/pause control; reduced-motion visitors never download the video.

## Components introduced

* `src/components/media/CraftVideo.tsx` — muted, looping, poster-backed clip with
  reduced-motion and data-conscious defaults.
* `src/components/media/JewelleryGallery.tsx` — responsive manifest-key gallery,
  used on design style pages.
* `src/components/media/ProductMediaCard.tsx` — photograph + name + note + one
  action, no price or stock claim.
* `src/components/media/MediaManifest.tsx` — in-place source and licence record
  for a set of photographs.
* `src/lib/content/craft.ts` — the curated craft sequence and disclosure.
* `src/components/content/CraftsmanshipSection.tsx` — the section itself.

## Google Maps

The business share link `https://share.google/Bj2WROz8nXP0pRtjf` is the default
for `CONTACT.mapsLink`, so every "Get directions" control (Visit page, About,
Footer) resolves to the same listing. The address search remains a fallback only
when no valid link is configured.
