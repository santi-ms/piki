import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "@/components/icons";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { EditProfileForm } from "./edit-profile-form";

export default async function EditProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/perfil/editar");

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5 pb-10">
      <div className="flex items-center gap-3 mb-5 animate-fade-up">
        <Link
          href="/perfil"
          aria-label="Volver al perfil"
          className="size-10 rounded-full bg-surface-container flex items-center justify-center shrink-0"
        >
          <ArrowLeft className="size-5 text-on-surface" />
        </Link>
        <h1 className="text-headline-md font-black text-on-surface">Editar perfil</h1>
      </div>
      <EditProfileForm
        defaultName={profile?.full_name ?? ""}
        defaultPhone={profile?.phone ?? ""}
        email={user.email ?? ""}
      />
    </div>
  );
}
