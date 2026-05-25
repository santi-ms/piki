import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "./server";
import { getAdminClient } from "./admin";

export type UserRole = "customer" | "business" | "rider" | "admin";

// Lee role SOLO de app_metadata (que escribe el custom_access_token hook
// con el role real del DB). NUNCA de user_metadata: user-controlled.
function readRoleFromUser(user: User | null): UserRole | null {
  if (!user) return null;
  const fromAppMeta = (user.app_metadata as Record<string, unknown> | undefined)
    ?.role;
  if (
    fromAppMeta === "customer" ||
    fromAppMeta === "business" ||
    fromAppMeta === "rider" ||
    fromAppMeta === "admin"
  ) {
    return fromAppMeta;
  }
  return null;
}

// Reads the user from the auth cookie locally — no network round-trip.
// The proxy (src/proxy.ts) runs supabase.auth.getUser() on every request at
// the edge, so by the time a layout/page calls this the cookie is already
// validated and refreshed for this request.
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.user ?? null;
});

export const getCurrentUserWithRole = cache(
  async (): Promise<{
    user: User | null;
    role: UserRole | null;
    earlyAccess: boolean;
  }> => {
    const user = await getCurrentUser();
    if (!user) return { user: null, role: null, earlyAccess: false };

    // Use the admin client (service role) so the profile read is never blocked
    // by an RLS edge-case or a stale anon-key session. We already verified the
    // user's identity above via getSession(); reading their own row is safe.
    const admin = getAdminClient();
    const { data } = await admin
      .from("profiles")
      .select("role, early_access")
      .eq("id", user.id)
      .maybeSingle();

    const role =
      (data?.role as UserRole | undefined) ?? readRoleFromUser(user) ?? null;
    return {
      user,
      role,
      earlyAccess: Boolean(data?.early_access),
    };
  },
);
