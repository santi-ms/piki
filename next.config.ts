import type { NextConfig } from "next";

// Armada a partir de un inventario exhaustivo de cada origen externo que el
// código realmente carga (grep de "https://" en src/): Google Identity
// Services (login), Meta Pixel, tiles de OpenStreetMap + iconos de Leaflet
// vía unpkg, avatares de Google, imágenes de Unsplash y Supabase (API +
// Realtime vía wss). Mercado Pago NO necesita entrar acá: el checkout
// redirige con `window.location.href`, una navegación de página completa
// que la CSP no restringe.
// 'unsafe-inline' en script/style-src es necesario por los <script
// type="application/ld+json"> de layout.tsx, el bootstrap de Next.js/React,
// y los `style={{ animationDelay }}` inline que se usan en toda la UI —
// migrar a nonces sería un cambio más grande, no algo para meter a ciegas
// junto con el resto de esta auditoría.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://accounts.google.com https://connect.facebook.net https://va.vercel-scripts.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://images.unsplash.com https://lh3.googleusercontent.com https://*.supabase.co https://unpkg.com https://www.facebook.com https://tile.openstreetmap.org",
  "font-src 'self' data:",
  // nominatim.openstreetmap.org es el buscador de direcciones: el checkout y
  // el alta de direcciones le pegan desde el navegador para convertir la calle
  // escrita en un punto del mapa. Faltaba en esta lista, así que el día que
  // este header deje de ser Report-Only y empiece a bloquear de verdad, buscar
  // una dirección iba a dejar de funcionar sin ningún error visible.
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://nominatim.openstreetmap.org https://www.facebook.com https://accounts.google.com https://vitals.vercel-insights.com",
  "frame-src 'self' https://accounts.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // El default es 1MB y no alcanza para las fotos de la carta que manda
      // el comercio (hasta 5, comprimidas a ~550KB c/u en el navegador). El
      // action valida además el peso por foto y el total; 4MB deja margen y
      // sigue por debajo del tope de request de Vercel (4.5MB).
      bodySizeLimit: "4mb",
    },
  },
  images: {
    // Servimos las imágenes directo desde su origen (CDN de Supabase, que ya
    // las cachea con cacheControl) en vez de pasarlas por el optimizador de
    // Vercel. Ese optimizador tiene una cuota mensual de imágenes-fuente; al
    // superarla devuelve 402 (Payment Required) y CUALQUIER imagen nueva sale
    // rota — portadas, logos y fotos de productos de comercios recién sumados.
    // Con un marketplace que agrega imágenes nuevas todo el tiempo, la cuota se
    // agota siempre, así que la arquitectura correcta es no depender de él.
    // Contrapartida: no hay resize/webp automático, por eso conviene comprimir
    // en el cliente al subir (ver ImageUploader).
    unoptimized: true,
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
      // El diseño nuevo de la home se armó en /prototipo antes de reemplazar
      // a la anterior. Si alguien guardó o compartió ese link, que llegue a la
      // home de verdad.
      {
        source: "/prototipo",
        destination: "/",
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
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), geolocation=(self), microphone=()",
          },
          // Report-Only: no bloquea nada todavía, solo loguea violaciones en
          // la consola del navegador. Usá la app unos días (login con
          // Google, checkout, chat, mapa de tracking) y fijate si aparece
          // algún "Content-Security-Policy" warning en devtools. Si no
          // aparece nada, renombrá el header de abajo a
          // "Content-Security-Policy" (sin "-Report-Only") para que empiece
          // a bloquear de verdad.
          { key: "Content-Security-Policy-Report-Only", value: CSP },
        ],
      },
    ];
  },
};

export default nextConfig;
