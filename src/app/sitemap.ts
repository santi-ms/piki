import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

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
    const { data } = await supabase
      .from("businesses")
      .select("slug, updated_at")
      .eq("status", "active");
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
