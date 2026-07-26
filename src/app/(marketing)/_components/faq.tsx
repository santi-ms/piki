"use client";

import { useState } from "react";
import { Plus } from "@/components/icons";

const items = [
  {
    q: "¿Cuánto cuesta el envío?",
    a: "Depende de la distancia entre el comercio y tu casa. Lo ves antes de confirmar el pedido — sin sorpresas. La base arranca en $2.000 y sube según la distancia.",
  },
  {
    q: "¿Cómo se paga el pedido?",
    a: "Los pedidos se pagan con Mercado Pago antes de la entrega — podés usar tarjeta, débito o saldo de tu cuenta MP. El costo de envío se lo pagás directamente al rider cuando llegue, en efectivo o por transferencia.",
  },
  {
    q: "¿Qué pasa si me cancelan el pedido?",
    a: "Te devolvemos el 100% automáticamente a través de Mercado Pago. La plata vuelve a tu cuenta en 24 a 72 horas.",
  },
  {
    q: "¿Cómo me sumo como comercio?",
    a: "Te das de alta desde la app o nos escribís. En el día activamos tu cuenta, cargás tu menú y empezás a recibir pedidos. La comisión es transparente y se descuenta del subtotal.",
  },
  {
    q: "¿Cómo me sumo como repartidor?",
    a: "Necesitás DNI, vehículo (moto, auto, bici o a pie) y ganas de laburar. Te aprobamos la cuenta en horas y elegís cuándo prendés la app.",
  },
  {
    q: "¿En qué barrios reparten?",
    a: "Ahora cubrimos Oberá y El Dorado (centro y la mayoría de los barrios de cada ciudad). Si tu casa todavía no entra, escribinos y te contamos cuándo llegamos a tu zona.",
  },
];

export function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <ul className="space-y-3">
      {items.map((it, i) => {
        const isOpen = open === i;
        return (
          <li
            key={i}
            className={`rounded-2xl bg-surface-container-lowest border transition-all ${
              isOpen
                ? "border-primary/40 shadow-card"
                : "border-outline-variant/40"
            }`}
          >
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              className="w-full text-left flex items-center justify-between gap-4 px-5 py-4"
            >
              <span className="text-body-md font-semibold">{it.q}</span>
              <span
                className={`shrink-0 size-8 rounded-full flex items-center justify-center transition-transform ${
                  isOpen
                    ? "bg-primary text-on-primary rotate-45"
                    : "bg-surface-container text-on-surface-variant"
                }`}
              >
                <Plus className="size-4" />
              </span>
            </button>
            <div
              className={`grid transition-all duration-300 ease-out ${
                isOpen
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="overflow-hidden">
                <p className="px-5 pb-5 text-body-md text-on-surface-variant">
                  {it.a}
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
