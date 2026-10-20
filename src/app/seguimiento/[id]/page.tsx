import Link from "next/link";
import type { Metadata } from "next";
import { getPublicClient } from "@/lib/supabase/public";
import { orderCode } from "@/lib/order-code";
import { formatARS, formatDateTimeAR } from "@/lib/utils";
import { RefreshStatus } from "./refresh-status";

export const dynamic = "force-dynamic";

// Seguimiento de un pedido SIN sesión, con el token que viaja en el link.
//
// Existe para el invitado que pidió sin cuenta y se quedó sin cookie: borró los
// datos del navegador, entró de incógnito, o —el caso más probable— volvió de
// Mercado Pago en el navegador del sistema en vez de adentro de la app. El
// pedido está pago y sin esto no lo puede ver.
//
// Vive fuera del grupo (app) a propósito: esas pantallas asumen sesión y traen
// la barra de abajo con Perfil y Favoritos, que a alguien sin cuenta no le
// sirven de nada.
//
// Es de sólo lectura. Cancelar y chatear siguen necesitando sesión: si el link
// se comparte sin querer, no puede hacer nada más que mostrar lo que la persona
// ya sabe de su propio pedido.

export const metadata: Metadata = {
  title: "Seguí tu pedido · Piki",
  // Que no lo indexe nadie: la URL lleva el token adentro.
  robots: { index: false, follow: false },
};

type Seguimiento = {
  ok: boolean;
  order_number?: number;
  status?: string;
  payment_status?: string;
  total?: number | string;
  created_at?: string;
  delivered_at?: string | null;
  cancelled_at?: string | null;
  is_scheduled?: boolean;
  scheduled_for?: string | null;
  rejection_reason?: string | null;
  business_name?: string;
  items?: { nombre: string; cantidad: number }[];
};

const ESTADOS: Record<string, { label: string; detalle: string; cls: string }> = {
  pending_payment: {
    label: "Esperando el pago",
    detalle: "Apenas se acredite, el comercio recibe tu pedido.",
    cls: "bg-error-container text-on-error-container",
  },
  pending_business: {
    label: "Esperando confirmación",
    detalle: "El comercio lo está por aceptar.",
    cls: "bg-tertiary-container/40 text-on-tertiary-container",
  },
  preparing: {
    label: "Lo están preparando",
    detalle: "El comercio ya aceptó tu pedido.",
    cls: "bg-tertiary-container/40 text-on-tertiary-container",
  },
  ready_for_pickup: {
    label: "Listo para retirar",
    detalle: "Esperando que pase quien lo lleva.",
    cls: "bg-tertiary-container/40 text-on-tertiary-container",
  },
  awaiting_rider: {
    label: "Buscando quién lo lleve",
    detalle: "Ya está listo en el comercio.",
    cls: "bg-primary-container/30 text-on-primary-container",
  },
  picked_up: {
    label: "En camino",
    detalle: "Ya salió para tu dirección.",
    cls: "bg-primary-container/30 text-on-primary-container",
  },
  in_transit: {
    label: "En camino",
    detalle: "Ya salió para tu dirección.",
    cls: "bg-primary-container/30 text-on-primary-container",
  },
  delivered: {
    label: "Entregado",
    detalle: "¡Que lo disfrutes!",
    cls: "bg-success-container text-on-success-container",
  },
  cancelled: {
    label: "Cancelado",
    detalle: "Este pedido no se va a entregar.",
    cls: "bg-surface-container-high text-on-surface-variant",
  },
  rejected_by_business: {
    label: "Rechazado por el comercio",
    detalle: "No pudieron tomar el pedido.",
    cls: "bg-error-container text-on-error-container",
  },
};

