import type { Metadata } from "next";
import { Suspense } from "react";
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
      <Suspense fallback={<HomeSkeleton />}>
        <HomeClient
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
      </Suspense>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <>
      {/* Search skeleton */}
      <div className="bg-primary px-4 pt-1 pb-4">
        <div className="max-w-5xl mx-auto">
          <div className="h-12 rounded-full bg-white/30 animate-pulse" />
        </div>
      </div>
      {/* Promo carousel skeleton */}
      <div className="px-4 md:px-12 pt-4 mb-6">
        <div className="max-w-5xl mx-auto h-[104px] rounded-2xl bg-surface-container-high animate-pulse" />
      </div>
      {/* Category tiles skeleton */}
      <div className="px-4 md:px-12 mb-6">
        <div className="max-w-5xl mx-auto">
          <div className="h-6 w-36 mb-3 rounded-full bg-surface-container-high animate-pulse" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="col-span-2 h-[84px] rounded-2xl bg-surface-container-high animate-pulse" />
            <div className="h-[76px] rounded-2xl bg-surface-container-high animate-pulse" />
            <div className="h-[76px] rounded-2xl bg-surface-container-high animate-pulse" />
          </div>
        </div>
      </div>
      {/* Cards skeleton */}
      <div className="px-4 md:px-12 py-4">
        <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-0 sm:gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="sm:rounded-2xl overflow-hidden bg-surface-container-lowest sm:shadow-card">
              <div className="aspect-[16/8] sm:aspect-[16/9] bg-surface-container-high animate-pulse" />
              <div className="p-4 space-y-2">
                <div className="h-5 w-2/3 rounded-full bg-surface-container-high animate-pulse" />
                <div className="h-4 w-1/3 rounded-full bg-surface-container-high animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
