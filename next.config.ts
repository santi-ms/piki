import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      // Accept image URLs served from any Supabase project — covers our
      // current bucket origin plus future regional moves.
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
  // Android Trusted Web Activity (Play Store) lee /.well-known/assetlinks.json
  // para asociar la app con el dominio. Forzamos Content-Type correcto y
  // cache razonable (1h) — si rotamos la firma de la app, el TTL se respeta.
  async redirects() {
    return [
      // Google busca favicon.ico en la raíz. Lo redirigimos al SVG.
      {
        source: "/favicon.ico",
        destination: "/favicon.svg",
        permanent: true,
      },
    ];
  },

  async headers() {
    return [
      {
        source: "/.well-known/assetlinks.json",
        headers: [
          { key: "Content-Type", value: "application/json" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
      {
        // Headers de seguridad de bajo riesgo (no rompen nada existente).
        // Ojo: NO agregamos Content-Security-Policy acá — con Mercado Pago,
        // Google OAuth, Meta Pixel, Vercel Analytics, Supabase y los tiles
        // de Leaflet como orígenes legítimos, una CSP mal armada puede
        // romper el checkout en producción sin que se note en dev. Arma esa
        // CSP con acceso a un entorno donde se pueda probar el flujo de pago
        // real antes de activarla.
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), geolocation=(self), microphone=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
