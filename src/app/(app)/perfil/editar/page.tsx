import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { EditProfileForm } from "./edit-profile-form";
import { PageHeader } from "@/components/ui/page-header";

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
      <PageHeader
        backHref="/perfil"
        backLabel="Volver al perfil"
        title="Editar perfil"
      />
      <EditProfileForm
        defaultName={profile?.full_name ?? ""}
        defaultPhone={profile?.phone ?? ""}
        email={user.email ?? ""}
      />
    </div>
  );
}
