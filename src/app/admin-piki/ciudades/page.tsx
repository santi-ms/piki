import { getAdminClient } from "@/lib/supabase/admin";
import { CiudadesClient } from "./ciudades-client";

export const metadata = { title: "Ciudades · Piki Admin" };

export default async function CiudadesPage() {
  const supabase = getAdminClient();
  const { data: cities } = await supabase
    .from("cities")
    .select("id, name, slug, active, is_pre_launch")
    .order("name");

  const [businessCounts, riderCounts] = await Promise.all([
    supabase.from("businesses").select("city_id").eq("status", "active"),
    supabase.from("riders").select("city_id").eq("status", "active"),
  ]);

  const bizCountByCity = new Map<string, number>();
  for (const b of businessCounts.data ?? []) {
    if (!b.city_id) continue;
    bizCountByCity.set(b.city_id, (bizCountByCity.get(b.city_id) ?? 0) + 1);
  }
  const riderCountByCity = new Map<string, number>();
  for (const r of riderCounts.data ?? []) {
    if (!r.city_id) continue;
    riderCountByCity.set(r.city_id, (riderCountByCity.get(r.city_id) ?? 0) + 1);
  }

  const rows = (cities ?? []).map((c) => ({
    ...c,
    businessCount: bizCountByCity.get(c.id) ?? 0,
    riderCount: riderCountByCity.get(c.id) ?? 0,
  }));

  return (
    <div>
      <h1 className="text-headline-lg font-bold mb-1">Ciudades</h1>
      <p className="text-body-sm text-on-surface-variant mb-6">
        Activá o desactivá el modo &ldquo;Próximamente&rdquo; de cada ciudad. Mientras una
        ciudad está en pre-launch, los usuarios ven los comercios pero no pueden pedir.
      </p>
      <CiudadesClient cities={rows} />
    </div>
  );
}
