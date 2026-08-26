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
    .select("id, name, company_share_pct")
    .eq("owner_user_id", user.id)
    .maybeSingle();

  // Flota pre-enlazada por email: el dueño pasó su correo antes de crearse la
  // cuenta (caso DKD, por WhatsApp). La primera vez que entra acá con ese
  // email —ya verificado por Supabase Auth, así que nadie lo reclama sin ser
  // dueño de la casilla— la flota queda enlazada a su cuenta para siempre.
  if (!flota && user.email) {
    const { data: pendiente } = await admin
      .from("fleets")
      .select("id, name, company_share_pct")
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
  const [
    { data: cadetes },
    { data: envios },
    { data: porDia },
    { data: porMes },
  ] = await Promise.all([
    supabase.rpc("fleet_riders", { p_fleet_id: flota.id }),
    supabase.rpc("fleet_deliveries", { p_fleet_id: flota.id, p_limit: 200 }),
    supabase.rpc("fleet_stats", { p_fleet_id: flota.id, p_agrupar: "dia" }),
    supabase.rpc("fleet_stats", { p_fleet_id: flota.id, p_agrupar: "mes" }),
  ]);

  const listaCadetes = cadetes ?? [];
  const listaEnvios = envios ?? [];
  const dias = porDia ?? [];
  const meses = porMes ?? [];
  const enCurso = listaEnvios.filter(
    (e) => !["delivered", "cancelled"].includes(e.status),
  );

  // La parte de la empresa por viaje (DKD: 25%). Piki solo la calcula para la
  // rendición entre ellos — no la descuenta de nadie. Con 0% las columnas de
  // empresa desaparecen.
  const pct = Number(flota.company_share_pct ?? 0);
  const parteEmpresa = (total: number) => (total * pct) / 100;

  const hoyAR = hoyEnArgentina();
  const mesActual = hoyAR.slice(0, 7);
  const hoy = dias.find((d) => d.periodo === hoyAR);
  const mesEnCurso = meses.find((m) => m.periodo.startsWith(mesActual));
  const historicoViajes = meses.reduce((s, m) => s + Number(m.viajes), 0);
  const historicoTotal = meses.reduce((s, m) => s + Number(m.total_envios), 0);

  return (
    <div className="min-h-screen bg-surface">
      {/* pt-safe-5 en vez de py-5: /flota no vive adentro de ningún layout que
          devuelva el espacio de la isla, así que el encabezado naranja
          arrancaba a 20px del borde y el nombre de la flota quedaba tapado en
          cualquier iPhone con isla. */}
      <header className="bg-primary text-on-primary px-4 md:px-8 pb-5 pt-safe-5">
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
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Dato
            titulo="Hoy"
            valor={formatARS(Number(hoy?.total_envios ?? 0))}
            detalle={`${hoy?.viajes ?? 0} viajes${pct > 0 ? ` · ${formatARS(parteEmpresa(Number(hoy?.total_envios ?? 0)))} empresa` : ""}`}
          />
          <Dato
            titulo="Este mes"
            valor={formatARS(Number(mesEnCurso?.total_envios ?? 0))}
            detalle={`${mesEnCurso?.viajes ?? 0} viajes${pct > 0 ? ` · ${formatARS(parteEmpresa(Number(mesEnCurso?.total_envios ?? 0)))} empresa` : ""}`}
          />
          <Dato
            titulo="Histórico"
            valor={formatARS(historicoTotal)}
            detalle={`${historicoViajes} viajes${pct > 0 ? ` · ${formatARS(parteEmpresa(historicoTotal))} empresa` : ""}`}
          />
          <Dato
            titulo="En curso ahora"
            valor={String(enCurso.length)}
            detalle="pedidos en la calle"
          />
        </div>

        <section>
          <h2 className="text-headline-md font-bold text-on-surface mb-1">
            Tus cadetes
          </h2>
          {pct > 0 && (
            <p className="text-body-sm text-on-surface-variant mb-3">
              Los números del mes en curso son la base de la rendición: el{" "}
              {pct}% de los envíos de cada cadete es de la empresa.
            </p>
          )}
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
                    <th className="px-4 py-3 font-semibold">Estado</th>
                    <th className="px-4 py-3 font-semibold text-right">Viajes (mes)</th>
                    <th className="px-4 py-3 font-semibold text-right">Envíos (mes)</th>
                    {pct > 0 && (
                      <th className="px-4 py-3 font-semibold text-right">
                        Empresa ({pct}%)
                      </th>
                    )}
                    <th className="px-4 py-3 font-semibold text-right">Historial</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/30">
                  {listaCadetes.map((c) => (
                    <tr key={c.rider_id}>
                      <td className="px-4 py-3 font-semibold text-on-surface">
                        {c.nombre}
                      </td>
                      <td className="px-4 py-3">
                        <EstadoCadete status={c.status} availability={c.availability} />
                      </td>
                      <td className="px-4 py-3 text-right text-on-surface">
                        {Number(c.viajes_mes)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-on-surface whitespace-nowrap">
                        {formatARS(Number(c.envios_mes))}
                      </td>
                      {pct > 0 && (
                        <td className="px-4 py-3 text-right font-semibold text-primary whitespace-nowrap">
                          {formatARS(parteEmpresa(Number(c.envios_mes)))}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right text-on-surface-variant">
                        {c.total_deliveries} entregas
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Métricas por período: el día para el pulso, el mes para rendir. */}
        {(dias.length > 0 || meses.length > 0) && (
          <div className="grid md:grid-cols-2 gap-6 items-start">
            <TablaPeriodos
              titulo="Por día (últimos 30)"
              filas={dias}
              etiqueta={fechaCorta}
              pct={pct}
              parteEmpresa={parteEmpresa}
            />
            <TablaPeriodos
              titulo="Por mes"
              filas={meses}
              etiqueta={mesLargo}
              pct={pct}
              parteEmpresa={parteEmpresa}
            />
          </div>
        )}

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
                    {pct > 0 && (
                      <th className="px-4 py-3 font-semibold text-right">
                        Empresa ({pct}%)
                      </th>
                    )}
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
                      {pct > 0 && (
                        <td className="px-4 py-3 text-right font-semibold text-primary whitespace-nowrap">
                          {/* La rendición es sobre viajes terminados. */}
                          {e.status === "delivered" && e.delivery_fee != null
                            ? formatARS(parteEmpresa(Number(e.delivery_fee)))
                            : "—"}
                        </td>
                      )}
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
          {pct > 0 &&
            ` La parte de la empresa (${pct}%) es un cálculo para la rendición entre ustedes — Piki no la descuenta de nadie.`}
        </p>
      </main>
    </div>
  );
}

// Fuera del componente: la página es force-dynamic (se renderiza en cada
// visita), así que leer el reloj acá es estable dentro de un mismo render.
// Día calendario argentino, "YYYY-MM-DD" — el mismo corte que usan las
// funciones de la base.
function hoyEnArgentina(): string {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  });
}

// Los períodos llegan como "YYYY-MM-DD". El mediodía UTC evita que el date
// se corra de día (o de mes) al formatear.
const fechaCorta = (p: string) =>
  new Date(`${p}T12:00:00Z`).toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "UTC",
  });
const mesLargo = (p: string) =>
  new Date(`${p}T12:00:00Z`).toLocaleDateString("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

function Dato({
  titulo,
  valor,
  detalle,
}: {
  titulo: string;
  valor: string;
  detalle?: string;
}) {
  return (
    <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-card">
      <p className="text-label-md font-semibold uppercase tracking-wide text-on-surface-variant mb-1">
        {titulo}
      </p>
      <p className="text-headline-lg font-black text-on-surface">{valor}</p>
      {detalle && (
        <p className="text-label-md text-on-surface-variant mt-0.5">{detalle}</p>
      )}
    </div>
  );
}

function TablaPeriodos({
  titulo,
  filas,
  etiqueta,
  pct,
  parteEmpresa,
}: {
  titulo: string;
  filas: { periodo: string; viajes: number; total_envios: number }[];
  etiqueta: (p: string) => string;
  pct: number;
  parteEmpresa: (total: number) => number;
}) {
  return (
    <section>
      <h2 className="text-headline-md font-bold text-on-surface mb-3">{titulo}</h2>
      {filas.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card text-body-sm text-on-surface-variant">
          Sin entregas todavía.
        </div>
      ) : (
        <div className="bg-surface-container-lowest rounded-2xl shadow-card overflow-x-auto">
          <table className="w-full text-body-sm">
            <thead>
              <tr className="text-label-md text-on-surface-variant text-left border-b border-outline-variant/40">
                <th className="px-4 py-3 font-semibold">Período</th>
                <th className="px-4 py-3 font-semibold text-right">Viajes</th>
                <th className="px-4 py-3 font-semibold text-right">Envíos</th>
                {pct > 0 && (
                  <th className="px-4 py-3 font-semibold text-right">
                    Empresa ({pct}%)
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/30">
              {filas.map((f) => (
                <tr key={f.periodo}>
                  <td className="px-4 py-3 text-on-surface capitalize">
                    {etiqueta(f.periodo)}
                  </td>
                  <td className="px-4 py-3 text-right text-on-surface">
                    {Number(f.viajes)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-on-surface whitespace-nowrap">
                    {formatARS(Number(f.total_envios))}
                  </td>
                  {pct > 0 && (
                    <td className="px-4 py-3 text-right font-semibold text-primary whitespace-nowrap">
                      {formatARS(parteEmpresa(Number(f.total_envios)))}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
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
