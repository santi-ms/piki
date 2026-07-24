"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";

// En la app nativa (iOS/Android) la landing de marketing NO debe ser la
// primera pantalla: sus CTAs principales llevan a /registro, y App Review
// rechazó eso (guía 5.1.1 — no se puede exigir registro para navegar
// productos). Así que apenas monta, si estamos en nativo, redirigimos al
// catálogo (/inicio), donde se navega sin cuenta. Mientras redirige, tapamos
// la landing con un splash para que no se vea ni un frame de los botones de
// registro. En web no renderiza nada y la landing se muestra normal (SEO).
export function NativeHomeRedirect() {
  const router = useRouter();
  // Arranca en false (igual que el render del server, que no tiene Capacitor)
  // para no generar mismatch de hidratación; se corrige apenas monta.
  const [native, setNative] = useState(false);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      setNative(true);
      router.replace("/inicio");
    }
  }, [router]);

  if (!native) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
      <span className="text-[30px] font-black text-primary leading-none tracking-tight">
        piki
      </span>
    </div>
  );
}
