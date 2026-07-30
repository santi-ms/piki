"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cancelOrderAction, rateOrderAction } from "../actions";
import {
  Clock,
  Loader2,
  MoreVertical,
  RotateCcw,
  Sparkles,
  Star,
  X,
} from "@/components/icons";
import { useCart, type CartLineInput } from "@/lib/cart-store";

const CANCELABLE = new Set(["pending_payment", "pending_business"]);

export function CustomerCancelMenu({
  orderId,
  status,
}: {
  orderId: string;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  if (!CANCELABLE.has(status)) return null;

  const cancel = () => {
    startTransition(async () => {
      const r = await cancelOrderAction(orderId);
      if (r && "error" in r) {
        const msg = r.error ?? "Algo salió mal.";
        toast.error(msg);
        setConfirming(false);
        setOpen(false);
      } else {
        toast.success("Pedido cancelado");
        setConfirming(false);
        setOpen(false);
        router.refresh();
      }
    });
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Más opciones"
        className="size-10 rounded-full bg-surface-container-low flex items-center justify-center hover:bg-surface-container"
      >
        <MoreVertical className="size-5" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-30 min-w-[200px] bg-surface-container-lowest rounded-2xl shadow-card border border-outline-variant/40 py-1">
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="w-full text-left px-4 py-2.5 text-body-sm font-semibold text-error hover:bg-error-container/30 flex items-center gap-2"
          >
            <X className="size-4" />
            Cancelar pedido
          </button>
        </div>
      )}
      {confirming && (
        <div className="fixed inset-0 z-40 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl shadow-card max-w-sm w-full p-5">
            <p className="text-body-md font-semibold mb-1">
              ¿Cancelar este pedido?
            </p>
            <p className="text-body-sm text-on-surface-variant mb-4">
              Esta acción no se puede deshacer.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={pending}
                className="px-4 py-2 rounded-full text-body-sm font-semibold text-on-surface-variant bg-surface-container"
              >
                No
              </button>
              <button
                type="button"
                onClick={cancel}
                disabled={pending}
                className="bg-error text-on-error px-4 py-2 rounded-full text-body-sm font-semibold flex items-center gap-2 disabled:opacity-60"
              >
                {pending && <Loader2 className="size-4 animate-spin" />}
                Sí, cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function NewOrderBanner({
  show,
  orderId,
  total,
}: {
  show: boolean;
  orderId?: string;
  total?: number;
}) {
  const [visible, setVisible] = useState(show);

  // Disparamos Purchase a Meta Pixel cuando se ve este banner — es el
  // indicador de "pedido recién creado". sessionStorage evita duplicar
  // si el cliente refresca con ?nuevo=1 en la URL.
  useEffect(() => {
    if (!show || !orderId) return;
    const key = `piki-purchase-tracked:${orderId}`;
    if (typeof window !== "undefined" && !sessionStorage.getItem(key)) {
      // Import dinámico para no bundlear meta-pixel acá si no se usa.
      import("@/components/meta-pixel").then((m) => {
        m.trackPixelEvent("Purchase", {
          value: total ?? 0,
          currency: "ARS",
          content_ids: [orderId],
          content_type: "order",
        });
        sessionStorage.setItem(key, "1");
      });
    }
  }, [show, orderId, total]);

  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setVisible(false), 8000);
    return () => clearTimeout(t);
  }, [show]);
  if (!visible) return null;
  return (
    <div className="bg-primary-container/20 border border-primary/30 text-on-surface rounded-2xl p-4 mb-4 transition-opacity">
      <p className="text-body-md font-semibold text-primary">
        ¡Tu pedido fue enviado!
      </p>
      <p className="text-body-sm">
        El comercio recibió la notificación y va a confirmarlo en unos minutos.
      </p>
    </div>
  );
}

