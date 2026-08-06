import { Bike } from "@/components/icons";
import { formatARS } from "@/lib/utils";

/**
 * Aviso de envío gratis en el home.
 *
 * Antes la promo sólo se anunciaba en el checkout, o sea después de que la
 * persona ya eligió comercio, armó el carrito, puso su teléfono y marcó su
 * dirección. Ahí no atrae a nadie: le regala el envío a quien ya iba a comprar
 * igual. Para que una promo traiga pedidos tiene que verse ANTES de decidir.
 *
 * Comparte el diseño con WelcomeCouponBanner a propósito: las dos son "la
 * tarjeta de promo del home" y conviene que se lean igual. Incluido el margen
 * lateral propio (px-4 md:px-12), que es lo que la alinea con el resto del
 * catálogo — sin eso queda pegada a los bordes de la pantalla.
 */
export function FreeDeliveryBanner({
  cityName,
  minSubtotal = null,
}: {
  cityName?: string | null;
  /** Subtotal mínimo para que aplique. null = sin mínimo. */
  minSubtotal?: number | null;
}) {
  return (
    <div className="px-4 md:px-12 mb-6">
      <div
        className="relative overflow-hidden rounded-2xl p-5 text-on-primary shadow-floating"
        style={{ background: "linear-gradient(135deg, #C43E00 0%, #A83400 100%)" }}
      >
        <div className="flex items-center gap-4">
          <div className="size-12 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <Bike className="size-6" />
          </div>
          <div className="min-w-0">
            <p className="text-label-md font-semibold text-on-primary uppercase tracking-wide">
              Promo de hoy
            </p>
            <p className="text-headline-md font-black leading-tight">
              Envío gratis
            </p>
            <p className="text-body-sm text-on-primary mt-0.5">
              {minSubtotal
                ? `En pedidos desde ${formatARS(minSubtotal)}`
                : `En todos los comercios${cityName ? ` de ${cityName}` : ""}`}
              {" · hasta las 23:59"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
