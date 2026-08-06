"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { girarRuleta, type EstadoRuleta, type Premio } from "@/lib/ruleta-actions";
import { Loader2, Gift, Store } from "@/components/icons";
import { formatARS } from "@/lib/utils";

const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

// Cuántos días faltan para el viernes (ISO 5) desde el día de hoy.
function faltanParaElViernes(dia: number) {
  return (5 - dia + 7) % 7;
}

export function RuletaClient({ estado }: { estado: EstadoRuleta }) {
  const viernes = estado.viernes;
  const creditos = estado.creditos;
  const hoyEsViernes = estado.dia === 5;

  return (
    <div className="space-y-6">
      <Tarjeta
        titulo="Ruleta de los viernes"
        bajada={
          hoyEsViernes
            ? "Un giro por semana. El premio vale hasta las 23:59 de hoy."
            : "Abre los viernes. Un giro por persona por semana."
        }
        premios={viernes?.premios ?? []}
        habilitada={Boolean(viernes?.disponible)}
        kind="viernes"
        motivoBloqueo={
          viernes?.ya_giro_esta_semana
            ? "Ya giraste esta semana. Volvé el viernes que viene."
            : !hoyEsViernes
              ? `Hoy es ${DIAS[(estado.dia ?? 1) - 1]}. La ruleta abre el viernes.`
              : null
        }
        // Cuando no se puede girar el botón no se apaga: cambia por uno que
        // lleve a pedir. Un botón gris es un callejón sin salida, y esta
        // pestaña está fija en la barra de abajo los siete días de la semana.
        ctaAlternativo={
          viernes?.ya_giro_esta_semana
            ? "Ver comercios"
            : !hoyEsViernes
              ? `Faltan ${faltanParaElViernes(estado.dia ?? 1)} ${faltanParaElViernes(estado.dia ?? 1) === 1 ? "día" : "días"} · Ver comercios`
              : null
        }
      />

      <Tarjeta
        titulo="Ruleta de créditos"
        bajada={
          (creditos?.vouchers ?? 0) > 0
            ? `Tenés ${creditos!.vouchers} ${creditos!.vouchers === 1 ? "giro" : "giros"} para usar.`
            : "Cada pedido que hagas un domingo te da un giro. Los créditos duran 15 días."
        }
        premios={creditos?.premios ?? []}
        habilitada={(creditos?.vouchers ?? 0) > 0}
        kind="creditos"
        motivoBloqueo={
          (creditos?.vouchers ?? 0) === 0
            ? "Hacé un pedido un domingo y ganás un giro."
            : null
        }
        ctaAlternativo={(creditos?.vouchers ?? 0) === 0 ? "Ver comercios" : null}
      />
    </div>
  );
}

