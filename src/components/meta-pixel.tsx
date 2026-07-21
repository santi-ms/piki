"use client";

import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { Capacitor } from "@capacitor/core";

const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

// Carga el script del Meta Pixel y dispara PageView en cada navegación de
// SPA. Sin pageviews en transiciones, el Pixel solo trackea la primera
// carga y subreporta visitas. usePathname + useSearchParams nos dan el
// callback que necesitamos.
function PixelRouter() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!PIXEL_ID) return;
    const w = window as unknown as { fbq?: (...args: unknown[]) => void };
    if (typeof w.fbq === "function") {
      w.fbq("track", "PageView");
    }
  }, [pathname, searchParams]);

  return null;
}

export function MetaPixel() {
  // Apple exige el permiso de App Tracking Transparency (popup del sistema)
  // antes de usar herramientas de tracking publicitario como el Pixel de
  // Meta — no lo pedimos, así que lo desactivamos en la app nativa para no
  // arriesgar un rechazo en la revisión de la App Store. La web sigue
  // cargándolo normal.
  if (!PIXEL_ID || Capacitor.isNativePlatform()) return null;

  return (
    <>
      {/* eslint-disable @next/next/no-img-element */}
      <Script id="meta-pixel" strategy="afterInteractive">
        {`
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${PIXEL_ID}');
fbq('track', 'PageView');
        `}
      </Script>
      <noscript>
        <img
          height="1"
          width="1"
          alt=""
          style={{ display: "none" }}
          src={`https://www.facebook.com/tr?id=${PIXEL_ID}&ev=PageView&noscript=1`}
        />
      </noscript>
      <Suspense fallback={null}>
        <PixelRouter />
      </Suspense>
    </>
  );
}

// Helper para disparar eventos custom desde server actions vía cliente o
// directamente desde components. Eventos estándar de Meta:
// https://developers.facebook.com/docs/meta-pixel/reference#standard-events
export function trackPixelEvent(
  event:
    | "Lead"
    | "CompleteRegistration"
    | "AddToCart"
    | "InitiateCheckout"
    | "Purchase"
    | "ViewContent",
  params?: Record<string, unknown>,
) {
  if (typeof window === "undefined") return;
  const w = window as unknown as { fbq?: (...args: unknown[]) => void };
  if (typeof w.fbq === "function") {
    w.fbq("track", event, params ?? {});
  }
}
