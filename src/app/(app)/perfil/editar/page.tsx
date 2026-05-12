import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "@/components/icons";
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
    <div className="px-4 md:px-12 py-8 max-w-xl mx-auto">
      <Link
        href="/perfil"
        className="inline-flex items-center text-body-sm text-on-surface-variant mb-4"
      >
        <ChevronRight className="size-4 rotate-180" />
        Volver al perfil
      </Link>
      <h1 className="text-headline-lg font-bold mb-6">Editar perfil</h1>
      <EditProfileForm
        defaultName={profile?.full_name ?? ""}
        defaultPhone={profile?.phone ?? ""}
        email={user.email ?? ""}
      />
    </div>
  );
}
