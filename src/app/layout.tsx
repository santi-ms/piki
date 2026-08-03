import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { Toaster } from "sonner";
import { PwaInstallPrompt } from "@/components/pwa-install-prompt";
import { MetaPixel } from "@/components/meta-pixel";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Piki · Delivery en Oberá, Misiones | Comida, farmacia, súper",
    template: "%s · Piki",
  },
  description:
    "Pedí comida, farmacia, supermercado, bebidas y más con delivery local en 30 minutos. Operamos en Oberá, Misiones, y estamos abriendo en El Dorado. Comisión justa para comercios, pagos directos al rider. Sin descargas.",
  applicationName: "Piki",
  keywords: [
    "piki",
    "piki delivery",
    "piki oberá",
    "piki el dorado",
    "delivery oberá",
    "delivery el dorado misiones",
    "delivery misiones",
    "pedidos oberá",
    "pedidos el dorado",
    "comida oberá",
    "farmacia delivery oberá",
    "supermercado delivery oberá",
    "rappi oberá",
    "pedidos ya oberá",
    "delivery argentina",
  ],
  authors: [{ name: "KodoLab", url: "https://piki.ar" }],
  creator: "KodoLab",
  publisher: "Piki",
  alternates: { canonical: SITE_URL },
  openGraph: {
    type: "website",
    siteName: "Piki",
    locale: "es_AR",
    url: SITE_URL,
    title: "Piki · Delivery local en Oberá",
    description:
      "Comida, farmacia, súper y más en 30 minutos. Hecho por y para Misiones.",
    images: [
      {
        url: `${SITE_URL}/piki-logo.png`,
        width: 1080,
        height: 1080,
        alt: "Piki — Delivery local en minutos",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Piki · Delivery en Oberá",
    description: "Comida, farmacia, súper. 30 minutos. Local.",
    images: [`${SITE_URL}/piki-logo.png`],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  category: "food",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/piki-logo.png", type: "image/png", sizes: "1080x1080" },
    ],
    apple: [{ url: "/piki-logo.png", type: "image/png", sizes: "1080x1080" }],
    shortcut: "/favicon.svg",
  },
  // Google Search Console verification tag — se completa cuando lo armes
  // en search.google.com/search-console. Mientras tanto lo dejamos vacio.
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  },
};

export const viewport: Viewport = {
  // El naranja de la marca, no el de Tailwind: la barra del navegador mostraba
  // #ea580c, que es un naranja distinto al --color-primary del sistema.
  themeColor: "#C43E00",
  width: "device-width",
  initialScale: 1,
  // Sin maximumScale a propósito. Estaba en 1, lo que le prohíbe el zoom con
  // pinza a todo el mundo — incluido quien lo necesita para leer una dirección
  // o un monto. Es lo que pide WCAG 1.4.4 y lo que PRODUCT.md se compromete a
  // cumplir. El layout es responsive, así que el zoom no rompe nada.
  viewportFit: "cover",
};

// JSON-LD Organization + LocalBusiness. Google lee esto para entender
// qué es Piki y mostrarlo en rich results (knowledge panel, etc.).
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Piki",
  alternateName: "Piki Delivery",
  description:
    "Plataforma de delivery hiperlocal en Misiones, Argentina. Comida, farmacia, supermercado y más en 30 minutos. Operamos en Oberá.",
  url: SITE_URL,
  logo: {
    "@type": "ImageObject",
    url: `${SITE_URL}/piki-logo.png`,
    width: 1080,
    height: 1080,
  },
  sameAs: [
    "https://www.instagram.com/piki.obera/",
    // Sumar otras cuando esten activas (facebook, twitter, etc.)
  ],
  // Ciudades donde se puede pedir HOY, no donde queremos estar. Esto lo lee
  // Google como dato estructurado: declarar una ciudad donde ningún comercio
  // vende manda gente a una puerta cerrada. El Dorado y Paso de los Libres
  // están cargadas en la base pero en pre-lanzamiento; van acá recién cuando
  // dejen de estarlo (ver /admin-piki/ciudades).
  areaServed: [
    {
      "@type": "City",
      name: "Oberá",
      containedInPlace: {
        "@type": "AdministrativeArea",
        name: "Misiones, Argentina",
      },
    },
  ],
  address: {
    "@type": "PostalAddress",
    addressLocality: "Oberá",
    addressRegion: "Misiones",
    addressCountry: "AR",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-AR" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-on-background">
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
        <Toaster
          position="top-center"
          richColors
          closeButton
          toastOptions={{
            className: "!font-sans",
            style: { fontSize: "14px" },
          }}
        />
        <PwaInstallPrompt />
        <MetaPixel />
        <Analytics />
        {/* SpeedInsights sacado: 41K puntos contra un tope de 10K en el plan,
            cuatro veces pasado y el peor excedido de la cuenta. Es telemetría
            de rendimiento que no mira nadie, así que era el corte más barato.
            Volver a montarlo es agregar el componente de nuevo. */}
      </body>
    </html>
  );
}
