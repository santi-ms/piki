import Link from "next/link";
import { Heart } from "@/components/icons";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { BusinessCard } from "@/components/business-card";

export default async function FavoritosPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="px-4 md:px-12 py-12 max-w-2xl mx-auto text-center">
        <div className="size-20 mx-auto rounded-full bg-surface-container-high flex items-center justify-center mb-4">
          <Heart className="size-9 text-on-surface-variant" />
        </div>
        <h1 className="text-headline-lg font-bold mb-2">Tus favoritos</h1>
        <p className="text-body-md text-on-surface-variant mb-6">
          Iniciá sesión para guardar tus comercios preferidos.
        </p>
        <Link
          href="/iniciar-sesion?next=/favoritos"
          className="inline-block bg-primary text-on-primary px-5 py-3 rounded-full font-semibold"
        >
          Iniciar sesión
        </Link>
      </div>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("favorites")
    .select(
      `created_at,
       business:businesses!favorites_business_id_fkey(
         id, slug, name, cover_url, is_open_now, rating_avg, rating_count,
         avg_prep_time_minutes, min_order_amount,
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
      <div className="px-4 md:px-12 py-12 max-w-2xl mx-auto text-center">
        <div className="size-20 mx-auto rounded-full bg-surface-container-high flex items-center justify-center mb-4">
          <Heart className="size-9 text-on-surface-variant" />
        </div>
        <h1 className="text-headline-lg font-bold mb-2">Sin favoritos aún</h1>
        <p className="text-body-md text-on-surface-variant mb-6">
          Tocá el corazón en cualquier comercio para guardarlo acá.
        </p>
        <Link
          href="/inicio"
          className="inline-block bg-primary text-on-primary px-5 py-3 rounded-full font-semibold"
        >
          Explorar comercios
        </Link>
      </div>
    );
  }

  return (
    <div className="px-4 md:px-12 py-8 max-w-5xl mx-auto">
      <h1 className="text-headline-lg font-bold mb-1 flex items-center gap-2">
        <Heart className="size-6 fill-primary text-primary" />
        Tus favoritos
      </h1>
      <p className="text-body-sm text-on-surface-variant mb-6">
        {favorites.length} {favorites.length === 1 ? "comercio" : "comercios"}{" "}
        guardado{favorites.length === 1 ? "" : "s"}.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {favorites.map((b) => {
          const cat = Array.isArray(b.category) ? b.category[0] : b.category;
          return (
            <BusinessCard
              key={b.id}
              slug={b.slug}
              name={b.name}
              coverUrl={b.cover_url}
              category={cat?.name}
              ratingAvg={b.rating_avg}
              ratingCount={b.rating_count}
              prepTimeMin={b.avg_prep_time_minutes}
              minOrderAmount={b.min_order_amount}
              isOpen={b.is_open_now}
            />
          );
        })}
      </div>
    </div>
  );
}
