import type { Metadata } from "next";
import Link from "next/link";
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

  let panelHref = role === "admin" ? "/admin-piki" : role === "business" ? "/admin" : role === "rider" ? "/rider" : null;
  let panelLabel = role === "admin" ? "Panel de Piki" : role === "business" ? "Mi comercio" : "Repartir";
  if (user && !panelHref) {
    const { data: fleet } = await getAdminClient().from("fleets").select("id")
      .or(`owner_user_id.eq.${user.id},and(owner_user_id.is.null,owner_email.eq."${(user.email ?? "").toLowerCase()}")`)
      .limit(1).maybeSingle();
    if (fleet) { panelHref = "/flota"; panelLabel = "Mi flota"; }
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
      {panelHref && (
        <nav aria-label="Cambiar de actividad" className="flex items-center justify-between gap-3 px-4 md:px-12 py-2 bg-surface-container-lowest border-b border-outline-variant">
          <span className="text-body-sm font-semibold">Estás en Pedir</span>
          <Link href={panelHref} className="min-h-11 inline-flex items-center text-body-sm font-semibold text-primary">Ir a {panelLabel}</Link>
        </nav>
      )}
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
