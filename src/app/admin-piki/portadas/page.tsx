import { getAdminClient } from "@/lib/supabase/admin";
import { PortadasClient } from "./portadas-client";

export const metadata = { title: "Portadas y logos · Piki Admin" };

export default async function PortadasPage() {
  const supabase = getAdminClient();
  const { data } = await supabase
    .from("businesses")
    .select(
      "id, slug, name, cover_url, logo_url, category:categories(name)",
    )
    .order("name");

  const businesses = (data ?? []).map((b) => {
    const cat = Array.isArray(b.category) ? b.category[0] : b.category;
    return {
      id: b.id,
      slug: b.slug,
      name: b.name,
      cover_url: b.cover_url,
      logo_url: b.logo_url,
      categoryName: cat?.name ?? null,
    };
  });

  const sinPortada = businesses.filter((b) => !b.cover_url).length;

  return (
    <div>
      <h1 className="text-headline-lg font-bold mb-1">Portadas y logos</h1>
      <p className="text-body-sm text-on-surface-variant mb-1">
        Editá las fotos de portada y logo de cada comercio. Los cambios se guardan al instante.
      </p>
      {sinPortada > 0 && (
        <p className="text-label-md text-on-error-container bg-error-container inline-block px-3 py-1 rounded-full mb-6">
          {sinPortada} {sinPortada === 1 ? "comercio sin portada" : "comercios sin portada"}
        </p>
      )}
      {sinPortada === 0 && (
        <p className="text-label-md text-success inline-block mb-6">
          Todos los comercios tienen portada ✓
        </p>
      )}
      <PortadasClient businesses={businesses} />
    </div>
  );
}
