import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { normalizeAccountId, normalizeLocationId, readGbpConfig, type GbpConfig } from "@/lib/gbp/env";
import {
  GBP_API_BASE,
  GEMINI_ENDPOINT_BASE,
  GEMINI_MODEL,
  GOOGLE_TOKEN_ENDPOINT,
  getGoogleAccessToken,
  listGbpMedia,
  resetGoogleTokenCache,
  type FetchLike,
} from "@/lib/gbp/google";
import {
  CLASSIFICATION_PROMPT,
  GEMINI_RESPONSE_SCHEMA,
  classifyMediaImage,
  parseClassification,
  sanitizeTitle,
} from "@/lib/gbp/classify";
import {
  dedupeNewItems,
  isHttpsUrl,
  mediaBaseId,
  mediaExtension,
  mediaStoragePath,
  normalizeIsoTime,
} from "@/lib/gbp/media";
import {
  filterGalleryItems,
  groupGalleryItems,
  sortGalleryNewestFirst,
} from "@/lib/gbp/gallery-model";
import { syncGbpMedia } from "@/lib/gbp/sync";
import type { GbpMediaRecord, GbpStore } from "@/lib/gbp/store";
import type { GbpGalleryItem } from "@/lib/gbp/types";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function binaryResponse(text: string, contentType: string): Response {
  return new Response(new Blob([text]), {
    status: 200,
    headers: { "content-type": contentType, "content-length": String(text.length) },
  });
}

function authHeader(init?: RequestInit): string | null {
  return (init?.headers as Record<string, string> | undefined)?.Authorization ?? null;
}

beforeEach(() => {
  resetGoogleTokenCache();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GBP env config", () => {
  it("lists missing variable names and never values", () => {
    const result = readGbpConfig({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.missing).toEqual([
        "GOOGLE_CLIENT_ID",
        "GOOGLE_CLIENT_SECRET",
        "GOOGLE_REFRESH_TOKEN",
        "GBP_ACCOUNT_ID",
        "GBP_LOCATION_ID",
        "GEMINI_API_KEY",
      ]);
    }
  });

  it("reads a full config, strips id prefixes and applies defaults", () => {
    const result = readGbpConfig({
      GOOGLE_CLIENT_ID: "cid",
      GOOGLE_CLIENT_SECRET: "csecret",
      GOOGLE_REFRESH_TOKEN: "refresh",
      GBP_ACCOUNT_ID: "accounts/123",
      GBP_LOCATION_ID: "locations/456",
      GEMINI_API_KEY: "gem",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.config.accountId).toBe("123");
      expect(result.config.locationId).toBe("456");
      expect(result.config.bucket).toBe("product-images");
      expect(result.config.maxItems).toBe(10);
    }
  });

  it("caps GBP_SYNC_MAX_ITEMS at 25 and normalises ids", () => {
    expect(normalizeAccountId(" accounts/99/ ")).toBe("99");
    expect(normalizeLocationId("locations/77")).toBe("77");
    const result = readGbpConfig({
      GOOGLE_CLIENT_ID: "cid",
      GOOGLE_CLIENT_SECRET: "csecret",
      GOOGLE_REFRESH_TOKEN: "refresh",
      GBP_ACCOUNT_ID: "1",
      GBP_LOCATION_ID: "2",
      GEMINI_API_KEY: "gem",
      GBP_SYNC_MAX_ITEMS: "999",
      GBP_MEDIA_BUCKET: "custom-bucket",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.config.maxItems).toBe(25);
      expect(result.config.bucket).toBe("custom-bucket");
    }
  });
});

