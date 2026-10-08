"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";

// Estar o no en la app nativa no cambia mientras la página está abierta: no
// hay nada a qué suscribirse.
const sinCambios = () => () => {};

// En la app nativa (iOS/Android) la landing de marketing NO debe ser la
// primera pantalla: sus CTAs principales llevan a /registro, y App Review
// rechazó eso (guía 5.1.1 — no se puede exigir registro para navegar
// productos). Así que apenas monta, si estamos en nativo, redirigimos al
// catálogo (/inicio), donde se navega sin cuenta. Mientras redirige, tapamos
// la landing con un splash para que no se vea ni un frame de los botones de
// registro. En web no renderiza nada y la landing se muestra normal (SEO).
export function NativeHomeRedirect() {
  const router = useRouter();
  // En el server (y al hidratar) da false, igual que antes de Capacitor;
  // useSyncExternalStore pasa al valor real apenas monta sin generar mismatch
  // de hidratación.
  const native = useSyncExternalStore(
    sinCambios,
    () => Capacitor.isNativePlatform(),
    () => false,
  );

  useEffect(() => {
    if (native) router.replace("/inicio");
  }, [native, router]);

  if (!native) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "var(--noche)" }}
    >
      <span className="p-logo">piki</span>
    </div>
  );
}
