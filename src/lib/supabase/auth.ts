import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "./server";

export type UserRole = "customer" | "business" | "rider" | "admin";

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
  async (): Promise<{ user: User | null; role: UserRole | null }> => {
    const user = await getCurrentUser();
    if (!user) return { user: null, role: null };

    const jwtRole = readRoleFromUser(user);
    if (jwtRole) return { user, role: jwtRole };

    const supabase = await createClient();
    const { data } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    return { user, role: (data?.role as UserRole | undefined) ?? null };
  },
);