describe("Google OAuth and media list", () => {
  it("refreshes an access token once and caches it", async () => {
    const config = { clientId: "cid", clientSecret: "secret", refreshToken: "refresh-1" };
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetchImpl: FetchLike = async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ access_token: "tok-1", expires_in: 3600 });
    };

    const first = await getGoogleAccessToken(config, fetchImpl);
    expect(first).toEqual({ ok: true, token: "tok-1" });
    expect(calls[0].url).toBe(GOOGLE_TOKEN_ENDPOINT);
    expect(calls[0].init?.method).toBe("POST");
    expect(String(calls[0].init?.body)).toContain("grant_type=refresh_token");

    const second = await getGoogleAccessToken(config, fetchImpl);
    expect(second).toEqual({ ok: true, token: "tok-1" });
    expect(calls).toHaveLength(1);
  });

  it("returns a short failure message for a refused token", async () => {
    const result = await getGoogleAccessToken(
      { clientId: "cid", clientSecret: "secret", refreshToken: "r" },
      async () => jsonResponse({ error: "invalid_grant" }, 400),
    );
    expect(result).toEqual({ ok: false, message: "Google sign-in failed (HTTP 400)." });
  });

  it("lists all media pages with the bearer token and ignores unsupported formats", async () => {
    const pages = [
      {
        mediaItems: [
          {
            name: "accounts/1/locations/2/media/a",
            mediaFormat: "PHOTO",
            googleUrl: "https://media.example/a.jpg",
            thumbnailUrl: "https://media.example/a-t.jpg",
            createTime: "2026-12-01T10:00:00Z",
          },
        ],
        nextPageToken: "p2",
      },
      {
        mediaItems: [
          {
            name: "accounts/1/locations/2/media/b",
            mediaFormat: "VIDEO",
            googleUrl: "https://media.example/b.mp4",
            thumbnailUrl: "https://media.example/b-t.jpg",
            createTime: "2026-12-02T10:00:00Z",
          },
          { name: "accounts/1/locations/2/media/c", mediaFormat: "UNSPECIFIED" },
        ],
      },
    ];
    const urls: string[] = [];
    const fetchImpl: FetchLike = async (url, init) => {
      urls.push(url);
      expect(authHeader(init)).toBe("Bearer tok");
      return jsonResponse(pages[urls.length - 1]);
    };

    const result = await listGbpMedia({ accountId: "1", locationId: "2" }, "tok", fetchImpl);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.items).toHaveLength(2);
      expect(result.items[1]).toMatchObject({ mediaFormat: "VIDEO", googleUrl: "https://media.example/b.mp4" });
    }
    expect(urls[0]).toBe(`${GBP_API_BASE}/accounts/1/locations/2/media?pageSize=100`);
    expect(urls[1]).toContain("pageToken=p2");
  });
});

describe("Gemini classification", () => {
  it("keeps titles short and falls back when empty", () => {
    expect(sanitizeTitle("  Gold Temple  Necklace Set Extra ")).toBe("Gold Temple Necklace Set");
    expect(sanitizeTitle("''''")).toBe("Tulsi Jewellers item");
    expect(sanitizeTitle("  ", "Fallback title")).toBe("Fallback title");
  });

  it("parses valid JSON, fenced JSON, and rejects unknown categories", () => {
    expect(parseClassification('{"category":"Rings","title":"Diamond Solitaire Ring"}', "x")).toEqual({
      category: "Rings",
      title: "Diamond Solitaire Ring",
    });
    expect(
      parseClassification('```json\n{"category":"Mangalsutras","title":"Gold Mangalsutra"}\n```', "x"),
    ).toEqual({ category: "Mangalsutras", title: "Gold Mangalsutra" });
    expect(parseClassification('{"category":"Watches","title":"Gold Watch"}', "Tulsi Jewellers photo")).toEqual({
      category: "Other",
      title: "Tulsi Jewellers photo",
    });
    expect(parseClassification("not json", "Tulsi Jewellers video")).toEqual({
      category: "Other",
      title: "Tulsi Jewellers video",
    });
  });

  it("calls gemini-2.5-flash with a strict JSON response schema", async () => {
    const calls: Array<{ url: string; init?: RequestInit; body: Record<string, unknown> }> = [];
    const fetchImpl: FetchLike = async (url, init) => {
      calls.push({ url, init, body: JSON.parse(String(init?.body)) });
      return jsonResponse({
        candidates: [
          { content: { parts: [{ text: '{"category":"Bangles","title":"Gold Bangles Set"}' }] } },
        ],
      });
    };

    const result = await classifyMediaImage({
      apiKey: "gem-test-key",
      bytes: new TextEncoder().encode("photo-bytes"),
      mimeType: "image/jpeg",
      fallbackTitle: "Tulsi Jewellers photo",
      fetchImpl,
    });

    expect(result).toEqual({ category: "Bangles", title: "Gold Bangles Set" });
    expect(calls[0].url).toBe(`${GEMINI_ENDPOINT_BASE}/${GEMINI_MODEL}:generateContent`);
    expect((calls[0].init?.headers as Record<string, string>)["x-goog-api-key"]).toBe("gem-test-key");
    expect(calls[0].url).not.toContain("gem-test-key");
    const generationConfig = calls[0].body.generationConfig as Record<string, unknown>;
    expect(generationConfig.responseMimeType).toBe("application/json");
    expect(generationConfig.responseSchema).toEqual(GEMINI_RESPONSE_SCHEMA);
    expect((GEMINI_RESPONSE_SCHEMA.properties.category.enum as readonly string[])).toContain("Mangalsutras");
    const parts = (calls[0].body.contents as Array<{ parts: Array<{ text?: string; inlineData?: { mimeType: string } }> }>)[0].parts;
    expect(parts[0].inlineData?.mimeType).toBe("image/jpeg");
    expect(parts[1].text).toBe(CLASSIFICATION_PROMPT);
  });

  it("throws on a Gemini HTTP failure so the item is retried", async () => {
    await expect(
      classifyMediaImage({
        apiKey: "k",
        bytes: new Uint8Array([1]),
        mimeType: "image/jpeg",
        fallbackTitle: "x",
        fetchImpl: async () => jsonResponse({ error: "quota" }, 429),
      }),
    ).rejects.toThrow("Gemini request failed (HTTP 429).");
  });
});

