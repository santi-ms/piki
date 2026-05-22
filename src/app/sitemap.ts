import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticUrls: MetadataRoute.Sitemap = [
    "",
    "/inicio",
    "/sumate-comercio",
    "/sumate-rider",
    "/registro",
    "/iniciar-sesion",
    "/legales/terminos",
    "/legales/privacidad",
    "/contacto",
    "/sobre",
  ].map((p) => ({
    url: `${SITE_URL}${p}`,
    changeFrequency: "weekly",
    priority: p === "" ? 1 : 0.7,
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
