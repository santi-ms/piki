"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ComandaTicket, type ComandaOrder } from "./comanda-ticket";

// Toda la mecánica de sacar una comanda por la impresora, en un solo lugar:
// la usan la impresión automática del panel y el botón de reimprimir del
// detalle del pedido.
//
// El ticket se monta en un portal colgado de <body> y no dentro del árbol del
// panel porque la regla de impresión oculta `body > *:not(#comanda-print-portal)`.
// Si el portal quedara adentro de un contenedor del panel, ese contenedor sería
// el que se oculta y se llevaría puesto el ticket.
export function useComandaPrint(businessName: string) {
  // No hace falta un flag de "ya montó" para tocar document.body: `orden`
  // arranca en null y solo lo setea un click o un efecto, que corren únicamente
  // en el cliente. Mientras se renderiza en el servidor el portal es null y
  // nadie mira el DOM.
  const [orden, setOrden] = useState<ComandaOrder | null>(null);

  useEffect(() => {
    if (!orden) return;

    document.body.classList.add("piki-imprimiendo-comanda");
    let terminado = false;

    const terminar = () => {
      if (terminado) return;
      terminado = true;
      document.body.classList.remove("piki-imprimiendo-comanda");
      setOrden(null);
    };

    // Dos frames: uno para que React commitee el portal y otro para que el
    // navegador lo pinte. Con uno solo, Chrome llegó a mandar la hoja vacía.
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        window.addEventListener("afterprint", terminar, { once: true });
        try {
          window.print();
        } finally {
          // print() bloquea hasta que se cierra el diálogo en la mayoría de los
          // navegadores, y con --kiosk-printing vuelve enseguida sin disparar
          // afterprint en algunas versiones. El timeout es la red para que no
          // quede esperando un evento que no llega.
          setTimeout(terminar, 500);
        }
      }),
    );

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("afterprint", terminar);
      document.body.classList.remove("piki-imprimiendo-comanda");
    };
  }, [orden]);

  const portal = orden
    ? createPortal(
        <div id="comanda-print-portal">
          <ComandaTicket order={orden} businessName={businessName} />
        </div>,
        document.body,
      )
    : null;

  return { imprimir: setOrden, imprimiendo: orden !== null, portal };
}
