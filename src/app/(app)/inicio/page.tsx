import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/layout/top-bar";
import { CityPickerModal } from "@/components/city-picker-modal";
import { HomeClient } from "./home-client";
import {
  getCategories,
  getBusinesses,
  getMyAddresses,
  getMyFavoriteBusinessIds,
  getPreLaunchMode,
  getCities,
  hasAvailableWelcomeCoupon,
  getFreeDeliveryPromo,
  getTopProducts,
} from "@/lib/queries";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";
import { getAdminClient } from "@/lib/supabase/admin";
import { getActiveCitySlug } from "@/lib/city";

export const metadata: Metadata = {
  title: "Inicio",
  description:
    "Pedí comida, farmacia, supermercado y más en Oberá. Delivery local en 30 minutos.",
};

export default async function HomePage() {
  const { user, role } = await getCurrentUserWithRole();

  // Comercios, admins de plataforma y riders tienen su propio panel — no
  // deberían ver el home de clientes.
  if (user && role === "admin") redirect("/admin-piki");
  if (user && role === "business") redirect("/admin");
  if (user && role === "rider") redirect("/rider");

  // El dueño de una flota de reparto (DKD) también: entra y cae en /flota,
  // igual que el comercio cae en el suyo. Cuenta tanto la flota ya enlazada
  // como la pendiente por email (migración 129) — así el primer login del
  // dueño ya lo deja en su panel sin que nadie le pase un link. La consulta
  // va con la clave de servicio porque owner_user_id y owner_email no son
  // legibles por la API pública.
  if (user) {
    const { data: flotaPropia } = await getAdminClient()
      .from("fleets")
      .select("id")
      .or(
        `owner_user_id.eq.${user.id},and(owner_user_id.is.null,owner_email.eq."${(user.email ?? "").toLowerCase()}")`,
      )
      .limit(1)
      .maybeSingle();
    if (flotaPropia) redirect("/flota");
  }

  const citySlug = await getActiveCitySlug();

  const [
    preLaunch,
    addresses,
    favIds,
    categories,
    businesses,
    cities,
    showWelcomeCoupon,
    freeDeliveryPromo,
    topProducts,
  ] =
    await Promise.all([
      getPreLaunchMode(citySlug),
      getMyAddresses().catch(() => [] as Awaited<ReturnType<typeof getMyAddresses>>),
      getMyFavoriteBusinessIds().catch(() => new Set<string>()),
      getCategories(),
      getBusinesses({ citySlug }),
      getCities(),
      hasAvailableWelcomeCoupon().catch(() => false),
      getFreeDeliveryPromo(citySlug).catch(
        () => ({ active: false, minSubtotal: null }) as const,
      ),
      getTopProducts(citySlug),
    ]);

  const defaultAddr = addresses.find((a) => a.is_default) ?? addresses[0];
  const addressDisplay = defaultAddr
    ? `${defaultAddr.street}${defaultAddr.number ? ` ${defaultAddr.number}` : ""}`
    : undefined;

  const favoriteIds = user ? Array.from(favIds) : undefined;
  const activeCity = cities.find((c) => c.slug === citySlug);

  return (
    <div>
      <TopBar address={addressDisplay} cityName={activeCity?.name} />
      {!citySlug && <CityPickerModal cities={cities} />}
      {/* Sin <Suspense>: para cuando se arma este JSX el Promise.all de arriba
          ya se resolvió y HomeClient recibe props listas, así que no había nada
          que suspender y el fallback no se mostraba nunca. El esqueleto real
          vive en loading.tsx, que es lo que Next muestra mientras la página
          espera los datos. */}
        <HomeClient
          sinCiudad={!citySlug}
          businesses={businesses}
          categories={categories}
          favoriteIds={favoriteIds}
          preLaunch={preLaunch}
          showWelcomeCoupon={showWelcomeCoupon}
          freeDelivery={freeDeliveryPromo.active}
          freeDeliveryMinSubtotal={freeDeliveryPromo.minSubtotal}
          cityName={activeCity?.name ?? null}
          showRuleta={Boolean(activeCity?.wheel_enabled)}
          topProducts={topProducts}
        />
    </div>
  );
}
