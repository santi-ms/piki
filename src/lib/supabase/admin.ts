import "server-only";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import type { Database } from "./types";

// Service-role client. Bypasses RLS. Use ONLY in server-side code that needs
// cross-user access (e.g. sending a push notification to a customer from a
// comercio's server action). Never expose this to the browser.
let cached: ReturnType<typeof createAdminClient<Database>> | null = null;

export function getAdminClient() {
  if (cached) return cached;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  if (!url || !key) {
    throw new Error(
      "Missing SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL env var.",
    );
  }
  cached = createAdminClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}
