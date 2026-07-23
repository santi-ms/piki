import { getAdminCitySlug } from "@/lib/admin-city";
import { getCities } from "@/lib/queries";

// Badge que aclara, en las páginas filtrables del panel, que lo que se ve está
// acotado a una ciudad (para no confundir números filtrados con globales). No
// renderiza nada cuando el filtro es "Todas".
export async function AdminCityBadge() {
  const slug = await getAdminCitySlug();
  if (!slug) return null;
  const cities = await getCities();
  const city = cities.find((c) => c.slug === slug);
  if (!city) return null;
  return (
    <span className="inline-flex items-center gap-1 text-label-md font-semibold px-2.5 py-1 rounded-full bg-primary-container/40 text-on-primary-container">
      📍 {city.name}
    </span>
  );
}
