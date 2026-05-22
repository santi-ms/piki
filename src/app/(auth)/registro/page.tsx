import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { SignupTabs } from "./signup-tabs";

type Tipo = "cliente" | "comercio" | "repartidor";

function normalize(tipo: string | string[] | undefined): Tipo {
  const v = Array.isArray(tipo) ? tipo[0] : tipo;
  if (v === "comercio" || v === "repartidor") return v;
  return "cliente";
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string }>;
}) {
  const { tipo } = await searchParams;
  const normalized = normalize(tipo);

  // Si el usuario ya tiene sesión, saltamos el formulario de registro y lo
  // llevamos al onboarding correspondiente. Esto evita el caso de "ya tengo
  // cuenta de cliente y clickeo Sumá tu comercio" que llevaba a un signup
  // redundante.
  const user = await getCurrentUser();
  if (user) {
    if (normalized === "comercio") {
      // Si ya tiene un comercio cargado, lo mandamos al panel; si no, al alta.
      const supabase = await createClient();
      const { data: existing } = await supabase
        .from("businesses")
        .select("slug")
        .eq("owner_id", user.id)
        .limit(1)
        .maybeSingle();
      if (existing?.slug) redirect(`/admin/${existing.slug}`);
      redirect("/admin/nuevo");
    }
    if (normalized === "repartidor") {
      const supabase = await createClient();
      const { data: existing } = await supabase
        .from("riders")
        .select("id")
        .eq("user_id", user.id)
        .limit(1)
        .maybeSingle();
      if (existing) redirect("/rider");
      redirect("/rider/onboarding");
    }
    // cliente: ya tiene cuenta, no tiene sentido que vea el form de registro.
    redirect("/inicio");
  }

  return <SignupTabs initial={normalized} />;
}
