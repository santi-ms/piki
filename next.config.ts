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
    ];
  },
};

export default nextConfig;
