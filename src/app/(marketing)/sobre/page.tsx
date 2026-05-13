import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "@/components/icons";

export const metadata: Metadata = {
  title: "Sobre Piki · Quiénes somos",
  description:
    "Somos un grupo local de Oberá que quiere mejorar el delivery: comisiones más bajas, foco local y soporte humano.",
};

export default function SobrePage() {
  return (
    <div className="min-h-dvh bg-background">
      {/* Header */}
      <header className="px-6 py-5 border-b border-outline-variant/40">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link
            href="/"
            className="text-headline-md text-primary font-black"
          >
            Piki
          </Link>
          <Link
            href="/inicio"
            className="text-body-sm font-semibold text-primary hover:underline"
          >
            Abrir Piki
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-primary text-on-primary">
        <div
          aria-hidden
          className="absolute -top-32 -right-32 size-[500px] rounded-full bg-primary-container/30 blur-3xl"
        />
        <div
          aria-hidden
          className="absolute -bottom-32 -left-32 size-[400px] rounded-full bg-secondary-container/30 blur-3xl"
        />
        <div className="relative max-w-5xl mx-auto px-6 py-20 md:py-28 text-center">
          <p className="text-headline-xl md:text-[80px] font-black tracking-tight mb-4">
            Piki
          </p>
          <p className="text-headline-md md:text-headline-lg font-bold max-w-2xl mx-auto leading-tight">
            El delivery local de Oberá, hecho por vecinos para vecinos.
          </p>
        </div>
      </section>

      <main className="max-w-3xl mx-auto px-6 py-12 md:py-16 space-y-12">
        <section>
          <h2 className="text-headline-lg font-bold mb-3">Cómo arrancó esto</h2>
          <p className="text-body-md text-on-surface-variant leading-relaxed">
            Piki nació en Oberá. Somos un grupo local que se cansó de ver
            comercios laburando con WhatsApp para coordinar entregas y
            repartidores corriendo por la ciudad cobrando poco. Las apps
            grandes operan acá, sí, pero se llevan una tajada importante y no
            dejan nada en la región.
          </p>
          <p className="text-body-md text-on-surface-variant leading-relaxed mt-3">
            Pensamos que se podía hacer mejor. Más simple, más justo, más
            local. Eso es Piki.
          </p>
        </section>

        <section>
          <h2 className="text-headline-lg font-bold mb-3">Nuestra misión</h2>
          <ul className="space-y-4">
            <li className="bg-surface-container-lowest rounded-2xl p-5 shadow-card border border-outline-variant/30">
              <p className="text-body-lg font-bold mb-1">
                Que los comercios locales compitan mejor.
              </p>
              <p className="text-body-sm text-on-surface-variant">
                Comisiones más bajas y herramientas decentes para que el
                almacén de la esquina pueda jugar en la misma cancha que las
                cadenas grandes.
              </p>
            </li>
            <li className="bg-surface-container-lowest rounded-2xl p-5 shadow-card border border-outline-variant/30">
              <p className="text-body-lg font-bold mb-1">
                Que los repartidores cobren justo.
              </p>
              <p className="text-body-sm text-on-surface-variant">
                Tarifas claras, sin descuentos sorpresa. Vos hacés el viaje,
                vos te llevás el envío.
              </p>
            </li>
            <li className="bg-surface-container-lowest rounded-2xl p-5 shadow-card border border-outline-variant/30">
              <p className="text-body-lg font-bold mb-1">
                Que los clientes tengan opciones rápidas y confiables.
              </p>
              <p className="text-body-sm text-on-surface-variant">
                Un solo lugar para pedir comida, farmacia, súper, lo que sea
                que esté en Oberá. Con seguimiento en vivo y soporte real.
              </p>
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-headline-lg font-bold mb-3">
            Qué nos diferencia
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card border border-outline-variant/30">
              <p className="text-body-md font-bold mb-1">Comisiones más bajas</p>
              <p className="text-body-sm text-on-surface-variant">
                Comparado con Rappi o PedidosYa, el comercio se queda con
                bastante más por venta.
              </p>
            </div>
            <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card border border-outline-variant/30">
              <p className="text-body-md font-bold mb-1">Foco local</p>
              <p className="text-body-sm text-on-surface-variant">
                Solo Oberá y la región. No somos una multinacional, somos los
                vecinos de al lado.
              </p>
            </div>
            <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card border border-outline-variant/30">
              <p className="text-body-md font-bold mb-1">Atención por chat</p>
              <p className="text-body-sm text-on-surface-variant">
                Cualquier tema con un pedido, lo resolvés desde la app por
                chat in-app.
              </p>
            </div>
            <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card border border-outline-variant/30">
              <p className="text-body-md font-bold mb-1">Soporte humano</p>
              <p className="text-body-sm text-on-surface-variant">
                Cuando hace falta, atendemos personas, no bots. En horarios
                razonables.
              </p>
            </div>
          </div>
        </section>

        <section>
          <h2 className="text-headline-lg font-bold mb-3">El equipo</h2>
          <p className="text-body-md text-on-surface-variant leading-relaxed">
            Somos un equipo chico de personas en Oberá: desarrolladores,
            operaciones y soporte. Conocemos los barrios, los comercios y a la
            gente que reparte. Si tenés ideas o querés sumarte, escribinos.
          </p>
        </section>

        <section className="bg-primary-container/20 rounded-3xl p-6 md:p-8 text-center">
          <p className="text-headline-md font-bold mb-2">
            ¿Querés ser parte?
          </p>
          <p className="text-body-md text-on-surface-variant mb-5 max-w-md mx-auto">
            Si tenés un comercio o querés trabajar como rider, te leemos.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/registro?tipo=comercio"
              className="inline-flex items-center justify-center gap-2 bg-primary text-on-primary font-bold px-6 py-3 rounded-full text-body-sm"
            >
              Sumar mi comercio
              <ChevronRight className="size-4" />
            </Link>
            <Link
              href="/registro?tipo=repartidor"
              className="inline-flex items-center justify-center gap-2 bg-surface-container-lowest border border-outline-variant/60 text-on-surface font-bold px-6 py-3 rounded-full text-body-sm"
            >
              Trabajar como rider
              <ChevronRight className="size-4" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
