import Link from "next/link";
import { Heart } from "@/components/icons";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getPreLaunchMode } from "@/lib/queries";
import { getActiveCitySlug } from "@/lib/city";
import { BusinessCard } from "@/components/business-card";

export default async function FavoritosPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center animate-fade-up">
        <div className="size-24 rounded-full bg-primary/10 flex items-center justify-center mb-5">
          <Heart className="size-11 text-primary" />
        </div>
        <h1 className="text-headline-lg font-black text-on-surface mb-2">Tus favoritos</h1>
        <p className="text-body-md text-on-surface-variant mb-8 max-w-xs">
          Iniciá sesión para guardar tus comercios preferidos y encontrarlos rápido.
        </p>
        <Link
          href="/iniciar-sesion?next=/favoritos"
          className="bg-primary text-on-primary px-8 py-3.5 rounded-full font-bold shadow-floating"
        >
          Iniciar sesión
        </Link>
      </div>
    );
  }

  const citySlug = await getActiveCitySlug();
  const [supabase, preLaunch] = await Promise.all([createClient(), getPreLaunchMode(citySlug)]);
  const { data } = await supabase
    .from("favorites")
    .select(
      `created_at,
       business:businesses!favorites_business_id_fkey(
         id, slug, name, cover_url, logo_url, is_open_now, rating_avg, rating_count,
         avg_prep_time_minutes, min_order_amount, mp_user_id, settles_via_platform, admin_paused,
         category:categories(name)
       )`,
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const favorites = (data ?? [])
    .map((row) => (Array.isArray(row.business) ? row.business[0] : row.business))
    .filter(Boolean);

  if (favorites.length === 0) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center animate-fade-up">
        <div className="size-24 rounded-full bg-primary/10 flex items-center justify-center mb-5">
          <Heart className="size-11 text-primary" />
        </div>
        <h1 className="text-headline-lg font-black text-on-surface mb-2">Sin favoritos aún</h1>
        <p className="text-body-md text-on-surface-variant mb-8 max-w-xs">
          Tocá el corazón en cualquier comercio para guardarlo acá y volver más rápido.
        </p>
        <Link
          href="/inicio"
          className="bg-primary text-on-primary px-8 py-3.5 rounded-full font-bold shadow-floating"
        >
          Explorar comercios
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 pt-safe-5 pb-10">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5 animate-fade-up">
        <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center">
          <Heart className="size-5 fill-primary text-primary" />
        </div>
        <div>
          <h1 className="text-headline-md font-black text-on-surface leading-tight">
            Tus favoritos
          </h1>
          <p className="text-label-md text-on-surface-variant">
            {favorites.length} {favorites.length === 1 ? "comercio guardado" : "comercios guardados"}
          </p>
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-0 sm:gap-4 divide-y divide-outline-variant/40 sm:divide-y-0">
        {favorites.map((b, idx) => {
          const cat = Array.isArray(b.category) ? b.category[0] : b.category;
          return (
            <div
              key={b.id}
              className="animate-fade-up"
              style={{ animationDelay: `${idx * 50 + 60}ms`, opacity: 0 }}
            >
              <BusinessCard
                slug={b.slug}
                name={b.name}
                coverUrl={b.cover_url}
                logoUrl={(b as { logo_url?: string | null }).logo_url}
                category={cat?.name}
                ratingAvg={b.rating_avg}
                ratingCount={b.rating_count}
                prepTimeMin={b.avg_prep_time_minutes}
                minOrderAmount={b.min_order_amount}
                isOpen={b.is_open_now ?? true}
                preLaunch={
                  preLaunch ||
                  Boolean(b.admin_paused) ||
                  !(b.mp_user_id || b.settles_via_platform)
                }
                businessId={b.id}
                isFavorite={true}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
