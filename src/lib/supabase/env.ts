/**
 * src/lib/supabase/env.ts — shared env access for the Supabase clients.
 *
 * - NEXT_PUBLIC_* vars are inlined by Next at build time; safe anywhere.
 * - No file here throws when env is missing: the site must build and render
 *   honest empty states before a Supabase project exists (Stage 2 has no
 *   credentials yet). Callers get `null` and fall back.
 */

/** Template values such as YOUR_PROJECT_REF must never look like a real project. */
function usable(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (/^your[_-]/i.test(trimmed) || /yours?_project_ref|your_anon_key|changeme/i.test(trimmed)) return null;
  return trimmed;
}

/** True once NEXT_PUBLIC_SUPABASE_URL + ANON_KEY are both present and real. */
export function isSupabaseConfigured(): boolean {
  return Boolean(usable(process.env.NEXT_PUBLIC_SUPABASE_URL) && usable(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY));
}

export function supabaseUrl(): string | null {
  return usable(process.env.NEXT_PUBLIC_SUPABASE_URL);
}

export function supabaseAnonKey(): string | null {
  return usable(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

// NOTE: SUPABASE_SERVICE_ROLE_KEY is deliberately NOT read here — this module
// is reachable from client components via getSupabaseBrowserClient(). The
// service-role accessor lives in admin.ts (server-only).
