"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { Printer } from "@/components/icons";
import { useComandaPrint } from "./use-comanda-print";
import type { ComandaOrder } from "./comanda-ticket";

// Impresión automática de la comanda cuando entra un pedido.
//
// Se apoya en el realtime que ya existe: OrdersWatcher hace router.refresh()
// cuando cambia un pedido, el server component vuelve a renderizar la lista y
// este componente recibe props nuevas. No hay una segunda suscripción.
//
// El switch vive en localStorage y NO en la base a propósito: la impresora está
// enchufada a una máquina concreta, no a la cuenta del comercio. Guardarlo en
// businesses haría que el dueño abriera el panel en el celular y el teléfono
// intentara imprimir, o peor, que se comiera la comanda que tenía que salir en
// la cocina.

const claveActivo = (businessId: string) => `piki:comanda-auto:${businessId}`;
const claveImpresas = (businessId: string) => `piki:comandas-impresas:${businessId}`;

// Alcanza para varios días de pedidos y evita que la clave crezca sin techo.
const MAX_RECORDADAS = 200;

// Si la impresión automática está prendida en esta computadora. Vive en
// localStorage; si no se puede escribir ahí, el valor queda en memoria mientras
// la página siga abierta.
const activoEnMemoria = new Map<string, boolean>();
const oyentesActivo = new Set<() => void>();

function suscribirActivo(cb: () => void) {
  oyentesActivo.add(cb);
  return () => {
    oyentesActivo.delete(cb);
  };
}

function leerActivo(businessId: string): boolean {
  const enMemoria = activoEnMemoria.get(businessId);
  if (enMemoria !== undefined) return enMemoria;
  try {
    return localStorage.getItem(claveActivo(businessId)) === "1";
  } catch {
    return false;
  }
}

function escribirActivo(businessId: string, valor: boolean) {
  try {
    localStorage.setItem(claveActivo(businessId), valor ? "1" : "0");
  } catch {
    // Ver comentario de guardarImpresas.
    activoEnMemoria.set(businessId, valor);
  }
  oyentesActivo.forEach((cb) => cb());
}

const activoEnElServidor = () => false;

function leerImpresas(businessId: string): string[] {
  try {
    const raw = localStorage.getItem(claveImpresas(businessId));
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(arr)
      ? arr.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function guardarImpresas(businessId: string, ids: string[]) {
  try {
    localStorage.setItem(
      claveImpresas(businessId),
      JSON.stringify(ids.slice(-MAX_RECORDADAS)),
    );
  } catch {
    // Modo privado o storage lleno: sin persistencia el dedupe dura lo que la
    // pestaña, que es preferible a romper el panel.
  }
}

export function ComandaPrinter({
  businessId,
  businessName,
  orders,
}: {
  businessId: string;
  businessName: string;
  orders: ComandaOrder[];
}) {
  const { imprimir, imprimiendo, portal } = useComandaPrint(businessName);
  const leerActivoDeEsteComercio = useCallback(
    () => leerActivo(businessId),
    [businessId],
  );
  const activo = useSyncExternalStore(
    suscribirActivo,
    leerActivoDeEsteComercio,
    activoEnElServidor,
  );
  // Refs y no estado: se consultan y actualizan dentro de los efectos que
  // deciden qué encolar, y como estado provocarían un render por cada comanda.
  const impresasRef = useRef<Set<string>>(new Set());
  const colaRef = useRef<ComandaOrder[]>([]);

  useEffect(() => {
    impresasRef.current = new Set(leerImpresas(businessId));
  }, [businessId]);

  const marcarImpresa = useCallback(
    (id: string) => {
      impresasRef.current.add(id);
      guardarImpresas(businessId, [...impresasRef.current]);
    },
    [businessId],
  );

  // Sale la comanda de los pedidos que el comercio todavía no aceptó, que es
  // el momento en que se arma. Imprimir en cada cambio de estado sacaría el
  // mismo ticket tres veces por pedido.
  const pendientes = orders.filter((o) => o.status === "pending_business");

  const alternar = useCallback(() => {
    const nuevo = !activo;
    escribirActivo(businessId, nuevo);
    // Al prender, los pedidos que ya estaban en pantalla quedan marcados como
    // impresos. Si no, activar el switch un mediodía con cuatro pedidos
    // abiertos escupe las cuatro comandas de golpe.
    if (nuevo) {
      for (const o of pendientes) impresasRef.current.add(o.id);
      guardarImpresas(businessId, [...impresasRef.current]);
    }
  }, [activo, businessId, pendientes]);

  // Encola lo que haya entrado desde el último render.
  useEffect(() => {
    if (!activo) return;
    const nuevos = pendientes.filter(
      (o) =>
        !impresasRef.current.has(o.id) &&
        !colaRef.current.some((c) => c.id === o.id),
    );
    if (nuevos.length > 0) colaRef.current = [...colaRef.current, ...nuevos];
  }, [activo, pendientes]);

  // Saca de a una: mientras haya un ticket en la impresora no se manda el
  // siguiente, porque window.print() sobre un diálogo abierto se pierde.
  useEffect(() => {
    if (!activo || imprimiendo) return;
    const siguiente = colaRef.current.shift();
    if (!siguiente) return;
    // Se marca ANTES de imprimir, no después: si algo falla en el medio,
    // perder una comanda es molesto pero recuperable con el botón de
    // reimprimir, mientras que reintentarla en cada render deja la impresora
    // escupiendo papel sola.
    marcarImpresa(siguiente.id);
    imprimir(siguiente);
  }, [activo, imprimiendo, imprimir, marcarImpresa, pendientes]);

  return (
    <>
      <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <p className="text-body-sm font-semibold mb-1 flex items-center gap-2">
          <Printer className="size-4" />
          Imprimir comandas
        </p>
        <p className="text-body-sm text-on-surface-variant mb-3">
          {activo
            ? "Cada pedido nuevo sale por la impresora de esta computadora, mientras esta pantalla esté abierta."
            : "Sacá la comanda por la impresora apenas entra un pedido, sin mirar la pantalla."}
        </p>
        <button
          type="button"
          onClick={alternar}
          className={
            activo
              ? "text-label-md font-semibold text-on-surface-variant"
              : "bg-primary text-on-primary font-semibold px-5 py-3 rounded-full text-body-sm inline-flex items-center gap-2"
          }
        >
          {activo ? "Desactivar" : "Activar en esta computadora"}
        </button>
        {activo && (
          <p className="text-label-md text-on-surface-variant mt-2">
            {/* La cola vive en esta pantalla: al irse a Menú o Ingresos el
                componente se desmonta y deja de mirar. Antes eso pasaba en
                silencio y el comercio creía que la impresora seguía sola. */}
            Si te vas a otra sección deja de imprimir hasta que volvés. Queda
            guardado solo en este dispositivo, y para que salga sin diálogo
            abrí Chrome con la opción <code>--kiosk-printing</code>.
          </p>
        )}
      </div>
      {portal}
    </>
  );
}