describe("media helpers", () => {
  it("builds category/media-type storage paths", () => {
    expect(mediaStoragePath("Rings", "PHOTO", "ring.jpg")).toBe("Rings/photos/ring.jpg");
    expect(mediaStoragePath("Mangalsutras", "VIDEO", "clip.mp4")).toBe("Mangalsutras/videos/clip.mp4");
    expect(mediaStoragePath("Watches", "PHOTO", "x.jpg")).toBe("Other/photos/x.jpg");
    expect(mediaStoragePath("Rings", "PHOTO", "../evil.jpg")).toBe("Rings/photos/-evil.jpg");
  });

  it("derives a safe extension and base id", () => {
    expect(mediaExtension("image/jpeg; charset=binary", "https://x/y", "jpg")).toBe("jpg");
    expect(mediaExtension("video/mp4", "https://x/y", "mp4")).toBe("mp4");
    expect(mediaExtension("application/octet-stream", "https://x/photo.webp?x=1", "jpg")).toBe("webp");
    expect(mediaExtension("application/octet-stream", "https://x/file.xyz", "jpg")).toBe("jpg");
    expect(mediaBaseId("accounts/1/locations/2/media/abc_123")).toBe("gbp-abc_123");
    expect(isHttpsUrl("http://x/y")).toBe(false);
    expect(isHttpsUrl("https://x/y")).toBe(true);
    expect(normalizeIsoTime("2026-12-01T10:00:00Z")).toBe("2026-12-01T10:00:00.000Z");
    expect(normalizeIsoTime("not a date")).toBeNull();
  });

  it("drops existing items by name or createTime and duplicates in one page", () => {
    const items = [
      { name: "media/old-name", mediaFormat: "PHOTO" as const, googleUrl: "https://x/a.jpg", thumbnailUrl: null, createTime: "2026-12-05T00:00:00Z" },
      { name: "media/old-time", mediaFormat: "PHOTO" as const, googleUrl: "https://x/b.jpg", thumbnailUrl: null, createTime: "2026-12-04T00:00:00Z" },
      { name: "media/dup", mediaFormat: "PHOTO" as const, googleUrl: "https://x/c.jpg", thumbnailUrl: null, createTime: "2026-12-03T00:00:00Z" },
      { name: "media/dup", mediaFormat: "PHOTO" as const, googleUrl: "https://x/d.jpg", thumbnailUrl: null, createTime: "2026-12-03T00:00:00Z" },
      { name: "media/fresh", mediaFormat: "VIDEO" as const, googleUrl: "https://x/e.mp4", thumbnailUrl: "https://x/e.jpg", createTime: "2026-12-02T00:00:00Z" },
    ];
    const fresh = dedupeNewItems(
      items,
      ["media/old-name"],
      ["2026-12-04T00:00:00+00:00"],
    );
    expect(fresh.map((item) => item.name)).toEqual(["media/dup", "media/fresh"]);
  });
});