// Banner que se muestra cuando el cliente vuelve desde MercadoPago.
// MP redirige a ?pago=ok (auto, si auto_return=approved), ?pago=error o
// ?pago=pendiente. El status de la orden puede seguir en pending_payment
// mientras el webhook no llegó, así que este banner evita confusión.
export function MpPaymentBanner({ pago }: { pago?: string }) {
  const [visible, setVisible] = useState(Boolean(pago));
  const { clear } = useCart();

  // El carrito no se limpia antes del redirect a MP (para que el usuario
  // pueda reintentar si el pago falla). Lo limpiamos recién acá, cuando
  // MP confirma el pago exitoso con ?pago=ok.
  useEffect(() => {
    if (pago === "ok") clear();
  }, [pago, clear]);

  useEffect(() => {
    if (pago !== "ok") return;
    const t = setTimeout(() => setVisible(false), 10000);
    return () => clearTimeout(t);
  }, [pago]);

  if (!pago || !visible) return null;

  if (pago === "ok") {
    return (
      <div className="bg-primary-container/20 border border-primary/30 rounded-2xl p-4 mb-4">
        <p className="text-body-md font-semibold text-primary">
          ¡Pago recibido!
        </p>
        <p className="text-body-sm text-on-surface-variant mt-0.5">
          Estamos confirmando tu pago con Mercado Pago. El comercio lo va a
          recibir en unos instantes.
        </p>
      </div>
    );
  }

  if (pago === "pendiente") {
    return (
      <div className="bg-tertiary-container/20 border border-tertiary/30 rounded-2xl p-4 mb-4">
        <p className="text-body-md font-semibold text-on-surface">
          Pago en proceso
        </p>
        <p className="text-body-sm text-on-surface-variant mt-0.5">
          Mercado Pago está procesando tu pago. Te notificamos cuando se
          confirme.
        </p>
      </div>
    );
  }

  if (pago === "error") {
    return (
      <div className="bg-error-container/20 border border-error/30 rounded-2xl p-4 mb-4">
        <p className="text-body-md font-semibold text-error">
          El pago no se completó
        </p>
        <p className="text-body-sm text-on-surface-variant mt-0.5">
          Hubo un problema con Mercado Pago. Podés intentarlo de nuevo desde el
          carrito.
        </p>
      </div>
    );
  }

  return null;
}

