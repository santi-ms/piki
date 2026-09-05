import Link from "next/link";
import { getAdminClient } from "@/lib/supabase/admin";
import { ApprovalRow } from "./approval-row";
import { EmptyState } from "@/components/empty-state";
import { Store, Bike } from "@/components/icons";
import { signDocumentUrl } from "@/lib/storage/sign";
import { getCities } from "@/lib/queries";
import { getAdminCityId } from "@/lib/admin-city";
import { AdminCityBadge } from "./_components/admin-city-badge";
import { DocPreview } from "./_components/doc-preview";

/**
 * Cuánto estuvo sin abrir la app, para decidir si vale reactivarlo.
 *
 * Vive fuera del componente porque leer el reloj adentro lo vuelve impuro y el
 * linter lo marca — la página igual se arma en el servidor en cada request.
 */
function diasSinEntrar(ultimaVez: string | null): string {
  if (!ultimaVez) return " · nunca había entrado";
  const dias = Math.floor(
    (Date.now() - new Date(ultimaVez).getTime()) / 86_400_000,
  );
  return ` · estuvo ${dias} ${dias === 1 ? "día" : "días"} sin entrar`;
}

export default async function AdminPikiHome() {
  const supabase = getAdminClient();
  // Filtro de ciudad global (null = todas). Comercios y riders tienen city_id.
  const cityId = await getAdminCityId();

  let bizPendingQ = supabase
    .from("businesses")
    .select(
      `id, name, slug, phone, street, number, neighborhood, cuit,
       dni_responsable_url, created_at,
       owner:profiles!businesses_owner_id_fkey(full_name)`,
    )
    .eq("status", "pending_approval");
  if (cityId) bizPendingQ = bizPendingQ.eq("city_id", cityId);

  // Los que esperan aprobación Y los que piden volver después de que el barrido
  // los suspendiera por inactividad. Van juntos a propósito: son las dos formas
  // de "hay alguien esperando que decidas", y se resuelven con el mismo botón.
  let ridersPendingQ = supabase
    .from("riders")
    .select(
      `id, dni, vehicle_type, vehicle_plate, created_at, status,
       suspended_at, reactivation_requested_at, last_seen_at,
       dni_front_url, dni_back_url, license_url, vehicle_photo_url,
       profile:profiles!riders_user_id_fkey(full_name, phone)`,
    )
    .or("status.eq.pending_approval,reactivation_requested_at.not.is.null");
  if (cityId) ridersPendingQ = ridersPendingQ.eq("city_id", cityId);

  // Se traen los tres datos que deciden si un comercio puede vender de verdad:
  // cuántos productos cargó, si tiene con qué cobrar y si está pausado. Sin
  // esto la lista mostraba "active" en todos y había que entrar a cada uno para
  // saber quién estaba realmente listo — que es la pregunta que más se hace un
  // marketplace: a quién llamar.
  let bizActiveQ = supabase
    .from("businesses")
    .select(
      `id, name, slug, status, admin_paused, mp_user_id, settles_via_platform,
       products ( count )`,
    )
    .neq("status", "pending_approval");
  if (cityId) bizActiveQ = bizActiveQ.eq("city_id", cityId);

  let ridersActiveQ = supabase
    .from("riders")
    .select(
      "id, status, dni, vehicle_type, profile:profiles!riders_user_id_fkey(full_name)",
    )
    .neq("status", "pending_approval");
  if (cityId) ridersActiveQ = ridersActiveQ.eq("city_id", cityId);

  const [bizPending, ridersPending, bizActive, ridersActive] = await Promise.all([
    bizPendingQ.order("created_at", { ascending: true }),
    ridersPendingQ.order("created_at", { ascending: true }),
    bizActiveQ.order("name"),
    ridersActiveQ.order("created_at", { ascending: false }),
  ]);

  // Resumen por ciudad: siempre muestra TODAS las ciudades (para comparar el
  // pulso de cada una de un vistazo), sin importar el filtro global.
  const [cities, allBizRes, allRidersRes] = await Promise.all([
    getCities(),
    supabase.from("businesses").select("city_id, status"),
    supabase.from("riders").select("city_id, status, availability"),
  ]);
  const allBiz = allBizRes.data ?? [];
  const allRiders = allRidersRes.data ?? [];
  const citySummary = cities.map((c) => {
    const biz = allBiz.filter((b) => b.city_id === c.id);
    const rid = allRiders.filter((r) => r.city_id === c.id);
    return {
      name: c.name,
      isPreLaunch: c.is_pre_launch,
      bizActive: biz.filter((b) => b.status === "active").length,
      bizPending: biz.filter((b) => b.status === "pending_approval").length,
      ridersActive: rid.filter((r) => r.status === "active").length,
      ridersOnline: rid.filter(
        (r) => r.status === "active" && r.availability === "online",
      ).length,
      ridersPending: rid.filter((r) => r.status === "pending_approval").length,
      ridersSuspendidos: rid.filter((r) => r.status === "suspended").length,
    };
  });

  // Bucket documents es privado. Convertimos las URLs guardadas (en
  // formato public/...) a signed URLs server-side. Solo el admin las ve.
  const signedBizDni = await Promise.all(
    (bizPending.data ?? []).map((b) =>
      signDocumentUrl(b.dni_responsable_url ?? null),
    ),
  );
  const signedRiderDocs = await Promise.all(
    (ridersPending.data ?? []).map(async (r) => ({
      front: await signDocumentUrl(r.dni_front_url ?? null),
      back: await signDocumentUrl(r.dni_back_url ?? null),
      license: await signDocumentUrl(r.license_url ?? null),
      vehicle: await signDocumentUrl(r.vehicle_photo_url ?? null),
    })),
  );

  return (
    <div className="space-y-10">
      {/* Resumen por ciudad — pulso de las 3 ciudades de un vistazo */}
      <section>
        <h2 className="text-headline-md font-bold mb-3">Resumen por ciudad</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {citySummary.map((c) => (
            <div
              key={c.name}
              className="bg-surface-container-lowest rounded-2xl p-4 shadow-card"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-body-md font-bold truncate">{c.name}</p>
                {c.isPreLaunch && (
                  <span className="shrink-0 text-label-sm font-semibold px-2 py-0.5 rounded-full bg-tertiary-container/40 text-on-tertiary-container">
                    Próximamente
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-y-1.5 text-body-sm">
                <span className="text-on-surface-variant">Comercios</span>
                <span className="text-right font-semibold">
                  {c.bizActive}
                  {c.bizPending > 0 ? ` · ${c.bizPending} pend.` : ""}
                </span>
                <span className="text-on-surface-variant">Riders</span>
                <span className="text-right font-semibold">
                  {c.ridersActive}
                  {c.ridersPending > 0 ? ` · ${c.ridersPending} pend.` : ""}
                </span>
                <span className="text-on-surface-variant">Riders online</span>
                <span
                  className={`text-right font-semibold ${
                    c.ridersOnline > 0 ? "text-success" : "text-on-surface-variant"
                  }`}
                >
                  {c.ridersOnline}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <header className="flex items-center justify-between mb-4 gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <h1 className="text-headline-lg font-bold">Comercios pendientes</h1>
            <AdminCityBadge />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-label-md text-on-surface-variant">
              {bizPending.data?.length ?? 0} pendientes
            </span>
            <Link
              href="/admin-piki/comercios/nuevo"
              className="bg-primary text-on-primary text-label-md font-bold px-4 py-2 rounded-full hover:opacity-90 transition-opacity"
            >
              + Nuevo comercio
            </Link>
          </div>
        </header>
        {(bizPending.data ?? []).length === 0 ? (
          <EmptyState
            icon={<Store className="size-9" />}
            title="No hay comercios esperando"
            description="Cuando alguien se registre como comercio, aparece acá para revisión."
          />
        ) : (
          <ul className="space-y-3">
            {(bizPending.data ?? []).map((b, i) => {
              const owner = Array.isArray(b.owner) ? b.owner[0] : b.owner;
              const signedDni = signedBizDni[i];
              return (
                <li
                  key={b.id}
                  className="bg-surface-container-lowest rounded-2xl p-5 shadow-card"
                >
                  <div className="flex flex-col md:flex-row md:items-start gap-4">
                    <div className="flex-1 space-y-1">
                      <p className="text-body-md font-semibold">{b.name}</p>
                      <p className="text-body-sm text-on-surface-variant">
                        {owner?.full_name ?? "?"} · {b.phone}
                      </p>
                      <p className="text-label-md text-on-surface-variant">
                        {b.street} {b.number ?? ""}
                        {b.neighborhood ? ` · ${b.neighborhood}` : ""}
                      </p>
                      {b.cuit && (
                        <p className="text-label-md text-on-surface-variant">
                          CUIT: <span className="font-mono">{b.cuit}</span>
                        </p>
                      )}
                      <Link
                        href={`/admin-piki/comercios/${b.id}`}
                        className="text-label-md text-primary font-semibold hover:underline"
                      >
                        Ver todos los datos →
                      </Link>
                    </div>
                    <ApprovalRow
                      kind="business"
                      id={b.id}
                      name={b.name}
                      onApprove="active"
                      onReject="rejected"
                    />
                  </div>
                  {signedDni && (
                    <DocPreview label="DNI del responsable" url={signedDni} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <header className="flex items-baseline justify-between mb-4">
          <h1 className="text-headline-lg font-bold">
            Repartidores pendientes
          </h1>
          <span className="text-label-md text-on-surface-variant">
            {ridersPending.data?.length ?? 0} pendientes
          </span>
        </header>
        {(ridersPending.data ?? []).length === 0 ? (
          <EmptyState
            icon={<Bike className="size-9" />}
            title="No hay repartidores esperando"
            description="Cuando alguien complete el onboarding de rider, aparece acá para aprobar."
          />
        ) : (
          <ul className="space-y-3">
            {(ridersPending.data ?? []).map((r, i) => {
              const profile = Array.isArray(r.profile) ? r.profile[0] : r.profile;
              const docs = signedRiderDocs[i];
              return (
                <li
                  key={r.id}
                  className="bg-surface-container-lowest rounded-2xl p-5 shadow-card"
                >
                  <div className="flex flex-col md:flex-row md:items-start gap-4">
                    <div className="flex-1 space-y-1">
                      <p className="text-body-md font-semibold">
                        {profile?.full_name ?? "?"}
                      </p>
                      {/* Un alta nueva y un rider que pide volver se aprueban
                          con el mismo botón, pero no se deciden igual: en el
                          segundo ya sabés cuánto estuvo sin aparecer. */}
                      {r.reactivation_requested_at && (
                        <p className="text-label-md font-bold text-primary">
                          Pide que lo habilites de nuevo
                          {diasSinEntrar(r.last_seen_at)}
                        </p>
                      )}
                      <p className="text-body-sm text-on-surface-variant">
                        DNI {r.dni} · {r.vehicle_type}
                        {r.vehicle_plate ? ` · ${r.vehicle_plate}` : ""}
                      </p>
                      {profile?.phone && (
                        <p className="text-label-md text-on-surface-variant">
                          Tel: {profile.phone}
                        </p>
                      )}
                    </div>
                    <ApprovalRow
                      kind="rider"
                      id={r.id}
                      name={profile?.full_name ?? undefined}
                      onApprove="active"
                      onReject="rejected"
                    />
                  </div>
                  <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                    {docs?.front && (
                      <DocPreview label="DNI frente" url={docs.front} />
                    )}
                    {docs?.back && (
                      <DocPreview label="DNI dorso" url={docs.back} />
                    )}
                    {docs?.license && (
                      <DocPreview label="Licencia" url={docs.license} />
                    )}
                    {docs?.vehicle && (
                      <DocPreview label="Vehículo" url={docs.vehicle} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ComerciosActivos comercios={bizActive.data ?? []} />

      <section>
        <h2 className="text-headline-md font-bold mb-3">
          Repartidores activos ({ridersActive.data?.length ?? 0})
        </h2>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {(ridersActive.data ?? []).map((r) => {
            const profile = Array.isArray(r.profile) ? r.profile[0] : r.profile;
            return (
              <li key={r.id}>
                <Link
                  href={`/admin-piki/riders/${r.id}`}
                  className="flex items-center justify-between gap-3 bg-surface-container-lowest rounded-xl px-4 py-3 shadow-card hover:bg-surface-container"
                >
                  <span className="text-body-md">
                    {profile?.full_name ?? "?"}
                  </span>
                  <span className="text-label-md text-on-surface-variant">
                    {r.vehicle_type} · {r.status}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/**
 * Lista de comercios activos, ordenada por lo que hay que hacer.
 *
 * Antes mostraba el nombre y la palabra "active" al lado, que es información
 * que no sirve para nada: todos dicen lo mismo. Lo que se necesita saber es
 * quién PUEDE VENDER, y si no puede, por qué — para saber a quién llamar.
 *
 * Tres cosas lo bloquean, y las tres se muestran:
 *   · sin productos cargados (la tarjeta aparece pero no hay nada que pedir)
 *   · sin Mercado Pago conectado ni excepción de plataforma (no puede cobrar)
 *   · pausado a mano desde el panel
 *
 * Los trabados van PRIMERO, no alfabéticos: es una lista de tareas, no un
 * directorio. Si están todos bien, el orden alfabético vuelve solo porque no
 * queda ninguno arriba.
 */
function ComerciosActivos({
  comercios,
}: {
  comercios: {
    id: string;
    name: string;
    status: string;
    admin_paused: boolean | null;
    mp_user_id: number | null;
    settles_via_platform: boolean | null;
    products: { count: number }[] | null;
  }[];
}) {
  const evaluados = comercios.map((b) => {
    const productos = b.products?.[0]?.count ?? 0;
    const puedeCobrar = Boolean(b.mp_user_id) || Boolean(b.settles_via_platform);
    const frenos: string[] = [];
    if (productos === 0) frenos.push("sin productos");
    if (!puedeCobrar) frenos.push("sin Mercado Pago");
    if (b.admin_paused) frenos.push("pausado");
    if (b.status !== "active") frenos.push(b.status);
    return { ...b, productos, frenos };
  });

  const trabados = evaluados.filter((b) => b.frenos.length > 0);
  const ordenados = [
    ...trabados,
    ...evaluados.filter((b) => b.frenos.length === 0),
  ];

  return (
    <section>
      <h2 className="text-headline-md font-bold mb-3">
        Comercios activos ({comercios.length})
        {trabados.length > 0 && (
          <span className="text-body-sm font-semibold text-error ml-2">
            {trabados.length} no puede{trabados.length === 1 ? "" : "n"} vender
          </span>
        )}
      </h2>
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {ordenados.map((b) => (
          <li key={b.id}>
            <Link
              href={`/admin-piki/comercios/${b.id}`}
              className="flex items-center justify-between gap-3 bg-surface-container-lowest rounded-xl px-4 py-3 shadow-card hover:bg-surface-container"
            >
              <span className="min-w-0">
                <span className="text-body-md block truncate">{b.name}</span>
                {b.frenos.length > 0 && (
                  <span className="text-label-md text-error block truncate">
                    {b.frenos.join(" · ")}
                  </span>
                )}
              </span>
              <span className="text-label-md text-on-surface-variant shrink-0">
                {b.productos} producto{b.productos === 1 ? "" : "s"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
