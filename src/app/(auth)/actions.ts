"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { verifyTurnstile } from "@/lib/turnstile";

function safeNext(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  // Solo paths relativos (uno y solo uno de '/' o '\' al inicio significa
  // protocol-relative o backslash que Chrome interpreta como '/'). Rechaza
  // 'http(s)://...', '//evil.com', '/\\evil.com', etc.
  if (!/^\/[^/\\]/.test(raw)) return fallback;
  return raw;
}

export async function loginAction(_prev: unknown, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const rawNext = String(formData.get("next") ?? "");

  if (!email || !password) {
    return { error: "Ingresá tu email y contraseña." };
  }

  const turnstileToken = String(formData.get("cf-turnstile-response") ?? "");
  if (!(await verifyTurnstile(turnstileToken))) {
    return {
      error: "Verificación de seguridad fallida. Recargá la página y reintentá.",
    };
  }

  // 10 intentos por IP+email cada 5 minutos. Bloquea brute force.
  const rl = await rateLimit("login", 10, 300, email.toLowerCase());
  if (!rl.ok) {
    return {
      error: "Demasiados intentos. Esperá unos minutos y probá de nuevo.",
    };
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
    // SOLO leemos role de app_metadata (lo escribe el custom_access_token
    // hook con el role real del DB) o de profiles directamente. NUNCA de
    // user_metadata — es user-controlled (updateUser({data:{role:'admin'}})
    // permitiría escalar).
    const appMetaRole = (
      data.user.app_metadata as Record<string, unknown> | undefined
    )?.role;
    let role: unknown = appMetaRole;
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

// Siempre usamos el canonical site URL para las URLs de callback de email.
// Si usáramos el origin de la request podríamos terminar con www.piki.ar,
// lo que rompería el intercambio PKCE porque el code_verifier se setea
// en la cookie del dominio sin-www y el callback no lo encontraría.
function resolveOrigin(_h: Headers): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar";
}

export async function requestPasswordResetAction(
  _prev: unknown,
  formData: FormData,
) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Ingresá tu email." };

  const turnstileToken = String(formData.get("cf-turnstile-response") ?? "");
  if (!(await verifyTurnstile(turnstileToken))) {
    return {
      error: "Verificación de seguridad fallida. Recargá la página y reintentá.",
    };
  }

  // 3 emails por IP+email cada 10 minutos. Evita spamear la casilla con
  // recovery emails (Resend nos cobraría y queman reputación).
  const rl = await rateLimit("forgot", 3, 600, email.toLowerCase());
  if (!rl.ok) {
    return {
      error: "Pediste varios links seguidos. Esperá unos minutos y reintentá.",
    };
  }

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
  business: "/admin/nuevo",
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

  const turnstileToken = String(formData.get("cf-turnstile-response") ?? "");
  if (!(await verifyTurnstile(turnstileToken))) {
    return {
      error: "Verificación de seguridad fallida. Recargá la página y reintentá.",
    };
  }

  // 5 registros por IP cada 10 minutos. Frena bots que prueban a mansalva.
  const rl = await rateLimit("signup", 5, 600);
  if (!rl.ok) {
    return {
      error: "Estás haciendo demasiados registros. Esperá unos minutos.",
    };
  }

  // Bloqueo de teléfono duplicado — un mismo número no puede ser de dos
  // cuentas (clave para no permitir armar comercios/riders fantasma).
  // Usamos un RPC security-definer porque la RLS de profiles ya no
  // permite leer filas de otros usuarios desde el cliente.
  if (phone) {
    const supabaseCheck = await createClient();
    const normPhone = phone.replace(/\s+/g, "");
    const { data: taken } = await supabaseCheck.rpc("phone_is_taken", {
      p_phone: normPhone,
    });
    if (taken === true) {
      return {
        error: "Ya hay una cuenta registrada con ese teléfono.",
      };
    }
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
