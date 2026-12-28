/**
 * lib/gbp/classify.ts — Gemini Vision classification for one photo or poster.
 *
 * Model: gemini-2.5-flash, called through the REST API with a strict JSON
 * response schema: { "category": ..., "title": "short 4-word product title" }.
 *
 * The API key is sent in the `x-goog-api-key` header (never in the URL), so it
 * cannot leak through a proxy log line. The image is sent inline as base64.
 */

import { z } from "zod";
import { GBP_CATEGORIES, type GbpCategory } from "./types";
import { defaultFetch, GEMINI_ENDPOINT_BASE, GEMINI_MODEL, type FetchLike } from "./google";

export type GbpClassification = {
  category: GbpCategory;
  title: string;
};

export const CLASSIFICATION_PROMPT =
  "You sort jewellery photos for an Indian jewellery shop website. Look at the image and reply with JSON only. " +
  "category must be exactly one of: Rings, Necklaces, Earrings, Bangles, Bracelets, Mangalsutras, Other. " +
  "Use Other when the image does not clearly show jewellery. " +
  "title must be a short product title of at most 4 words in simple English, for example 'Gold Temple Necklace'. " +
  "Do not add prices, weights or claims.";

export const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    category: {
      type: "STRING",
      enum: [...GBP_CATEGORIES],
    },
    title: {
      type: "STRING",
    },
  },
  required: ["category", "title"],
  propertyOrdering: ["category", "title"],
} as const;

const classificationSchema = z.object({
  category: z.enum(GBP_CATEGORIES),
  title: z.string(),
});

const MAX_TITLE_WORDS = 4;

/** Collapse whitespace, strip quotes and keep at most four words. */
export function sanitizeTitle(raw: string, fallback = "Tulsi Jewellers item"): string {
  const cleaned = raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/["'`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const title = cleaned.split(" ").filter(Boolean).slice(0, MAX_TITLE_WORDS).join(" ");
  const result = title.slice(0, 80).trim();
  return result.length > 0 ? result : fallback;
}

function fallbackClassification(fallbackTitle: string): GbpClassification {
  return { category: "Other", title: sanitizeTitle(fallbackTitle) };
}

/** Parse the model's JSON text. Bad or missing output becomes Other + fallback title. */
export function parseClassification(text: string, fallbackTitle: string): GbpClassification {
  if (!text) return fallbackClassification(fallbackTitle);
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return fallbackClassification(fallbackTitle);

  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return fallbackClassification(fallbackTitle);
  }

  const parsed = classificationSchema.safeParse(raw);
  if (!parsed.success) return fallbackClassification(fallbackTitle);

  return {
    category: parsed.data.category,
    title: sanitizeTitle(parsed.data.title, sanitizeTitle(fallbackTitle)),
  };
}

function extractResponseText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const candidates = (payload as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates)) return "";
  const parts = (candidates[0] as { content?: { parts?: unknown } } | undefined)?.content?.parts;
  if (!Array.isArray(parts)) return "";
  const texts: string[] = [];
  for (const part of parts) {
    if (!part || typeof part !== "object") continue;
    const { text, thought } = part as { text?: unknown; thought?: unknown };
    if (thought === true) continue;
    if (typeof text === "string" && text.length > 0) texts.push(text);
  }
  return texts.join("").trim();
}

/**
 * Send the image bytes to Gemini and return a validated category and title.
 * Throws only on transport / HTTP failure so the caller can retry on the next run.
 */
export async function classifyMediaImage(args: {
  apiKey: string;
  bytes: Uint8Array;
  mimeType: string;
  fallbackTitle: string;
  fetchImpl?: FetchLike;
}): Promise<GbpClassification> {
  const fetchImpl = args.fetchImpl ?? defaultFetch;
  const body = {
    contents: [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              mimeType: args.mimeType,
              data: Buffer.from(args.bytes).toString("base64"),
            },
          },
          { text: CLASSIFICATION_PROMPT },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: GEMINI_RESPONSE_SCHEMA,
      temperature: 0.1,
      maxOutputTokens: 200,
    },
  };

  let response: Response;
  try {
    response = await fetchImpl(`${GEMINI_ENDPOINT_BASE}/${GEMINI_MODEL}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": args.apiKey,
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    throw new Error("Gemini request could not be made.");
  }

  if (!response.ok) {
    throw new Error(`Gemini request failed (HTTP ${response.status}).`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Gemini response was not valid JSON.");
  }

  return parseClassification(extractResponseText(payload), args.fallbackTitle);
}
