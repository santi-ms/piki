"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

function safeNext(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  return raw;
}

export async function loginAction(_prev: unknown, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const rawNext = String(formData.get("next") ?? "");

  if (!email || !password) {
    return { error: "Ingresá tu email y contraseña." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) return { error: "Email o contraseña incorrectos." };

  // Route the user to the surface that matches their role. An explicit
  // ?next= overrides the default — that way deep links like
  // /iniciar-sesion?next=/pedidos/abc still work.
  let target = safeNext(rawNext, "");
  if (!target) {
    const appMetaRole = (
      data.user.app_metadata as Record<string, unknown> | undefined
    )?.role;
    const userMetaRole = (
      data.user.user_metadata as Record<string, unknown> | undefined
    )?.role;
    let role = appMetaRole ?? userMetaRole;
    if (!role) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();
      role = prof?.role ?? undefined;
    }
    if (role === "business" || role === "admin") target = "/admin";
    else if (role === "rider") target = "/rider";
    else target = "/inicio";
  }

  revalidatePath("/", "layout");
  redirect(target);
}

export async function signInWithGoogleAction(rawNext?: string) {
  const next = safeNext(rawNext, "");
  const h = await headers();
  const origin = resolveOrigin(h);
  const callback = `${origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callback,
      // offline+consent lets Supabase keep a refresh token going forward.
      queryParams: { access_type: "offline", prompt: "consent" },
    },
  });
  if (error) return { error: error.message };
  if (data?.url) redirect(data.url);
  return { error: "No se pudo iniciar el login con Google." };
}

function resolveOrigin(h: Headers): string {
  return (
    h.get("origin") ??
    (h.get("x-forwarded-proto") && h.get("x-forwarded-host")
      ? `${h.get("x-forwarded-proto")}://${h.get("x-forwarded-host")}`
      : (process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar"))
  );
}

export async function requestPasswordResetAction(
  _prev: unknown,
  formData: FormData,
) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Ingresá tu email." };

  const h = await headers();
  const origin = resolveOrigin(h);

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/restablecer`,
  });
  if (error) return { error: error.message };
  return { sent: true } as const;
}

export async function resetPasswordAction(_prev: unknown, formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) {
    return { error: "La contraseña debe tener al menos 8 caracteres." };
  }
  const supabase = await createClient();
  // Without a fresh recovery session, anyone hitting this endpoint while
  // logged in could update their password from the form. Force the user to
  // have come from the recovery email (which exchanges the code for a
  // short-lived session at /auth/callback). If getUser returns nothing,
  // the request is unauthorised.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      error:
        "Tu enlace de recuperación expiró. Pedí uno nuevo desde 'Olvidaste tu contraseña'.",
    };
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  redirect("/inicio");
}

type SignupRole = "customer" | "business" | "rider";

const POST_SIGNUP_REDIRECT: Record<SignupRole, string> = {
  customer: "/inicio",
  business: "/admin",
  rider: "/rider",
};

export async function signupAction(_prev: unknown, formData: FormData) {
  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const phone = String(formData.get("phone") ?? "").trim();
  const roleRaw = String(formData.get("role") ?? "customer");
  const next = String(formData.get("next") ?? "");
  const role: SignupRole =
    roleRaw === "business" || roleRaw === "rider" ? roleRaw : "customer";

  if (!fullName || !email || !password) {
    return { error: "Completá todos los campos." };
  }
  if (password.length < 8) {
    return { error: "La contraseña debe tener al menos 8 caracteres." };
  }
  if ((role === "business" || role === "rider") && !phone) {
    return { error: "Ingresá un teléfono de contacto." };
  }

  const h = await headers();
  const origin = resolveOrigin(h);
  const target =
    role === "customer"
      ? safeNext(next, POST_SIGNUP_REDIRECT[role])
      : POST_SIGNUP_REDIRECT[role];

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(target)}`,
      data: {
        full_name: fullName,
        ...(phone ? { phone } : {}),
        role,
      },
    },
  });

  if (error) return { error: error.message };

  if (!data.session) {
    return { sent: true, email } as const;
  }

  revalidatePath("/", "layout");
  redirect(target);
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/iniciar-sesion");
}
