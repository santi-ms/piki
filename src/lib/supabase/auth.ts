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

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getCurrentUserWithRole = cache(
  async (): Promise<{ user: User | null; role: UserRole | null }> => {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { user: null, role: null };

    const jwtRole = readRoleFromUser(user);
    if (jwtRole) return { user, role: jwtRole };

    const { data } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    return { user, role: (data?.role as UserRole | undefined) ?? null };
  },
);
