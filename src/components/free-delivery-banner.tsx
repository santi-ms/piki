import { Bike } from "@/components/icons";

/**
 * Aviso de envío gratis en el home.
 *
 * Antes la promo sólo se anunciaba en el checkout, o sea después de que la
 * persona ya eligió comercio, armó el carrito, puso su teléfono y marcó su
 * dirección. Ahí no atrae a nadie: le regala el envío a quien ya iba a comprar
 * igual. Para que una promo traiga pedidos tiene que verse ANTES de decidir.
 */
export function FreeDeliveryBanner({ cityName }: { cityName?: string | null }) {
  return (
    <div className="bg-tertiary-container border border-tertiary/40 rounded-2xl px-4 py-3 mb-4 flex items-center gap-3">
      <span className="size-10 shrink-0 rounded-full bg-tertiary/15 flex items-center justify-center">
        <Bike className="size-5 text-on-tertiary-container" />
      </span>
      <div className="min-w-0">
        <p className="text-body-md font-bold text-on-tertiary-container">
          Hoy el envío es gratis{cityName ? ` en todo ${cityName}` : ""}
        </p>
        <p className="text-body-sm text-on-tertiary-container/90">
          En todos los comercios, hasta las 23:59. Lo pone Piki.
        </p>
      </div>
    </div>
  );
}
