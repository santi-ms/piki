"use client";

import { Printer } from "@/components/icons";
import { useComandaPrint } from "./use-comanda-print";
import type { ComandaOrder } from "./comanda-ticket";

// Reimprimir a mano desde el detalle del pedido. Existe porque la impresión
// automática se marca como hecha antes de mandar el papel: si se trabó el
// rollo, se cortó la luz o el pedido entró con el panel cerrado, este es el
// camino de vuelta. Sin esto la comanda perdida no se recupera.
export function ComandaPrintButton({
  order,
  businessName,
}: {
  order: ComandaOrder;
  businessName: string;
}) {
  const { imprimir, imprimiendo, portal } = useComandaPrint(businessName);

  return (
    <>
      <button
        type="button"
        onClick={() => imprimir(order)}
        disabled={imprimiendo}
        className="inline-flex items-center gap-2 text-body-sm font-semibold text-on-surface-variant hover:text-on-surface disabled:opacity-50 transition-colors"
      >
        <Printer className="size-4" />
        Imprimir comanda
      </button>
      {portal}
    </>
  );
}