describe("gallery model", () => {
  const base = {
    thumbnailUrl: null,
  };
  const items: GbpGalleryItem[] = [
    { ...base, id: "1", title: "Old ring", category: "Rings", mediaFormat: "PHOTO", permanentUrl: "https://x/1.jpg", createTime: "2026-12-01T00:00:00Z" },
    { ...base, id: "2", title: "New necklace", category: "Necklaces", mediaFormat: "VIDEO", permanentUrl: "https://x/2.mp4", createTime: "2026-12-03T00:00:00Z" },
    { ...base, id: "3", title: "Other", category: "Other", mediaFormat: "PHOTO", permanentUrl: "https://x/3.jpg", createTime: "2026-12-02T00:00:00Z" },
    { ...base, id: "4", title: "New ring", category: "Rings", mediaFormat: "VIDEO", permanentUrl: "https://x/4.mp4", createTime: "2026-12-04T00:00:00Z" },
  ];

  it("sorts newest first", () => {
    expect(sortGalleryNewestFirst(items).map((item) => item.id)).toEqual(["4", "2", "3", "1"]);
  });

  it("filters by category and media type", () => {
    expect(filterGalleryItems(items, "Rings", "ALL").map((item) => item.id)).toEqual(["4", "1"]);
    expect(filterGalleryItems(items, "All", "VIDEO").map((item) => item.id)).toEqual(["4", "2"]);
    expect(filterGalleryItems(items, "Necklaces", "PHOTO")).toEqual([]);
  });

  it("groups in category order and omits empty categories", () => {
    const groups = groupGalleryItems(items);
    expect(groups.map((group) => group.category)).toEqual(["Rings", "Necklaces", "Other"]);
    expect(groups[0].items.map((item) => item.id)).toEqual(["4", "1"]);
  });
});

