import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

// En cada pedido y no al compilar: si la base no responde al desplegar, el
// sitemap quedaba publicado sin los comercios hasta el próximo deploy.
export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticUrls: MetadataRoute.Sitemap = [
    // Páginas públicas que Google debe indexar.
    // NO incluir /inicio (requiere login → redirección),
    // ni /registro, /iniciar-sesion (páginas de auth).
    { path: "", priority: 1.0 },
    { path: "/sumate-comercio", priority: 0.8 },
    { path: "/sumate-rider", priority: 0.8 },
    { path: "/sobre", priority: 0.7 },
    { path: "/contacto", priority: 0.6 },
    { path: "/legales/terminos", priority: 0.3 },
    { path: "/legales/privacidad", priority: 0.3 },
  ].map(({ path, priority }) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: "weekly" as const,
    priority,
  }));

  try {
    const supabase = await createClient();
    // Sólo comercios de ciudades que ya operan. Los de una ciudad en
    // pre-lanzamiento muestran "Próximamente" y no pueden recibir pedidos:
    // mandarle esas páginas a Google es mandarle gente a una puerta cerrada,
    // y además compite con las páginas que sí venden.
    const { data } = await supabase
      .from("businesses")
      .select("slug, updated_at, city:cities!inner ( is_pre_launch )")
      .eq("status", "active")
      .eq("cities.is_pre_launch", false);
    const businessUrls: MetadataRoute.Sitemap = (data ?? []).map((b) => ({
      url: `${SITE_URL}/comercio/${b.slug}`,
      lastModified: b.updated_at ? new Date(b.updated_at) : undefined,
      changeFrequency: "weekly",
      priority: 0.6,
    }));
    return [...staticUrls, ...businessUrls];
  } catch {
    return staticUrls;
  }
}
