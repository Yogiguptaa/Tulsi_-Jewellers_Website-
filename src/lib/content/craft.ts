/**
 * lib/content/craft.ts — the "Art of Fine Craftsmanship" sequence.
 *
 * WHAT THIS IS
 * ────────────
 * An editorial explainer of the bench steps behind a piece of fine jewellery:
 * soldering, stone setting, chain work, shaping, polishing and finishing. Each
 * step pairs a genuine, hands-only workshop photograph (a manifest key) with a
 * plain description of what happens at that stage.
 *
 * WHAT IT IS NOT
 * ──────────────
 * It is not a claim about the Tulsi Jewellers workshop. Every photograph is
 * licensed stock from Pixabay, credited on /image-credits and in
 * public/media/manifest.json, and the section says so in plain words. No faces,
 * no models, no watermarks: only hands, tools and metal.
 *
 * No price, weight, stock or certification appears here — the steps describe a
 * craft, not inventory.
 */

import type { LocalizedText } from "@/lib/config";

export type CraftStep = {
  /** Stable id for React keys and analytics. */
  id: string;
  /** Manifest image key for the step photograph. */
  imageKey: string;
  /** Short name of the bench stage. */
  title: LocalizedText;
  /** One or two sentences on what the stage does. */
  note: LocalizedText;
};

/** The lead frame: the single photograph that opens the section. */
export const CRAFT_LEAD_KEY = "craftSoldering";

export const CRAFT_STEPS: readonly CraftStep[] = [
  {
    id: "soldering",
    imageKey: "craftSoldering",
    title: { en: "Soldering", hi: "सोल्डरिंग" },
    note: {
      en: "A fine flame joins link to link. The joint has to hold for decades without showing where it was made.",
      hi: "बारीक लौ कड़ी को कड़ी से जोड़ती है। जोड़ दशकों टिकना चाहिए और दिखना भी नहीं चाहिए कि कहाँ बना।",
    },
  },
  {
    id: "stone-setting",
    imageKey: "craftStoneSetting",
    title: { en: "Stone setting", hi: "पत्थर जड़ाई" },
    note: {
      en: "A stone is seated and the metal pressed around it by hand, so the setting grips the stone and not the other way round.",
      hi: "पत्थर को बैठाकर उसके चारों ओर धातु हाथ से दबाई जाती है, ताकि जड़ाई पत्थर को थामे, उलटा न हो।",
    },
  },
  {
    id: "chain-work",
    imageKey: "craftChainWork",
    title: { en: "Chain and link work", hi: "चेन और कड़ी का काम" },
    note: {
      en: "Links are opened, aligned and closed by hand. A fine chain is judged by how evenly it falls, not by its weight.",
      hi: "कड़ियाँ हाथ से खोली, सीधी और बंद की जाती हैं। महीन चेन उसके बराबर गिरने से आँकी जाती है, वज़न से नहीं।",
    },
  },
  {
    id: "polishing",
    imageKey: "craftPolishing",
    title: { en: "Polishing", hi: "पॉलिश" },
    note: {
      en: "A soft wheel brings up the surface without rounding the edges. Polishing is where a piece starts to look finished.",
      hi: "मुलायम चक्र सतह चमकाता है पर किनारों को गोल नहीं करता। पॉलिश में ही गहना तैयार दिखने लगता है।",
    },
  },
  {
    id: "buffing",
    imageKey: "craftBuffing",
    title: { en: "Buffing and finishing", hi: "बफिंग और फिनिश" },
    note: {
      en: "The last pass removes the marks of every step before it. A matte or antique finish is a deliberate choice made here.",
      hi: "आख़िरी चरण पिछले हर काम के निशान मिटाता है। मैट या एंटीक फिनिश यहीं जानबूझकर चुनी जाती है।",
    },
  },
  {
    id: "bench",
    imageKey: "craftWorkbench",
    title: { en: "The bench", hi: "कार्यशाला" },
    note: {
      en: "Files, pliers, saws and mops, each in reach. Most of a piece is made at a bench like this, not by a machine.",
      hi: "रेती, प्लायर, आरी और मॉप, सब हाथ के पास। ज़्यादातर गहना ऐसी ही बेंच पर बनता है, मशीन से नहीं।",
    },
  },
  {
    id: "tools",
    imageKey: "craftBurrs",
    title: { en: "Cutting and burrs", hi: "कटाई और बर" },
    note: {
      en: "Burrs cut the seat a stone sits in. A fraction of a millimetre decides whether the stone stays flush and secure.",
      hi: "बर वह सीट काटते हैं जिसमें पत्थर बैठता है। मिलीमीटर का एक अंश तय करता है कि पत्थर बराबर और मज़बूत रहे।",
    },
  },
] as const;

/** The honesty line printed under the sequence. */
export const CRAFT_DISCLOSURE = {
  en: "These are licensed photographs of goldsmith bench work from Pixabay, shown to explain the craft. They are not photographs of the Tulsi Jewellers workshop.",
  hi: "ये पिक्साबे से लिए गए सुनार के कार्यशाला-कार्य की लाइसेंस-प्राप्त तस्वीरें हैं, जो कारीगरी समझाने के लिए दिखाई गई हैं। ये तुलसी ज्वैलर्स की कार्यशाला की तस्वीरें नहीं हैं।",
} as const;