function formatMins(mins: number): string {
  const n = Math.max(1, Math.round(mins));
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  const m = n % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

const STAGES = ["Preparando", "En camino", "Entregado"] as const;

function stageIndex(status: string): number {
  if (status === "delivered") return 2;
  if (status === "picked_up" || status === "in_transit") return 1;
  return 0;
}

// Hero de seguimiento: titular cálido y personalizado + ETA grande + barra
// de progreso de 3 etapas. Reemplaza al viejo OrderEta y a la tarjeta de
// estado: concentra el momento emocional del tracking en un solo bloque.
// Un pedido que se pasó del tiempo estimado no puede seguir mostrando un
// número: hay que decir que se pasó. Antes de este umbral decimos "está por
// llegar"; después, que se está demorando.
const DEMORA_MIN = 10;

// Traduce "minutos que faltan" en un texto que no miente.
//
// Antes cada rama hacía Math.max(1, ...), o sea que un pedido atrasado mostraba
// "Llega en aprox. 1 min" indefinidamente — el número más frustrante posible,
// porque no se mueve nunca y el cliente lo mira cada dos minutos.
function etaLine(
  remaining: number,
  aTiempo: (mins: number) => string,
  inminente: string,
): string {
  if (remaining > 1) return aTiempo(remaining);
  if (remaining > -DEMORA_MIN) return inminente;
  return "Se está demorando más de lo previsto";
}

export function TrackingHero({
  status,
  createdAt,
  acceptedAt,
  pickedUpAt,
  prepTimeMinutes,
  distanceKm,
  extraPrepMinutes,
  riderName,
  businessName,
  externalDelivery = false,
  showProgress = true,
}: {
  status: string;
  createdAt: string;
  acceptedAt: string | null;
  // Desde cuándo el pedido está en la calle. Sin esto el ETA de "en camino" no
  // puede descontar el tiempo transcurrido y queda congelado.
  pickedUpAt: string | null;
  prepTimeMinutes: number | null;
  distanceKm: number | null;
  extraPrepMinutes: number;
  riderName: string | null;
  businessName: string | null;
  // El comercio lo entrega con su propio repartidor: no hay rider de Piki que
  // buscar, así que los titulares no pueden hablar de "buscar un rider".
  externalDelivery?: boolean;
  // El mapa de recorrido trae su propia lista de etapas, más detallada. Ahí
  // apagamos esta barra para no mostrar dos veces el mismo progreso.
  showProgress?: boolean;
}) {
  // Inicializa en 0 (matchea SSR), refresca al hidratar.
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const i = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(i);
  }, []);

  if (status === "cancelled" || status === "rejected_by_business") return null;

  const firstName = riderName?.trim().split(" ")[0] || null;
  const prep = (prepTimeMinutes ?? 25) + extraPrepMinutes;
  const distance = distanceKm ?? 2.5;
  const deliveryMins = (distance / 25) * 60;

  let headline = "Seguimiento del pedido";
  let eta: string | null = null;
  let sub: string | null = null;

  if (status === "pending_payment") {
    headline = "Confirmá tu pago";
    sub = "Apenas se acredite, el comercio empieza a preparar.";
  } else if (status === "pending_business") {
    headline = businessName
      ? `Esperando que ${businessName} confirme`
      : "Esperando confirmación";
    sub = "Te avisamos apenas acepten el pedido.";
  } else if (status === "preparing") {
    headline = businessName
      ? `${businessName} está preparando lo tuyo`
      : "Preparando tu pedido";
    // Un rider puede tomar el pedido mientras todavía se está preparando
    // (flujo paralelo) — rider_claim_order no cambia el status, así que hay
    // que chequear riderName acá para no decir "buscando" cuando ya hay uno.
    sub = firstName ? `${firstName} ya está yendo a buscarlo.` : null;
    if (now) {
      const start = acceptedAt
        ? new Date(acceptedAt).getTime()
        : new Date(createdAt).getTime();
      const elapsed = (now - start) / 60000;
      eta = etaLine(
        prep + deliveryMins - elapsed,
        (m) => `Llega en aprox. ${formatMins(m)}`,
        "Está por salir del comercio",
      );
    }
  } else if (status === "ready_for_pickup" || status === "awaiting_rider") {
    // Mismo motivo: "awaiting_rider" no significa "sin rider todavía" una
    // vez que rider_claim_order corrió — significa "esperando que lo retire".
    if (externalDelivery) {
      headline = "Tu pedido está listo";
      sub = businessName
        ? `${businessName} lo entrega con su propio repartidor.`
        : "El comercio lo entrega con su propio repartidor.";
    } else if (firstName) {
      headline = `${firstName} está yendo a buscar tu pedido`;
      sub = "Ya te avisamos apenas lo retire del comercio.";
    } else {
      headline = "Buscando un rider para vos";
      sub = "Normalmente conseguimos rider en 2 a 5 minutos.";
    }
  } else if (status === "picked_up" || status === "in_transit") {
    if (status === "picked_up") {
      headline = firstName
        ? `${firstName} ya tiene tu pedido`
        : "Tu pedido fue retirado";
    } else {
      headline = firstName
        ? `${firstName} va camino a tu casa`
        : externalDelivery
          ? "El repartidor va camino a tu casa"
          : "Tu pedido va en camino";
    }
    if (now) {
      // La mitad del tiempo de viaje es la estimación de siempre; lo que
      // faltaba era descontarle lo que ya pasó desde que salió del comercio.
      // Sin pickedUpAt (no debería pasar en estos estados) no descontamos
      // nada, que es exactamente el comportamiento anterior.
      const viaje = deliveryMins / 2;
      const enLaCalle = pickedUpAt
        ? (now - new Date(pickedUpAt).getTime()) / 60000
        : 0;
      const faltan = viaje - enLaCalle;
      eta = etaLine(faltan, (m) => `Llega en ~${formatMins(m)}`, "Está por llegar");
      if (faltan <= -DEMORA_MIN) {
        sub = "Si no llega en los próximos minutos, escribinos por soporte.";
      }
    }
  } else if (status === "delivered") {
    headline = "¡Pedido entregado!";
    sub = "Esperamos que lo hayas disfrutado.";
  }

  const idx = stageIndex(status);
  const fillPct = idx === 0 ? 34 : idx === 1 ? 72 : 100;

  return (
    <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4 animate-slide-up" style={{ animationDelay: "60ms" }}>
      <h1 className="text-headline-lg font-bold leading-tight text-balance">
        {headline}
      </h1>
      {eta ? (
        <p className="text-headline-md font-bold text-primary mt-1">{eta}</p>
      ) : null}
      {sub ? (
        <p className="text-body-md text-on-surface-variant mt-1">{sub}</p>
      ) : null}

      {/* Barra de progreso de 3 etapas */}
      {showProgress ? (
        <div className="mt-5">
          <div
            className="h-2 rounded-full bg-surface-container-high overflow-hidden"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={fillPct}
            aria-label={`Estado: ${STAGES[idx]}`}
          >
            <div
              className={`h-full rounded-full bg-primary transition-[width] duration-700 ease-out ${
                status === "delivered" ? "" : "animate-progress-pulse"
              }`}
              style={{ width: `${fillPct}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-xs">
            {STAGES.map((label, i) => (
              <span
                key={label}
                className={
                  i === idx
                    ? "font-bold text-primary"
                    : i < idx
                      ? "text-on-surface font-medium"
                      : "text-on-surface-variant"
                }
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {extraPrepMinutes > 0 && status !== "delivered" ? (
        <div className="mt-4 bg-tertiary-container/40 border border-tertiary/40 text-on-tertiary-container rounded-xl p-3 flex items-center gap-3">
          <Clock className="size-5 shrink-0" />
          <p className="text-body-sm leading-tight">
            Llega más tarde de lo previsto, en aprox{" "}
            <span className="font-bold">{extraPrepMinutes} min</span>{" "}
            adicionales.
          </p>
        </div>
      ) : null}
    </section>
  );
}

export function RepeatOrderButton({
  business,
  items,
  variant = "primary",
  className = "",
}: {
  business: { id: string; slug: string; name: string; min_order_amount?: number | string | null };
  items: { product_id: string | null; product_name: string; unit_price: number; quantity: number; product_image_url: string | null }[];
  variant?: "primary" | "ghost";
  className?: string;
}) {
  const router = useRouter();
  const replaceWith = useCart((s) => s.replaceWith);

  const handle = () => {
    const cartItems: (CartLineInput & { quantity: number })[] = items
      .filter((it) => it.product_id)
      .map((it) => ({
        productId: it.product_id as string,
        name: it.product_name,
        price: Number(it.unit_price),
        quantity: it.quantity,
        imageUrl: it.product_image_url,
      }));
    if (cartItems.length === 0) {
      toast.error("No pudimos repetir este pedido.");
      return;
    }
    replaceWith(
      {
        id: business.id,
        name: business.name,
        slug: business.slug,
        minOrderAmount:
          business.min_order_amount != null
            ? Number(business.min_order_amount)
            : null,
      },
      cartItems,
    );
    toast.success("Productos cargados en tu carrito");
    router.push(`/comercio/${business.slug}`);
  };

  const base =
    variant === "primary"
      ? "bg-primary text-on-primary"
      : "bg-surface-container text-on-surface";

  return (
    <button
      type="button"
      onClick={handle}
      className={`${base} px-4 py-2 rounded-full text-body-sm font-semibold flex items-center gap-2 ${className}`}
    >
      <RotateCcw className="size-4" />
      Repetir pedido
    </button>
  );
}

function StarRow({
  value,
  onChange,
  ariaPrefix,
}: {
  value: number;
  onChange: (n: number) => void;
  ariaPrefix: string;
}) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex gap-1 mb-3">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onMouseEnter={() => setHover(n)}
          onMouseLeave={() => setHover(0)}
          onClick={() => onChange(n)}
          aria-label={`${ariaPrefix} ${n} estrella${n > 1 ? "s" : ""}`}
          className="p-1"
        >
          <Star
            className={`size-7 ${
              (hover || value) >= n
                ? "fill-primary text-primary"
                : "text-outline-variant"
            }`}
          />
        </button>
      ))}
    </div>
  );
}

export function RatingCta({
  status,
  hasRating,
  onStart,
}: {
  status: string;
  hasRating: boolean;
  onStart: () => void;
}) {
  if (status !== "delivered" || hasRating) return null;
  return (
    <button
      type="button"
      onClick={onStart}
      className="w-full text-left bg-tertiary-container/30 border border-tertiary/40 rounded-2xl p-4 mb-4 flex items-center gap-3 hover:bg-tertiary-container/40 transition-colors"
    >
      <div className="size-12 rounded-full bg-tertiary/20 text-tertiary flex items-center justify-center shrink-0">
        <Sparkles className="size-6" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-body-md font-bold text-on-surface">
          Calificá tu pedido
        </p>
        <p className="text-body-sm text-on-surface-variant">
          Tu reseña ayuda a otros vecinos a elegir mejor.
        </p>
      </div>
      <Star className="size-5 text-tertiary shrink-0" />
    </button>
  );
}

export function RatingForm({
  orderId,
  hasRating,
  status,
  hasRider,
  open: openProp,
  onOpenChange,
}: {
  orderId: string;
  hasRating: boolean;
  status: string;
  hasRider: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const router = useRouter();
  const [businessStars, setBusinessStars] = useState(0);
  const [businessComment, setBusinessComment] = useState("");
  const [riderStars, setRiderStars] = useState(0);
  const [riderComment, setRiderComment] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (status !== "delivered") return null;
  if (hasRating) {
    return (
      <section className="bg-surface-container-lowest rounded-2xl p-4 shadow-card mb-4">
        <p className="text-body-sm text-on-surface-variant">
          ¡Gracias por tu reseña! Tu opinión ayuda a otros vecinos.
        </p>
      </section>
    );
  }
  if (openProp === false) return null;

  const submit = () => {
    if (businessStars === 0) {
      setError("Elegí entre 1 y 5 estrellas para el comercio.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const r = await rateOrderAction(
        orderId,
        businessStars,
        businessComment || undefined,
        hasRider && riderStars > 0 ? riderStars : undefined,
        hasRider && riderStars > 0 ? riderComment || undefined : undefined,
      );
      if (r && "error" in r) {
        const msg = r.error ?? "Algo salió mal.";
        setError(msg);
        toast.error(msg);
      } else {
        toast.success("¡Gracias por tu reseña!");
        onOpenChange?.(false);
        router.refresh();
      }
    });
  };

  return (
    <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
      <h2 className="text-headline-md font-semibold mb-1">¿Cómo te fue?</h2>
      <p className="text-body-sm text-on-surface-variant mb-3">
        Calificá al comercio para ayudar a otros vecinos.
      </p>
      <StarRow
        value={businessStars}
        onChange={setBusinessStars}
        ariaPrefix="Comercio"
      />
      <textarea
        value={businessComment}
        onChange={(e) => setBusinessComment(e.target.value)}
        rows={2}
        placeholder="Contanos cómo estuvo (opcional)"
        className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md resize-none mb-3"
      />

      {hasRider && (
        <>
          <div className="border-t border-outline-variant/60 my-4" />
          <p className="text-body-md font-semibold mb-1">
            ¿Cómo te trató el rider?
          </p>
          <p className="text-body-sm text-on-surface-variant mb-3">
            Es opcional, pero ayuda mucho al equipo de riders.
          </p>
          <StarRow
            value={riderStars}
            onChange={setRiderStars}
            ariaPrefix="Rider"
          />
          <textarea
            value={riderComment}
            onChange={(e) => setRiderComment(e.target.value)}
            rows={2}
            placeholder="Contanos cómo fue la entrega (opcional)"
            className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md resize-none mb-3"
          />
        </>
      )}

      {error && (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mb-3">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={submit}
        className="bg-primary text-on-primary font-bold px-5 py-2.5 rounded-full text-body-sm flex items-center gap-2 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        Enviar reseña
      </button>
    </section>
  );
}

export function RatingSection({
  orderId,
  hasRating,
  status,
  hasRider,
}: {
  orderId: string;
  hasRating: boolean;
  status: string;
  hasRider: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (status !== "delivered") return null;
  if (hasRating) {
    return (
      <p className="text-label-md text-on-surface-variant text-center my-3">
        ¡Gracias por tu reseña!
      </p>
    );
  }
  if (!open) {
    return (
      <RatingCta status={status} hasRating={hasRating} onStart={() => setOpen(true)} />
    );
  }
  return (
    <RatingForm
      orderId={orderId}
      hasRating={hasRating}
      status={status}
      hasRider={hasRider}
      open={open}
      onOpenChange={setOpen}
    />
  );
}
