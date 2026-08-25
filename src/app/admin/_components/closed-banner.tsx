"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toggleOpenAction } from "../actions";

// Sticky red banner shown on the admin dashboard when an approved business
// is closed. Closed status is easy to forget about (the small toggle lives
// in the header), so we surface a hard-to-miss CTA to reopen.
export function ClosedBanner({
  slug,
  businessId,
  preLaunch = false,
  promoRate = null,
  promoDias,
  ciudad,
}: {
  slug: string;
  businessId: string;
  preLaunch?: boolean;
  // Comisión bonificada que le espera a este comercio cuando abra su ciudad.
  // Va acá porque es lo que se le prometió al invitarlo: si se registra por esa
  // promesa y después el panel no la menciona, el comercio queda pensando que
  // no se la aplicaron.
  promoRate?: number | null;
  promoDias?: number;
  ciudad?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const open = () => {
    startTransition(async () => {
      try {
        const r = await toggleOpenAction(slug, businessId, true);
        if ("error" in r) {
          toast.error(r.error);
          return;
        }
        // Que la acción no haya fallado NO quiere decir que el comercio haya
        // quedado abierto: si el horario cargado no cubre este momento, sigue
        // cerrado para los clientes. Antes acá salía el mensaje verde igual y
        // el dueño se quedaba esperando pedidos que no iban a entrar.
        if (r.abierto) {
          toast.success("Tu comercio ya está abierto");
        } else {
          toast.warning("Seguís cerrado: tu horario de hoy no cubre este momento", {
            description: "Cambialo en Comercio → Horarios de atención.",
            duration: 9000,
          });
        }
        router.refresh();
      } catch {
        // Sin internet la llamada nunca llega y no vuelve ningún error: sin
        // esto, el botón dejaba de girar y no pasaba nada más.
        toast.error("No pudimos conectar. Tu comercio sigue cerrado.");
      }
    });
  };

  if (preLaunch) {
    return (
      <section className="bg-surface-container-low border border-outline-variant/60 rounded-2xl px-4 py-3 mb-4 flex items-center gap-3">
        <span className="text-xl shrink-0">🚀</span>
        <div className="flex-1 min-w-0">
          <p className="text-body-md font-bold leading-tight">
            Piki aún no está lanzado
          </p>
          <p className="text-body-sm text-on-surface-variant leading-tight">
            Aprovechá para cargar tu menú y configurar todo. El botón para abrir estará disponible el día de la inauguración.
          </p>
          {promoRate !== null && (
            <p className="text-body-sm text-primary font-semibold leading-tight mt-1.5">
              🎁 Tenés {promoRate}% de comisión durante los primeros{" "}
              {promoDias ?? 30} días desde que abramos
              {ciudad ? ` en ${ciudad}` : ""}. Los días se cuentan desde el
              lanzamiento, así que registrarte antes no te gasta ninguno.
            </p>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="sticky top-2 z-20 bg-error text-on-error rounded-2xl px-4 py-3 mb-4 shadow-card flex items-center gap-3">
      <span
        className="size-3 rounded-full bg-on-error/90 shrink-0 animate-pulse"
        aria-hidden
      />
      <div className="flex-1 min-w-0">
        <p className="text-body-md font-bold leading-tight">
          Estás cerrado
        </p>
        <p className="text-body-sm leading-tight opacity-90">
          Los clientes no pueden hacerte pedidos. Tocá el botón para abrir.
        </p>
      </div>
      {/* La secundaria va con los colores dados vuelta: el botón vive sobre el
          rojo del cartel, así que la pastilla es blanca y la letra roja. */}
      <Button
        type="button"
        variant="secondary"
        onClick={open}
        loading={pending}
        className="shrink-0 text-error border-transparent"
      >
        Abrir comercio
      </Button>
    </section>
  );
}