function Tarjeta({
  titulo,
  bajada,
  premios,
  habilitada,
  kind,
  motivoBloqueo,
  ctaAlternativo,
}: {
  titulo: string;
  bajada: string;
  premios: Premio[];
  habilitada: boolean;
  kind: "viernes" | "creditos";
  motivoBloqueo: string | null;
  ctaAlternativo: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [giro, setGiro] = useState(0); // grados acumulados
  const [ganado, setGanado] = useState<{ label: string; codigo: string; minimo: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [girando, setGirando] = useState(false);

  const girar = () => {
    setError(null);
    setGanado(null);
    start(async () => {
      const r = await girarRuleta(kind);
      if ("error" in r) {
        setError(r.error);
        return;
      }
      // La rueda frena con el premio arriba. Se suman 5 vueltas enteras para
      // que se vea como un giro y no como un salto al resultado.
      const seg = 360 / premios.length;
      const destino = 360 * 5 - (r.indice * seg + seg / 2);
      setGirando(true);
      setGiro((g) => g + destino);
      // El premio se revela cuando termina la animación, no antes: si se
      // muestra primero, la rueda queda de adorno y pierde toda la gracia.
      setTimeout(() => {
        setGanado({ label: r.label, codigo: r.codigo, minimo: r.minimo });
        setGirando(false);
        router.refresh();
      }, 4200);
    });
  };

  return (
    <section className="bg-surface-container-lowest rounded-3xl border border-outline-variant/40 p-6">
      <h2 className="text-title-lg font-black text-on-surface">{titulo}</h2>
      <p className="text-body-sm text-on-surface-variant mt-0.5 mb-5">{bajada}</p>

      <div className="flex flex-col items-center">
        <Rueda premios={premios} giro={giro} />

        {ganado ? (
          <div className="mt-6 w-full text-center animate-fade-up">
            <p className="text-label-md text-on-surface-variant uppercase tracking-wide">
              Ganaste
            </p>
            <p className="text-headline-md font-black text-primary mt-1">{ganado.label}</p>
            {ganado.minimo && (
              <p className="text-body-sm text-on-surface-variant mt-1">
                En pedidos desde {formatARS(Number(ganado.minimo))}
              </p>
            )}
            <div className="mt-4 bg-surface-container rounded-xl px-4 py-3">
              <p className="text-label-md text-on-surface-variant">Tu código</p>
              <p className="text-title-md font-black text-on-surface tracking-wider">
                {ganado.codigo}
              </p>
            </div>
            <p className="text-body-sm text-on-surface-variant mt-3">
              Ya está guardado. Aplicalo en el carrito antes de pagar.
            </p>
          </div>
        ) : (
          <>
            {habilitada ? (
              <button
                type="button"
                onClick={girar}
                disabled={pending || girando}
                className="mt-6 w-full bg-primary text-on-primary font-bold py-4 rounded-full text-body-lg flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {(pending || girando) && <Loader2 className="size-5 animate-spin" />}
                {girando ? "Girando…" : <><Gift className="size-5" /> Girar</>}
              </button>
            ) : (
              <Link
                href="/inicio"
                className="mt-6 w-full bg-surface-container text-on-surface font-bold py-4 rounded-full text-body-md flex items-center justify-center gap-2"
              >
                <Store className="size-5" />
                {ctaAlternativo ?? "Ver comercios"}
              </Link>
            )}

            {!habilitada && motivoBloqueo && (
              <p className="text-body-sm text-on-surface-variant text-center mt-3">
                {motivoBloqueo}
              </p>
            )}
          </>
        )}

        {error && (
          <p className="text-body-sm text-error bg-error-container/25 rounded-xl px-3 py-2 mt-3 w-full text-center">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}

// Rueda en SVG. Cada premio es un sector; el puntero está fijo arriba.
function Rueda({ premios, giro }: { premios: Premio[]; giro: number }) {
  if (premios.length === 0) return null;
  const seg = 360 / premios.length;
  const R = 100;

  return (
    <div className="relative w-[260px] h-[260px]">
      {/* Puntero */}
      <div className="absolute left-1/2 -translate-x-1/2 -top-1 z-10">
        <div className="w-0 h-0 border-x-[10px] border-x-transparent border-t-[18px] border-t-primary drop-shadow" />
      </div>

      <svg
        viewBox="-110 -110 220 220"
        className="w-full h-full drop-shadow-lg"
        style={{
          transform: `rotate(${giro}deg)`,
          // Curva lenta al final: es lo que hace que se sienta un sorteo y no
          // una animación que termina de golpe.
          transition: "transform 4s cubic-bezier(0.17, 0.67, 0.16, 1)",
        }}
      >
        {premios.map((p, i) => {
          const desde = i * seg - 90 - seg / 2;
          const hasta = desde + seg;
          const rad = (d: number) => (d * Math.PI) / 180;
          const x1 = R * Math.cos(rad(desde));
          const y1 = R * Math.sin(rad(desde));
          const x2 = R * Math.cos(rad(hasta));
          const y2 = R * Math.sin(rad(hasta));
          const largo = seg > 180 ? 1 : 0;
          const medio = rad(desde + seg / 2);
          // Texto a media distancia del centro, girado para seguir el sector.
          const tx = R * 0.62 * Math.cos(medio);
          const ty = R * 0.62 * Math.sin(medio);

          return (
            <g key={p.label}>
              <path
                d={`M 0 0 L ${x1} ${y1} A ${R} ${R} 0 ${largo} 1 ${x2} ${y2} Z`}
                fill={i % 2 === 0 ? "#C43E00" : "#E8590C"}
                stroke="#fff"
                strokeWidth="1.5"
              />
              <text
                x={tx}
                y={ty}
                fill="#fff"
                fontSize="9"
                fontWeight="700"
                textAnchor="middle"
                dominantBaseline="middle"
                transform={`rotate(${desde + seg / 2 + 90} ${tx} ${ty})`}
              >
                {p.label.replace(" de descuento", "").replace(" de crédito", "")}
              </text>
            </g>
          );
        })}
        <circle r="16" fill="#fff" stroke="#C43E00" strokeWidth="3" />
      </svg>
    </div>
  );
}
