import Link from "next/link";
import { Gift, Sparkles, ChevronDown } from "@/components/icons";
import { EmptyState } from "@/components/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/supabase/auth";
import {
  getMiSaldo,
  getCatalogo,
  getMisMovimientos,
  proximoPremio,
} from "@/lib/puntos";
import { getActiveCitySlug } from "@/lib/city";
import { getCities } from "@/lib/queries";
import { Catalogo } from "./catalogo";

export const metadata = { title: "Mis puntos · Piki" };

const COMO_SE_GANAN = "Cada $100 de tu pedido te da 1 punto.";

function fecha(iso: string) {
  return new Date(iso).toLocaleDateString("es-AR", {
    day: "numeric",
    month: "short",
  });
}

export default async function PuntosPage() {
  const [user, citySlug, cities] = await Promise.all([getCurrentUser(), getActiveCitySlug(), getCities()]);
  const conRuleta = Boolean(cities.find((city) => city.slug === citySlug)?.wheel_enabled);
  const haySesion = Boolean(user);

  const [saldo, catalogo, movimientos] = await Promise.all([
    haySesion ? getMiSaldo() : Promise.resolve(0),
    getCatalogo(),
    haySesion ? getMisMovimientos() : Promise.resolve([]),
  ]);

  const proximo = proximoPremio(saldo, catalogo);
  // Cuánto le falta para lo próximo, en porcentaje. Sin premios cargados no
  // hay meta, y una barra sin meta es una barra que miente.
  const avance = proximo
    ? Math.min(100, Math.round((saldo / proximo.puntos) * 100))
    : null;

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5 pb-10">
      <h1 className="text-headline-lg font-black text-on-surface">
        Beneficios
      </h1>
      <p className="text-body-sm text-on-surface-variant mt-0.5">
        {COMO_SE_GANAN} Se acreditan cuando te llega el pedido.
      </p>

      {conRuleta && <Link href="/ruleta" className="mt-4 min-h-11 flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
        <Gift className="size-6 text-primary" />
        <span><span className="block font-semibold text-body-md">Ruleta Piki</span><span className="text-body-sm text-on-surface-variant">Consultá tus giros y premios disponibles</span></span>
      </Link>}
      <h2 className="text-headline-md font-bold mt-6">Mis puntos</h2>
      {/* ── Saldo ──
          El número solo no dice nada: 552 puntos es mucho o poco según para
          qué alcanza. Por eso el saldo va pegado a lo que falta para el
          próximo premio, que es la única lectura que sirve para decidir. */}
      <div className="mt-5 bg-surface-container-lowest rounded-2xl shadow-card p-5">
        {haySesion ? (
          <>
            <p className="text-on-surface">
              <span className="text-headline-lg font-black tabular-nums text-primary">
                {saldo}
              </span>{" "}
              <span className="text-body-md font-semibold">
                {saldo === 1 ? "punto" : "puntos"}
              </span>
            </p>

            {proximo ? (
              <div className="mt-3">
                <div
                  className="h-1.5 rounded-full bg-surface-container-high overflow-hidden"
                  role="progressbar"
                  aria-valuenow={avance ?? 0}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Progreso hacia ${proximo.nombre}`}
                >
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${avance}%` }}
                  />
                </div>
                <p className="text-body-sm text-on-surface-variant mt-2">
                  Te faltan{" "}
                  <span className="font-bold text-on-surface">
                    {proximo.puntos - saldo}
                  </span>{" "}
                  para {proximo.nombre.toLowerCase()}
                </p>
              </div>
            ) : catalogo.length > 0 ? (
              <p className="text-body-sm text-on-surface-variant mt-2 flex items-center gap-1.5">
                <Sparkles className="size-4 text-primary shrink-0" />
                Te alcanza para todo lo que hay. Elegí abajo.
              </p>
            ) : null}
          </>
        ) : (
          <>
            <p className="text-body-md font-bold text-on-surface">
              Tus pedidos ya suman
            </p>
            <p className="text-body-sm text-on-surface-variant mt-1">
              {COMO_SE_GANAN} Entrá a tu cuenta para ver cuántos juntaste.
            </p>
            <Link
              href="/iniciar-sesion?next=/puntos"
              className={buttonClasses({ size: "md", className: "mt-3" })}
            >
              Iniciar sesión
            </Link>
          </>
        )}
      </div>

      {/* ── Catálogo ── */}
      <h2 className="text-headline-md font-bold text-on-surface mt-8 mb-3">
        Para qué te sirven
      </h2>

      {catalogo.length === 0 ? (
        <EmptyState
          icon={<Gift className="size-9 text-primary" />}
          title="Todavía no hay premios cargados"
          description="Tus puntos se siguen acumulando igual. Cuando los comercios carguen sus premios, aparecen acá y los vas a poder canjear con lo que ya juntaste."
        />
      ) : (
        <div className="bg-surface-container-lowest rounded-2xl shadow-card p-5">
          <Catalogo premios={catalogo} saldo={saldo} haySesion={haySesion} />
        </div>
      )}

      {/* ── Movimientos ──
          Plegado: es la respuesta a "¿de dónde salieron estos puntos?", una
          pregunta que aparece una vez y después no más. Abierto de entrada
          empuja el catálogo fuera de la pantalla. */}
      {movimientos.length > 0 && (
        <details className="mt-6 bg-surface-container-lowest rounded-2xl shadow-card overflow-hidden group">
          <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer list-none text-body-md font-bold text-on-surface">
            Cómo los juntaste
            <ChevronDown className="size-4 text-on-surface-variant transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <ul className="px-5 pb-4 divide-y divide-outline-variant/40">
            {movimientos.map((m, i) => (
              <li
                key={`${m.created_at}-${i}`}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-body-sm text-on-surface truncate">
                    {m.detalle ?? "Movimiento"}
                  </p>
                  <p className="text-label-md text-on-surface-variant">
                    {fecha(m.created_at)}
                  </p>
                </div>
                <span
                  className={
                    "text-body-sm font-black tabular-nums shrink-0 " +
                    (m.delta > 0 ? "text-primary" : "text-on-surface-variant")
                  }
                >
                  {m.delta > 0 ? `+${m.delta}` : m.delta}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
