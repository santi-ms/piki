"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function loginAction(_prev: unknown, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Ingresá tu email y contraseña." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) return { error: "Email o contraseña incorrectos." };

  revalidatePath("/", "layout");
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

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        ...(phone ? { phone } : {}),
        role,
      },
    },
  });

  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  redirect(POST_SIGNUP_REDIRECT[role]);
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/iniciar-sesion");
}
