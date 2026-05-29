import Link from "next/link";
import { getAdminClient } from "@/lib/supabase/admin";
import { CreateBusinessForm } from "./create-business-form";

export default async function NuevoComercioPage() {
  const supabase = getAdminClient();
  const { data: categories } = await supabase
    .from("categories")
    .select("id, slug, name")
    .eq("is_active", true)
    .order("display_order");

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/admin-piki"
          className="text-label-md text-on-surface-variant hover:text-on-surface"
        >
          ← Volver
        </Link>
        <h1 className="text-headline-lg font-bold">Nuevo comercio</h1>
      </div>
      <CreateBusinessForm categories={categories ?? []} />
    </div>
  );
}
