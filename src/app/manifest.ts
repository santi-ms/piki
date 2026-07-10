import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Piki — Delivery en Misiones",
    short_name: "Piki",
    description:
      "Pedí comida, farmacia, súper y más en Oberá y El Dorado. Listo en 30 minutos.",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fff8f6",
    theme_color: "#ea580c",
    lang: "es-AR",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/piki-logo.png",
        sizes: "1080x1080",
        type: "image/png",
        purpose: "any",
      },
    ],
    categories: ["food", "shopping", "business"],
  };
}
