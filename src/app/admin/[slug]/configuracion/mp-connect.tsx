"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

type Props = {
  businessId: string;
  mpUserId: number | null;
  settlesViaPlatform?: boolean;
};

export function MPConnect({ businessId, mpUserId, settlesViaPlatform }: Props) {
  const searchParams = useSearchParams();

  // Mostrar toast según el resultado del OAuth
  useEffect(() => {
    const mp = searchParams.get("mp");
    if (mp === "ok") toast.success("¡Mercado Pago conectado correctamente!");
    if (mp === "error") toast.error("No pudimos conectar Mercado Pago. Intentá de nuevo.");
  }, [searchParams]);

  return (
    <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
      <h2 className="text-headline-md font-semibold mb-1">Mercado Pago</h2>
      <p className="text-body-sm text-on-surface-variant mb-4">
        Conectá tu cuenta de Mercado Pago para recibir pagos online. Piki retiene
        automáticamente su comisión y el resto va directo a tu cuenta.
      </p>

      {mpUserId ? (
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-full bg-success/15 flex items-center justify-center text-success text-lg">
            ✓
          </div>
          <div>
            <p className="text-body-md font-semibold">Cuenta conectada</p>
            <p className="text-label-md text-on-surface-variant">
              ID de usuario MP: {mpUserId}
            </p>
          </div>
          <a
            href={`/api/mp/oauth/url?businessId=${businessId}`}
            className="ml-auto text-label-md text-primary font-semibold"
          >
            Reconectar
          </a>
        </div>
      ) : settlesViaPlatform ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-full bg-primary-container/40 flex items-center justify-center text-primary text-lg">
              ℹ
            </div>
            <div>
              <p className="text-body-md font-semibold">Piki cobra por vos, por ahora</p>
              <p className="text-label-md text-on-surface-variant">
                Mientras no conectés tu propia cuenta, Piki recibe el pago y te
                liquida el resto aparte.
              </p>
            </div>
          </div>
          <a
            href={`/api/mp/oauth/url?businessId=${businessId}`}
            // El celeste de Mercado Pago un escalón más oscuro. Con el original
            // (#009EE3) el blanco encima da 3,00:1, abajo del piso de 4,5:1, y es
            // el botón del paso que traba a 12 de 25 comercios. #0072B1 da 5,20:1
            // y se sigue leyendo como Mercado Pago.
            className="inline-flex items-center gap-2 min-h-11 bg-[#0072B1] text-white font-bold px-5 rounded-full text-body-sm"
          >
            Conectar mi propia cuenta
          </a>
        </div>
      ) : (
        <a
          href={`/api/mp/oauth/url?businessId=${businessId}`}
          // El celeste de Mercado Pago un escalón más oscuro. Con el original
            // (#009EE3) el blanco encima da 3,00:1, abajo del piso de 4,5:1, y es
            // el botón del paso que traba a 12 de 25 comercios. #0072B1 da 5,20:1
            // y se sigue leyendo como Mercado Pago.
            className="inline-flex items-center gap-2 min-h-11 bg-[#0072B1] text-white font-bold px-5 rounded-full text-body-sm"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.562 8.248l-6.54 8.04a.75.75 0 01-1.18-.045l-2.72-3.808a.75.75 0 011.21-.865l2.12 2.968 5.95-7.315a.75.75 0 011.16.945v.08z"/>
          </svg>
          Conectar Mercado Pago
        </a>
      )}
    </section>
  );
}
