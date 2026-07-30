import Link from "next/link";
import { getAdminClient } from "@/lib/supabase/admin";
import { getAdminCitySlug } from "@/lib/admin-city";
import { AdminCityBadge } from "../../_components/admin-city-badge";
import { CreateBusinessForm } from "./create-business-form";

export default async function NuevoComercioPage() {
  const supabase = getAdminClient();
  // La ciudad del filtro global del panel, para preseleccionarla.
  const adminCity = await getAdminCitySlug();
  const [{ data: categories }, { data: cities }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, slug, name")
      .eq("is_active", true)
      .order("display_order"),
    supabase
      .from("cities")
      .select("id, slug, name")
      .eq("active", true)
      .order("name"),
  ]);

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
        <AdminCityBadge />
      </div>
      <CreateBusinessForm
        categories={categories ?? []}
        cities={cities ?? []}
        defaultCitySlug={adminCity}
      />
    </div>
  );
}
