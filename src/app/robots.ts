import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin/",
          "/admin-piki/",
          "/rider/",
          "/perfil/",
          "/checkout",
          "/inicio",        // requiere login
          "/registro",      // página de auth
          "/iniciar-sesion", // página de auth
          "/pedidos/",      // historial privado
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
