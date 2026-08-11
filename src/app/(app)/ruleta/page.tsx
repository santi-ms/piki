import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/layout/top-bar";
import { getEstadoRuleta } from "@/lib/ruleta-actions";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";
import { RuletaClient } from "./ruleta-client";

export const metadata: Metadata = {
  title: "Ruleta",
  description: "Girá la ruleta de Piki y ganá descuentos y créditos.",
};

// Los premios que hay se calculan por usuario y por día, así que la página no
// se puede cachear.
export const dynamic = "force-dynamic";

export default async function RuletaPage() {
  const { user } = await getCurrentUserWithRole();
  const estado = await getEstadoRuleta();

  return (
    <div className="pb-24">
      <TopBar />
      <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5">
        <h1 className="text-headline-lg font-black text-on-surface mb-1">Ruleta Piki</h1>
        <p className="text-body-sm text-on-surface-variant mb-6">
          Los viernes girás por descuentos. Y cada pedido de domingo te da un giro
          por créditos para usar en la app.
        </p>

        {user && estado.ciudad_ok === false ? (
          // La ruleta corre solo donde Piki cobra comisión: sin ella no hay con
          // qué pagar los premios. Se dice sin prometer fecha.
          <div className="bg-surface-container rounded-2xl p-8 text-center">
            <span className="text-4xl block mb-3">📍</span>
            <p className="text-body-md text-on-surface font-semibold mb-1">
              Todavía no llegó a tu ciudad
            </p>
            <p className="text-body-sm text-on-surface-variant mb-5">
              Por ahora la ruleta funciona solo en Oberá. Vamos a ir sumando las
              demás ciudades de a poco.
            </p>
            <Link
              href="/inicio"
              className="inline-block bg-primary text-on-primary font-bold px-6 py-3 rounded-full text-body-md"
            >
              Ver comercios
            </Link>
          </div>
        ) : !user ? (
          <div className="bg-surface-container rounded-2xl p-8 text-center">
            <span className="text-4xl block mb-3">🎁</span>
            <p className="text-body-md text-on-surface font-semibold mb-1">
              Iniciá sesión para girar
            </p>
            <p className="text-body-sm text-on-surface-variant mb-5">
              Los premios quedan guardados en tu cuenta.
            </p>
            <Link
              href="/iniciar-sesion?next=/ruleta"
              className="inline-block bg-primary text-on-primary font-bold px-6 py-3 rounded-full text-body-md"
            >
              Entrar
            </Link>
          </div>
        ) : (
          <RuletaClient estado={estado} />
        )}
      </div>
    </div>
  );
}