describe("sync pipeline", () => {
  const photoBytes = "photo-bytes";
  const thumbBytes = "thumb-bytes";
  const videoBytes = "video-bytes";
  const photoB64 = Buffer.from(photoBytes).toString("base64");
  const videoThumbB64 = Buffer.from(thumbBytes).toString("base64");

  const config: GbpConfig = {
    clientId: "cid",
    clientSecret: "csecret",
    refreshToken: "refresh-sync",
    accountId: "123",
    locationId: "456",
    geminiApiKey: "gemini-key",
    bucket: "product-images",
    maxItems: 10,
  };

  function fakeStore() {
    const uploads: Array<{ path: string; contentType: string }> = [];
    const inserts: GbpMediaRecord[] = [];
    const store: GbpStore = {
      async existingKeys() {
        return {
          names: new Set(["accounts/123/locations/456/media/old"]),
          createTimes: ["2026-11-20T00:00:00.000Z"],
        };
      },
      async upload(path, _bytes, contentType) {
        uploads.push({ path, contentType });
        return {
          ok: true,
          publicUrl: `https://proj.supabase.co/storage/v1/object/public/product-images/${path}`,
        };
      },
      async insert(record) {
        inserts.push(record);
        return { ok: true };
      },
    };
    return { store, uploads, inserts };
  }

  function makeFetch(): FetchLike {
    return async (url, init) => {
      if (url === GOOGLE_TOKEN_ENDPOINT) {
        return jsonResponse({ access_token: "tok-sync", expires_in: 3600 });
      }
      if (url.startsWith(`${GBP_API_BASE}/accounts/123/locations/456/media`)) {
        expect(authHeader(init)).toBe("Bearer tok-sync");
        return jsonResponse({
          mediaItems: [
            { name: "accounts/123/locations/456/media/old", mediaFormat: "PHOTO", googleUrl: "https://media.example/old.jpg", createTime: "2026-11-21T00:00:00Z" },
            { name: "accounts/123/locations/456/media/old-time", mediaFormat: "PHOTO", googleUrl: "https://media.example/old-time.jpg", createTime: "2026-11-20T00:00:00Z" },
            { name: "accounts/123/locations/456/media/photo1", mediaFormat: "PHOTO", googleUrl: "https://media.example/photo1.jpg", createTime: "2026-12-01T00:00:00Z" },
            { name: "accounts/123/locations/456/media/video1", mediaFormat: "VIDEO", googleUrl: "https://media.example/video1.mp4", thumbnailUrl: "https://media.example/video1-thumb.jpg", createTime: "2026-12-02T00:00:00Z" },
          ],
        });
      }
      if (url === "https://media.example/photo1.jpg") {
        expect(authHeader(init)).toBe("Bearer tok-sync");
        return binaryResponse(photoBytes, "image/jpeg");
      }
      if (url === "https://media.example/video1-thumb.jpg") {
        return binaryResponse(thumbBytes, "image/jpeg");
      }
      if (url === "https://media.example/video1.mp4") {
        return binaryResponse(videoBytes, "video/mp4");
      }
      if (url === `${GEMINI_ENDPOINT_BASE}/${GEMINI_MODEL}:generateContent`) {
        expect((init?.headers as Record<string, string>)["x-goog-api-key"]).toBe("gemini-key");
        const body = JSON.parse(String(init?.body)) as {
          contents: Array<{ parts: Array<{ inlineData?: { data?: string } }> }>;
        };
        const data = body.contents[0].parts[0].inlineData?.data;
        const answer =
          data === photoB64
            ? { category: "Rings", title: "Diamond Solitaire Ring" }
            : data === videoThumbB64
              ? { category: "Necklaces", title: "Gold Temple Necklace Set" }
              : { category: "Other", title: "Unknown" };
        return jsonResponse({
          candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }],
        });
      }
      throw new Error(`Unexpected URL in test: ${url}`);
    };
  }

  it("imports only new items into category/photos and category/videos folders", async () => {
    const { store, uploads, inserts } = fakeStore();

    const summary = await syncGbpMedia({ config, store, fetchImpl: makeFetch() });

    expect(summary).toMatchObject({
      ok: true,
      fetched: 4,
      existing: 2,
      candidates: 2,
      imported: 2,
      photos: 1,
      videos: 1,
      failed: 0,
      remaining: 0,
    });
    expect(inserts).toHaveLength(2);

    const photo = inserts.find((record) => record.mediaFormat === "PHOTO");
    expect(photo).toMatchObject({
      gbpName: "accounts/123/locations/456/media/photo1",
      category: "Rings",
      title: "Diamond Solitaire Ring",
      storagePath: "Rings/photos/gbp-photo1.jpg",
      gbpCreateTime: "2026-12-01T00:00:00.000Z",
    });
    expect(photo?.permanentUrl).toBe(
      "https://proj.supabase.co/storage/v1/object/public/product-images/Rings/photos/gbp-photo1.jpg",
    );
    expect(photo?.thumbnailUrl).toBe(photo?.permanentUrl);

    const video = inserts.find((record) => record.mediaFormat === "VIDEO");
    expect(video).toMatchObject({
      category: "Necklaces",
      title: "Gold Temple Necklace Set",
      storagePath: "Necklaces/videos/gbp-video1.mp4",
    });
    expect(video?.permanentUrl).toContain("/Necklaces/videos/gbp-video1.mp4");
    expect(video?.thumbnailUrl).toContain("/Necklaces/videos/gbp-video1-poster.jpg");

    expect(uploads.map((entry) => entry.path)).toEqual([
      "Necklaces/videos/gbp-video1.mp4",
      "Necklaces/videos/gbp-video1-poster.jpg",
      "Rings/photos/gbp-photo1.jpg",
    ]);
  });

  it("leaves extra new items for the next run when the cap is reached", async () => {
    const { store, inserts } = fakeStore();
    const summary = await syncGbpMedia({
      config: { ...config, maxItems: 1, refreshToken: "refresh-cap" },
      store,
      fetchImpl: makeFetch(),
    });
    expect(summary).toMatchObject({ ok: true, candidates: 2, imported: 1, remaining: 1 });
    expect(inserts).toHaveLength(1);
  });

  it("returns a short failure and imports nothing when Google refuses the token", async () => {
    const { store, inserts } = fakeStore();
    const summary = await syncGbpMedia({
      config: { ...config, refreshToken: "refresh-bad" },
      store,
      fetchImpl: async (url) => {
        if (url === GOOGLE_TOKEN_ENDPOINT) return jsonResponse({ error: "bad" }, 400);
        throw new Error("should not be called");
      },
    });
    expect(summary.ok).toBe(false);
    expect(summary.imported).toBe(0);
    expect(summary.message).toBe("Google sign-in failed (HTTP 400).");
    expect(inserts).toHaveLength(0);
  });
});
