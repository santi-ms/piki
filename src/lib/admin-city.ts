import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { getAdminClient } from "@/lib/supabase/admin";

// Filtro de ciudad global del panel admin. Se guarda en una cookie propia
// (distinta de la del cliente, piki_city) para no mezclar "en qué ciudad
// compro" con "qué ciudad estoy administrando". null = todas las ciudades.
export const ADMIN_CITY_COOKIE = "piki_admin_city";

export const getAdminCitySlug = cache(async (): Promise<string | null> => {
  const jar = await cookies();
  const v = jar.get(ADMIN_CITY_COOKIE)?.value;
  return v && v !== "todas" ? v : null;
});

// Resuelve el slug elegido a su city_id (o null si es "todas" o no existe).
// Usado por las páginas del panel para filtrar comercios/riders/pedidos.
// Memoización sólo durante este render: no comparte filtros entre usuarios
// ni conserva resultados viejos cuando se cambia de ciudad o se refresca.
export const getAdminCityId = cache(async (): Promise<string | null> => {
  const slug = await getAdminCitySlug();
  if (!slug) return null;
  const { data } = await getAdminClient()
    .from("cities")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  return data?.id ?? null;
});

// IDs de los comercios de la ciudad elegida (null = todas → sin filtrar). Los
// pedidos no tienen city_id, así que se filtran por sus comercios. Devuelve []
// si la ciudad no tiene comercios (→ el .in() no matchea ninguno, correcto).
export const getAdminCityBusinessIds = cache(async (): Promise<string[] | null> => {
  const cityId = await getAdminCityId();
  if (!cityId) return null;
  const { data } = await getAdminClient()
    .from("businesses")
    .select("id")
    .eq("city_id", cityId);
  return (data ?? []).map((b) => b.id);
});
