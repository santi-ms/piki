"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Bike, Gift, Sparkles } from "@/components/icons";
import { cn, formatARS } from "@/lib/utils";

// Las promos del home en un solo carrusel deslizable, en vez de apiladas.
// Apiladas, dos promos activas empujaban el catálogo fuera de la pantalla —
// y el catálogo es lo que convierte: la promo trae, el comercio vende.
//
// El orden dentro del carrusel es fijo y va por urgencia: el envío gratis
// vence hoy, la ruleta está siempre. Lo que vence primero se ve primero.
//
// La ruleta antes ni aparecía en el home: vivía en su pestaña y nada más. Es
// la promo permanente de Oberá y el home no la mencionaba.

type Promo = {
  key: string;
  kicker: string;
  titulo: string;
  detalle: string;
  icono: React.ReactNode;
  href?: string;
};

const GAP_PX = 12; // gap-3 del scroller — para calcular el paso del snap.

export function PromoCarousel({
  freeDelivery,
  freeDeliveryMinSubtotal,
  cityName,
  showWelcomeCoupon,
  showRuleta,
}: {
  freeDelivery: boolean;
  freeDeliveryMinSubtotal: number | null;
  cityName: string | null;
  showWelcomeCoupon: boolean;
  showRuleta: boolean;
}) {
  const promos: Promo[] = [];
  if (freeDelivery) {
    promos.push({
      key: "envio-gratis",
      kicker: "Promo de hoy",
      titulo: "Envío gratis",
      detalle: `${
        freeDeliveryMinSubtotal
          ? `En pedidos desde ${formatARS(freeDeliveryMinSubtotal)}`
          : `En todos los comercios${cityName ? ` de ${cityName}` : ""}`
      } · hasta las 23:59`,
      icono: <Bike className="size-6" />,
    });
  }
  if (showRuleta) {
    promos.push({
      key: "ruleta",
      kicker: "Ruleta Piki",
      titulo: "Girá y ganá",
      detalle: "Los viernes girás por descuentos",
      icono: <Sparkles className="size-6" />,
      href: "/ruleta",
    });
  }
  if (showWelcomeCoupon) {
    promos.push({
      key: "cupon",
      kicker: "Cupón de bienvenida",
      titulo: "Tenés $2500 OFF",
      detalle: "En tu primer pedido · se aplica solo al pagar",
      icono: <Gift className="size-6" />,
    });
  }
  // Los puntos son la promo permanente desde que se apagó la ruleta. Va
  // última: lo que vence primero se ve primero, y esto no vence.
  promos.push({
    key: "puntos",
    kicker: "Puntos Piki",
    titulo: "Cada compra suma puntos",
    detalle: "Canjealos por premios de Piki y de los comercios",
    icono: <Sparkles className="size-6" />,
    href: "/puntos",
  });

  const scroller = useRef<HTMLDivElement>(null);
  const [activa, setActiva] = useState(0);

  if (promos.length === 0) return null;

  const paso = () => {
    const primera = scroller.current?.firstElementChild as HTMLElement | null;
    return primera ? primera.offsetWidth + GAP_PX : 0;
  };

  const onScroll = () => {
    const el = scroller.current;
    const p = paso();
    if (!el || !p) return;
    setActiva(Math.min(promos.length - 1, Math.round(el.scrollLeft / p)));
  };

  return (
    <div className="pt-4 mb-6 px-4 md:px-12">
      <div className="max-w-5xl mx-auto">
        {/* -mx / px: las tarjetas se cortan en el borde de la pantalla y no en
            el del contenedor, así la que asoma incompleta invita a deslizar. */}
        <div
          ref={scroller}
          onScroll={onScroll}
          className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-4 px-4 md:-mx-12 md:px-12 scroll-px-4 md:scroll-px-12"
        >
          {promos.map((p) => (
            <PromoCard
              key={p.key}
              promo={p}
              className={cn(
                "snap-start shrink-0",
                promos.length === 1 ? "basis-full" : "basis-[85%] sm:basis-[400px]",
              )}
            />
          ))}
        </div>

        {promos.length > 1 && (
          <div className="flex justify-center gap-1.5 mt-3">
            {promos.map((p, i) => (
              <button
                key={p.key}
                type="button"
                aria-label={`Ver promo: ${p.titulo}`}
                onClick={() =>
                  scroller.current?.scrollTo({ left: i * paso(), behavior: "smooth" })
                }
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  i === activa ? "w-5 bg-primary" : "w-1.5 bg-outline",
                )}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PromoCard({ promo, className }: { promo: Promo; className?: string }) {
  const contenido = (
    <div className="flex items-center gap-4 h-full">
      <div className="size-12 rounded-full bg-white/20 flex items-center justify-center shrink-0">
        {promo.icono}
      </div>
      <div className="min-w-0">
        <p className="text-label-md font-semibold uppercase tracking-wide">
          {promo.kicker}
        </p>
        <p className="text-headline-md font-black leading-tight">{promo.titulo}</p>
        <p className="text-body-sm mt-0.5">{promo.detalle}</p>
      </div>
      {promo.href && (
        <span className="ml-auto text-2xl shrink-0" aria-hidden>
          →
        </span>
      )}
    </div>
  );

  const estilo = cn(
    "piki-pressable block rounded-2xl p-5 text-on-primary shadow-floating overflow-hidden",
    className,
  );
  const fondo = { background: "linear-gradient(135deg, #C43E00 0%, #A83400 100%)" };

  return promo.href ? (
    <Link href={promo.href} className={estilo} style={fondo}>
      {contenido}
    </Link>
  ) : (
    <div className={estilo} style={fondo}>
      {contenido}
    </div>
  );
}
