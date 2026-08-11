import { getAdminClient } from "@/lib/supabase/admin";
import { CiudadesClient } from "./ciudades-client";

export const metadata = { title: "Ciudades · Piki Admin" };

export default async function CiudadesPage() {
  const supabase = getAdminClient();
  const { data: cities } = await supabase
    .from("cities")
    .select(
      `id, name, slug, active, is_pre_launch,
       launch_commission_rate, launch_commission_days, launch_commission_until`,
    )
    .order("name")
    // Los tres campos de la promo de lanzamiento son más nuevos que los tipos
    // generados de Supabase, así que se declara la forma a mano.
    .returns<
      {
        id: string;
        name: string;
        slug: string;
        active: boolean;
        is_pre_launch: boolean;
        launch_commission_rate: number | null;
        launch_commission_days: number;
        launch_commission_until: string | null;
      }[]
    >();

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

  // El estado de la promo se resuelve acá y no en el cliente: comparar contra
  // el reloj durante el render de un componente rompe la regla de pureza de
  // React (react-hooks/purity), porque cada re-render daría otro resultado.
  const ahora = new Date();
  const rows = (cities ?? []).map((c) => {
    const vence = c.launch_commission_until
      ? new Date(c.launch_commission_until)
      : null;
    return {
      ...c,
      promoVigente: vence !== null && vence > ahora,
      promoDiasRestantes:
        vence !== null
          ? Math.ceil((vence.getTime() - ahora.getTime()) / 86_400_000)
          : 0,
      businessCount: bizCountByCity.get(c.id) ?? 0,
      riderCount: riderCountByCity.get(c.id) ?? 0,
    };
  });

  return (
    <div>
      <h1 className="text-headline-lg font-bold mb-1">Ciudades</h1>
      <p className="text-body-sm text-on-surface-variant mb-6">
        Activá o desactivá el modo &ldquo;Próximamente&rdquo; de cada ciudad. Mientras una
        ciudad está en pre-launch, los usuarios ven los comercios pero no pueden pedir.
        La comisión de lanzamiento empieza a correr el día que apretás
        &ldquo;Lanzar ciudad&rdquo;, no cuando se registra cada comercio.
      </p>
      <CiudadesClient cities={rows} />
    </div>
  );
}
