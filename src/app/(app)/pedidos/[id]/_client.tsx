"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cancelOrderAction, rateOrderAction } from "../actions";
import { Loader2, Star, X } from "@/components/icons";

const CANCELABLE = new Set(["pending_payment", "pending_business"]);

export function OrderRealtimeWatcher({
  orderId,
  status,
}: {
  orderId: string;
  status: string;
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
        (payload) => {
          const next = (payload.new as { status?: string } | null)?.status;
          if (next && next !== status) router.refresh();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId, status, router]);
  return null;
}

export function CustomerCancel({
  orderId,
  status,
}: {
  orderId: string;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  if (!CANCELABLE.has(status)) return null;

  const cancel = () => {
    setError(null);
    startTransition(async () => {
      const r = await cancelOrderAction(orderId);
      if (r && "error" in r) {
        const msg = r.error ?? "Algo salió mal.";
        setError(msg);
        toast.error(msg);
        setConfirming(false);
      } else {
        toast.success("Pedido cancelado");
        router.refresh();
      }
    });
  };

  return (
    <section className="bg-surface-container-lowest rounded-2xl p-4 shadow-card mb-4">
      {confirming ? (
        <div className="space-y-2">
          <p className="text-body-sm text-on-surface">
            ¿Cancelar este pedido? Esta acción no se puede deshacer.
          </p>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setConfirming(false)}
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
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="text-body-sm text-error font-semibold flex items-center gap-2"
        >
          <X className="size-4" />
          Cancelar pedido
        </button>
      )}
      {error && (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mt-2">
          {error}
        </p>
      )}
    </section>
  );
}

export function RatingForm({
  orderId,
  hasRating,
  status,
}: {
  orderId: string;
  hasRating: boolean;
  status: string;
}) {
  const router = useRouter();
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (status !== "delivered") return null;
  if (hasRating) {
    return (
      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <p className="text-body-md font-semibold">¡Gracias por tu reseña!</p>
        <p className="text-body-sm text-on-surface-variant">
          Tu opinión ayuda a otros vecinos a elegir mejor.
        </p>
      </section>
    );
  }

  const submit = () => {
    if (stars === 0) {
      setError("Elegí entre 1 y 5 estrellas.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const r = await rateOrderAction(orderId, stars, comment || undefined);
      if (r && "error" in r) {
        const msg = r.error ?? "Algo salió mal.";
        setError(msg);
        toast.error(msg);
      } else {
        toast.success("¡Gracias por tu reseña!");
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
      <div className="flex gap-1 mb-3">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onMouseEnter={() => setHover(n)}
            onMouseLeave={() => setHover(0)}
            onClick={() => setStars(n)}
            aria-label={`${n} estrella${n > 1 ? "s" : ""}`}
            className="p-1"
          >
            <Star
              className={`size-7 ${
                (hover || stars) >= n
                  ? "fill-primary text-primary"
                  : "text-outline-variant"
              }`}
            />
          </button>
        ))}
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={2}
        placeholder="Contanos cómo estuvo (opcional)"
        className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md resize-none mb-3"
      />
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
