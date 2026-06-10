"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cancelOrderAction, rateOrderAction } from "../actions";
import {
  Bike,
  Clock,
  Loader2,
  MoreVertical,
  RotateCcw,
  Sparkles,
  Star,
  Store,
  X,
} from "@/components/icons";
import { useCart, type CartItem } from "@/lib/cart-store";

const CANCELABLE = new Set(["pending_payment", "pending_business"]);

export function OrderRealtimeWatcher({
  orderId,
}: {
  orderId: string;
  // kept for backwards-compat with callers; no longer used.
  status?: string;
}) {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`order:${orderId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${orderId}`,
        },
        // Refresh on any update — status change, rider assignment, prep
        // extension, etc. The server component re-fetches and re-renders.
        () => router.refresh(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId, router]);
  return null;
}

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

type EtaConfig = {
  icon: React.ReactNode;
  pulsing: boolean;
  accent: string;
};

const ETA_CONFIGS: Record<string, EtaConfig> = {
  pending_payment: {
    icon: <Clock className="size-5" />,
    pulsing: false,
    accent: "bg-surface-container-lowest",
  },
  pending_business: {
    icon: <Store className="size-5" />,
    pulsing: true,
    accent: "bg-primary-container/15",
  },
  preparing: {
    icon: <Clock className="size-5" />,
    pulsing: true,
    accent: "bg-primary-container/15",
  },
  ready_for_pickup: {
    icon: <Bike className="size-5" />,
    pulsing: true,
    accent: "bg-tertiary-container/20",
  },
  awaiting_rider: {
    icon: <Bike className="size-5" />,
    pulsing: true,
    accent: "bg-tertiary-container/20",
  },
  picked_up: {
    icon: <Bike className="size-5" />,
    pulsing: false,
    accent: "bg-primary-container/15",
  },
  in_transit: {
    icon: <Bike className="size-5" />,
    pulsing: false,
    accent: "bg-primary-container/15",
  },
};

const DEFAULT_ETA_CONFIG: EtaConfig = {
  icon: <Clock className="size-5" />,
  pulsing: false,
  accent: "bg-surface-container-lowest",
};

export function OrderEta({
  status,
  createdAt,
  acceptedAt,
  prepTimeMinutes,
  distanceKm,
  extraPrepMinutes,
}: {
  status: string;
  createdAt: string;
  acceptedAt: string | null;
  prepTimeMinutes: number | null;
  distanceKm: number | null;
  extraPrepMinutes: number;
}) {
  // Inicializa en 0 (matchea SSR), refresca al hidratar.
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const i = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(i);
  }, []);

  if (
    status === "delivered" ||
    status === "cancelled" ||
    status === "rejected_by_business"
  ) {
    return null;
  }

  const prep = (prepTimeMinutes ?? 25) + extraPrepMinutes;
  const distance = distanceKm ?? 2.5;
  const deliveryMins = (distance / 25) * 60;

  let title = "Tiempo estimado";
  let detail = "";

  if (status === "pending_payment") {
    title = "Esperando pago";
    detail = "Confirmá el pago para empezar la preparación.";
  } else if (status === "pending_business") {
    title = "Esperando confirmación";
    detail = "El comercio está revisando tu pedido.";
  } else if (status === "preparing") {
    const start = acceptedAt
      ? new Date(acceptedAt).getTime()
      : new Date(createdAt).getTime();
    const elapsed = (now - start) / 60000;
    const remaining = Math.max(1, prep + deliveryMins - elapsed);
    title = `Llega en aprox. ${formatMins(remaining)}`;
    detail = "El comercio está cocinando tu pedido.";
  } else if (status === "ready_for_pickup" || status === "awaiting_rider") {
    title = "Asignando tu rider…";
    detail = "Los pedidos en Oberá tienen rider en 2-5 minutos.";
  } else if (status === "picked_up" || status === "in_transit") {
    const remaining = Math.max(1, deliveryMins / 2);
    title = "El rider está en camino";
    detail = `Llega en ~${formatMins(remaining)}.`;
  }

  const cfg = ETA_CONFIGS[status] ?? DEFAULT_ETA_CONFIG;

  return (
    <div className="sticky top-2 z-10 mb-4">
      <section
        className={`${cfg.accent} border border-outline-variant/30 rounded-2xl p-4 shadow-card flex items-center gap-3`}
      >
        {/* Ícono con dot pulsante para estados activos */}
        <div className="relative shrink-0">
          <div className="size-10 rounded-full bg-surface-container-lowest/80 text-primary flex items-center justify-center">
            {cfg.icon}
          </div>
          {cfg.pulsing && (
            <span className="absolute -top-0.5 -right-0.5 flex size-3">
              <span className="animate-ping-slow absolute inline-flex size-full rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex size-3 rounded-full bg-primary" />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-body-md font-semibold leading-tight">{title}</p>
          {detail && (
            <p className="text-body-sm text-on-surface-variant leading-tight mt-0.5">
              {detail}
            </p>
          )}
        </div>
      </section>

      {extraPrepMinutes > 0 && status !== "delivered" ? (
        <div className="bg-tertiary-container/40 border border-tertiary/40 text-on-tertiary-container rounded-2xl p-3 mt-2 flex items-center gap-3">
          <Clock className="size-5 shrink-0" />
          <p className="text-body-sm leading-tight">
            Llega más tarde de lo previsto, en aprox{" "}
            <span className="font-bold">{extraPrepMinutes} min</span>{" "}
            adicionales.
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function RepeatOrderButton({
  business,
  items,
  variant = "primary",
  className = "",
}: {
  business: { id: string; slug: string; name: string };
  items: { product_id: string | null; product_name: string; unit_price: number; quantity: number; product_image_url: string | null }[];
  variant?: "primary" | "ghost";
  className?: string;
}) {
  const router = useRouter();
  const replaceWith = useCart((s) => s.replaceWith);

  const handle = () => {
    const cartItems: CartItem[] = items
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
      { id: business.id, name: business.name, slug: business.slug },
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
