import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/auth";
import { formatARS, formatDateTimeAR } from "@/lib/utils";
import { Bike } from "@/components/icons";

export const metadata: Metadata = {
  title: "Mi flota",
  description: "Panel de la empresa de mandados: tus cadetes y sus envíos en Piki.",
};

// Cada dueño ve sus propios envíos del momento — nada para cachear.
export const dynamic = "force-dynamic";

// Panel del dueño de una empresa de mandados (tabla fleets, migración 128).
// Ve sus cadetes y todos los envíos que hicieron por Piki, sin pedirle
// reportes a nadie — es la contraparte del acuerdo por el que sus cadetes
// reparten pedidos de la app.
//
// No hay rol nuevo: el dueño es un usuario común cuya cuenta está enlazada en
// fleets.owner_user_id. Las funciones fleet_riders y fleet_deliveries validan
// esa propiedad adentro y devuelven solo lo operativo del envío — ni
// dirección, ni teléfono, ni nombre del cliente.
export default async function FlotaPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/flota");

  // Con la clave de servicio y no con la sesión: owner_user_id y owner_email
  // están fuera del alcance de la API pública (permisos por columna,
  // migración 129), así que la búsqueda del dueño se hace del lado del server.
  const admin = getAdminClient();
  let { data: flota } = await admin
    .from("fleets")
    .select("id, name")
    .eq("owner_user_id", user.id)
    .maybeSingle();

  // Flota pre-enlazada por email: el dueño pasó su correo antes de crearse la
  // cuenta (caso DKD, por WhatsApp). La primera vez que entra acá con ese
  // email —ya verificado por Supabase Auth, así que nadie lo reclama sin ser
  // dueño de la casilla— la flota queda enlazada a su cuenta para siempre.
  if (!flota && user.email) {
    const { data: pendiente } = await admin
      .from("fleets")
      .select("id, name")
      .is("owner_user_id", null)
      .eq("owner_email", user.email.toLowerCase())
      .maybeSingle();
    if (pendiente) {
      // El .is() del update repite el "sigue sin dueño" para que dos primeras
      // visitas simultáneas no pisen el enlace una a la otra.
      const { error } = await admin
        .from("fleets")
        .update({ owner_user_id: user.id })
        .eq("id", pendiente.id)
        .is("owner_user_id", null);
      if (!error) flota = pendiente;
    }
  }

  if (!flota) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="bg-surface-container-lowest rounded-2xl p-8 shadow-card text-center max-w-sm">
          <p className="text-body-md font-bold text-on-surface mb-1">
            Tu cuenta no tiene una flota asociada
          </p>
          <p className="text-body-sm text-on-surface-variant mb-5">
            Si sos dueño de una empresa de mandados que trabaja con Piki,
            escribinos y la enlazamos a tu cuenta.
          </p>
          <Link
            href="/contacto"
            className="inline-block bg-primary text-on-primary font-bold px-6 py-3 rounded-full text-body-md"
          >
            Contactar a Piki
          </Link>
        </div>
      </div>
    );
  }

  // Las RPCs van con la sesión del dueño, no con la clave de servicio:
  // validan adentro que la flota sea de auth.uid(), y esa validación es la
  // que queremos mantener viva.
  const supabase = await createClient();
  const [{ data: cadetes }, { data: envios }] = await Promise.all([
    supabase.rpc("fleet_riders", { p_fleet_id: flota.id }),
    supabase.rpc("fleet_deliveries", { p_fleet_id: flota.id, p_limit: 200 }),
  ]);

  const listaCadetes = cadetes ?? [];
  const listaEnvios = envios ?? [];
  const entregados = listaEnvios.filter((e) => e.status === "delivered");
  const entregados7 = contarSemana(entregados);
  const enCurso = listaEnvios.filter(
    (e) => !["delivered", "cancelled"].includes(e.status),
  );

  return (
    <div className="min-h-screen bg-surface">
      <header className="bg-primary text-on-primary px-4 md:px-8 py-5">
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <div className="size-11 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <Bike className="size-6" />
          </div>
          <div>
            <p className="text-label-md font-semibold uppercase tracking-wide">
              Panel de flota · Piki
            </p>
            <h1 className="text-headline-lg font-black leading-tight">{flota.name}</h1>
          </div>
        </div>
      </header>

      <main className="px-4 md:px-8 py-6 max-w-5xl mx-auto space-y-6">
        <div className="grid grid-cols-3 gap-3">
          <Dato titulo="Envíos entregados" valor={String(entregados.length)} />
          <Dato titulo="Últimos 7 días" valor={String(entregados7)} />
          <Dato titulo="En curso ahora" valor={String(enCurso.length)} />
        </div>

        <section>
          <h2 className="text-headline-md font-bold text-on-surface mb-3">
            Tus cadetes
          </h2>
          {listaCadetes.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card text-body-sm text-on-surface-variant">
              Todavía no hay cadetes registrados con tu empresa. Cuando se
              anoten en Piki y elijan {flota.name} en el formulario, aparecen
              acá.
            </div>
          ) : (
            <div className="bg-surface-container-lowest rounded-2xl shadow-card overflow-x-auto">
              <table className="w-full text-body-sm">
                <thead>
                  <tr className="text-label-md text-on-surface-variant text-left border-b border-outline-variant/40">
                    <th className="px-4 py-3 font-semibold">Cadete</th>
                    <th className="px-4 py-3 font-semibold">Vehículo</th>
                    <th className="px-4 py-3 font-semibold">Estado</th>
                    <th className="px-4 py-3 font-semibold text-right">Entregas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/30">
                  {listaCadetes.map((c) => (
                    <tr key={c.rider_id}>
                      <td className="px-4 py-3 font-semibold text-on-surface">
                        {c.nombre}
                      </td>
                      <td className="px-4 py-3 text-on-surface-variant capitalize">
                        {c.vehicle_type === "a_pie" ? "a pie" : c.vehicle_type}
                      </td>
                      <td className="px-4 py-3">
                        <EstadoCadete status={c.status} availability={c.availability} />
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-on-surface">
                        {c.total_deliveries}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section>
          <h2 className="text-headline-md font-bold text-on-surface mb-3">
            Envíos
          </h2>
          {listaEnvios.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card text-body-sm text-on-surface-variant">
              Acá van a aparecer los envíos que tomen tus cadetes.
            </div>
          ) : (
            <div className="bg-surface-container-lowest rounded-2xl shadow-card overflow-x-auto">
              <table className="w-full text-body-sm">
                <thead>
                  <tr className="text-label-md text-on-surface-variant text-left border-b border-outline-variant/40">
                    <th className="px-4 py-3 font-semibold">Pedido</th>
                    <th className="px-4 py-3 font-semibold">Fecha</th>
                    <th className="px-4 py-3 font-semibold">Comercio</th>
                    <th className="px-4 py-3 font-semibold">Cadete</th>
                    <th className="px-4 py-3 font-semibold">Estado</th>
                    <th className="px-4 py-3 font-semibold text-right">Envío</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/30">
                  {listaEnvios.map((e) => (
                    <tr key={e.order_number}>
                      <td className="px-4 py-3 font-semibold text-on-surface">
                        #{e.order_number}
                      </td>
                      <td className="px-4 py-3 text-on-surface-variant whitespace-nowrap">
                        {formatDateTimeAR(e.created_at, {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-4 py-3 text-on-surface">{e.business_name}</td>
                      <td className="px-4 py-3 text-on-surface-variant">{e.rider_name}</td>
                      <td className="px-4 py-3">
                        <EstadoEnvio status={e.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-on-surface whitespace-nowrap">
                        {e.delivery_fee != null ? formatARS(Number(e.delivery_fee)) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="text-label-md text-on-surface-variant">
          Los datos del cliente (dirección, teléfono) no se muestran acá: cada
          cadete los ve en su propia app solo para la entrega en curso.
        </p>
      </main>
    </div>
  );
}

// Fuera del componente: la página es force-dynamic (se renderiza en cada
// visita), así que leer el reloj acá es estable dentro de un mismo render.
function contarSemana(
  envios: { delivered_at: string | null; created_at: string }[],
): number {
  const hace7Dias = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return envios.filter(
    (e) => new Date(e.delivered_at ?? e.created_at).getTime() > hace7Dias,
  ).length;
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-card">
      <p className="text-headline-lg font-black text-on-surface">{valor}</p>
      <p className="text-label-md text-on-surface-variant mt-0.5">{titulo}</p>
    </div>
  );
}

function EstadoCadete({
  status,
  availability,
}: {
  status: string;
  availability: string;
}) {
  if (status === "pending_approval") {
    return <span className="text-on-surface-variant">En revisión</span>;
  }
  if (status !== "active") {
    return <span className="text-on-error-container">Inhabilitado</span>;
  }
  return availability === "offline" ? (
    <span className="text-on-surface-variant">Desconectado</span>
  ) : (
    <span className="text-success font-semibold">En línea</span>
  );
}

const ESTADO_ENVIO: Record<string, { texto: string; clase: string }> = {
  delivered: { texto: "Entregado", clase: "text-success font-semibold" },
  cancelled: { texto: "Cancelado", clase: "text-on-surface-variant" },
};

function EstadoEnvio({ status }: { status: string }) {
  const e = ESTADO_ENVIO[status] ?? {
    texto: "En curso",
    clase: "text-primary font-semibold",
  };
  return <span className={e.clase}>{e.texto}</span>;
}