export default async function SeguimientoPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string; pago?: string }>;
}) {
  const { id } = await props.params;
  const { t, pago } = await props.searchParams;

  const supabase = getPublicClient();
  const { data } = await supabase.rpc("seguir_pedido" as never, {
    p_order: id,
    p_token: t ?? null,
  } as never);
  const seg = (data ?? { ok: false }) as unknown as Seguimiento;

  if (!seg.ok) {
    return (
      <Marco>
        <h1 className="text-headline-lg font-black mb-2">
          No encontramos ese pedido
        </h1>
        <p className="text-body-md text-on-surface-variant mb-6">
          El link puede estar incompleto o cortado. Fijate de copiarlo entero, o
          escribinos y lo buscamos con vos.
        </p>
        <Link
          href="/inicio"
          className="inline-flex min-h-11 items-center rounded-full bg-primary px-6 font-bold text-on-primary"
        >
          Ir a Piki
        </Link>
      </Marco>
    );
  }

  const estado = ESTADOS[seg.status ?? ""] ?? {
    label: "En curso",
    detalle: "",
    cls: "bg-surface-container-high text-on-surface-variant",
  };
  const cerrado = seg.status === "delivered" || seg.status === "cancelled" ||
    seg.status === "rejected_by_business";

  return (
    <Marco>
      {/* Sólo cuando vuelve del pago, para que no quede pegado para siempre. */}
      {pago === "ok" && (
        <p className="mb-4 rounded-2xl bg-success-container px-4 py-3 text-body-sm font-semibold text-on-success-container">
          Listo, tu pago se está acreditando.
        </p>
      )}
      {pago === "error" && (
        <p className="mb-4 rounded-2xl bg-error-container px-4 py-3 text-body-sm font-semibold text-on-error-container">
          El pago no se pudo completar. Si te descontaron la plata, escribinos.
        </p>
      )}

      <p className="text-label-md font-semibold uppercase tracking-wide text-on-surface-variant">
        Pedido {orderCode(id)}
      </p>
      <h1 className="mb-1 text-headline-lg font-black">{seg.business_name}</h1>
      <p className="mb-5 text-body-sm text-on-surface-variant">
        {seg.created_at
          ? formatDateTimeAR(seg.created_at, {
              dateStyle: "short",
              timeStyle: "short",
            })
          : null}
      </p>

      <div className={`rounded-2xl px-5 py-4 mb-5 ${estado.cls}`}>
        <p className="text-headline-md font-bold">{estado.label}</p>
        {estado.detalle && (
          <p className="text-body-sm opacity-90">{estado.detalle}</p>
        )}
        {seg.rejection_reason && (
          <p className="mt-1 text-body-sm opacity-90">{seg.rejection_reason}</p>
        )}
      </div>
      <p className="text-body-sm text-on-surface-variant">
        Pago: {seg.payment_status === "paid" ? "acreditado" : seg.payment_status === "refunded" ? "reembolsado" : seg.payment_status === "failed" ? "no completado" : "pendiente de acreditación"}
      </p>
      <RefreshStatus updatedAt={new Date().toISOString()} closed={cerrado} />

      {seg.is_scheduled && seg.scheduled_for && !cerrado && (
        <p className="mb-5 text-body-sm text-on-surface-variant">
          Programado para el{" "}
          {formatDateTimeAR(seg.scheduled_for, {
            dateStyle: "short",
            timeStyle: "short",
          })}
          .
        </p>
      )}

      <div className="rounded-2xl bg-surface-container-lowest p-5 shadow-card">
        <h2 className="mb-3 text-headline-md font-semibold">Tu pedido</h2>
        <ul className="space-y-2">
          {(seg.items ?? []).map((i, n) => (
            <li key={n} className="flex gap-3 text-body-md">
              <span className="font-bold text-primary tabular-nums">
                {i.cantidad}×
              </span>
              <span className="min-w-0 flex-1">{i.nombre}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-baseline justify-between border-t border-outline-variant/40 pt-3">
          <span className="text-body-md font-semibold">Total</span>
          <span className="text-headline-md font-black text-primary">
            {formatARS(Number(seg.total ?? 0))}
          </span>
        </div>
      </div>

      {!cerrado && (
        <p className="mt-5 text-body-sm text-on-surface-variant">
          Guardá este link: es la forma de volver a ver tu pedido desde este
          teléfono o cualquier otro.
        </p>
      )}
    </Marco>
  );
}

function Marco({ children }: { children: React.ReactNode }) {
  return (
    // pt-safe-8 y no py-8: esta pantalla no está dentro de (app), así que no
    // hereda ninguna barra que le devuelva el espacio de la isla. Con py-8
    // pelado el "Piki" de arriba quedaba a 32px del borde — abajo de la isla
    // del iPhone, que se come ~59. Y es la pantalla a la que cae el cliente
    // volviendo de pagar.
    <div className="min-h-dvh bg-background px-4 pb-8 pt-safe-8">
      <div className="mx-auto max-w-lg">
        <Link
          href="/inicio"
          className="mb-6 block text-headline-md font-black text-primary"
        >
          Piki
        </Link>
        {children}
        <Link href="/contacto" className="mt-6 inline-flex min-h-11 items-center text-body-md font-semibold text-primary">
          Necesito ayuda con mi pedido
        </Link>
      </div>
    </div>
  );
}
