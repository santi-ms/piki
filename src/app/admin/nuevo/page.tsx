import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { NewBusinessForm } from "./new-business-form";

export default async function NewBusinessPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/admin/nuevo");

  const supabase = await createClient();
  const { data: categories } = await supabase
    .from("categories")
    .select("slug, name")
    .order("name");

  return (
    <div className="px-4 md:px-8 py-8 max-w-xl mx-auto">
      <h1 className="text-headline-lg font-bold mb-1">Tu comercio</h1>
      <p className="text-body-sm text-on-surface-variant mb-6">
        Completá los datos del local. Vamos a revisar la información antes de activarlo.
      </p>
      <NewBusinessForm categories={categories ?? []} userId={user.id} />
    </div>
  );
}
