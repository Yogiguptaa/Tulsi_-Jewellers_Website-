/**
 * lib/gbp/store.ts — Supabase Storage uploads and `gbp_media` inserts.
 *
 * Runs only on the server with the service-role client (RLS is bypassed for
 * writes). The bucket is public-read, so every stored URL is permanent.
 * No credential or raw database message is returned to the caller.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import type { GbpCategory, GbpMediaFormat } from "./types";

export type GbpMediaRecord = {
  /** Google resource name: accounts/{account}/locations/{location}/media/{id}. */
  gbpName: string;
  gbpCreateTime: string;
  mediaFormat: GbpMediaFormat;
  category: GbpCategory;
  title: string;
  permanentUrl: string;
  thumbnailUrl: string | null;
  storagePath: string;
};

export type GbpExistingKeys = {
  names: Set<string>;
  createTimes: string[];
};

export type GbpStore = {
  existingKeys(): Promise<GbpExistingKeys>;
  upload(
    path: string,
    bytes: Uint8Array,
    contentType: string,
  ): Promise<{ ok: true; publicUrl: string } | { ok: false; message: string }>;
  insert(
    record: GbpMediaRecord,
  ): Promise<{ ok: true } | { ok: false; duplicate: boolean; message: string }>;
};

const PAGE_SIZE = 1000;
const MAX_ROWS = 20_000;

export function createSupabaseGbpStore(
  bucket: string,
  clientOverride?: SupabaseClient<Database> | null,
): GbpStore | null {
  const client = clientOverride ?? getSupabaseAdminClient();
  if (!client) return null;

  return {
    async existingKeys() {
      const names = new Set<string>();
      const createTimes: string[] = [];

      for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
        const { data, error } = await client
          .from("gbp_media")
          .select("gbp_name, gbp_create_time")
          .range(from, from + PAGE_SIZE - 1);
        if (error) throw new Error("Could not read existing gallery items.");

        const rows = data ?? [];
        for (const row of rows) {
          names.add(row.gbp_name);
          if (typeof row.gbp_create_time === "string") createTimes.push(row.gbp_create_time);
        }
        if (rows.length < PAGE_SIZE) break;
      }

      return { names, createTimes };
    },

    async upload(path, bytes, contentType) {
      try {
        const { error } = await client.storage.from(bucket).upload(path, bytes, {
          contentType,
          upsert: true,
          cacheControl: "31536000",
        });
        if (error) return { ok: false, message: "Storage upload failed." };

        const { data } = client.storage.from(bucket).getPublicUrl(path);
        if (!data?.publicUrl) return { ok: false, message: "Storage public link was not returned." };
        return { ok: true, publicUrl: data.publicUrl };
      } catch {
        return { ok: false, message: "Storage upload could not be made." };
      }
    },

    async insert(record) {
      try {
        const { error } = await client.from("gbp_media").insert({
          gbp_name: record.gbpName,
          gbp_create_time: record.gbpCreateTime,
          media_format: record.mediaFormat,
          category: record.category,
          title: record.title,
          permanent_url: record.permanentUrl,
          thumbnail_url: record.thumbnailUrl,
          storage_path: record.storagePath,
        });
        if (!error) return { ok: true };

        const duplicate = error.code === "23505";
        return {
          ok: false,
          duplicate,
          message: duplicate
            ? "This item is already in the gallery."
            : "Could not save the gallery record.",
        };
      } catch {
        return { ok: false, duplicate: false, message: "Could not save the gallery record." };
      }
    },
  };
}
