import Link from "next/link";
import { orderCode } from "@/lib/order-code";
import { notFound } from "next/navigation";
import {
  getMyBusinessBySlug,
  getBusinessTodayStats,
  getBusinessOrders,
  getRolEnComercio,
} from "@/lib/owner-queries";
import { getPreLaunchMode } from "@/lib/queries";
import { formatARS, formatDateAR, orderTotalCharged } from "@/lib/utils";
import { comisionEfectiva } from "@/lib/commission";
import { ChevronRight, ShoppingBag, Wallet, Clock, X, Ban, QrCode, User } from "@/components/icons";
import { ToggleOpen } from "../_components/toggle-open";
import { CuentaRegresiva } from "../_components/cuenta-regresiva";
import { ClosedBanner } from "../_components/closed-banner";
import { PushToggle } from "@/components/push-toggle";
import { OrdersWatcher } from "@/components/realtime/orders-watcher";
import { ComandaPrinter } from "@/components/comanda/comanda-printer";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export default async function AdminDashboard(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();

  const isPending = business.status === "pending_approval";
  const isRejected = business.status === "rejected";
  const isSuspended = business.status === "suspended";
  const comision = comisionEfectiva(business);
  const esDueno = (await getRolEnComercio(business.id)) !== "staff";

  if (isPending || isRejected || isSuspended) {
    return (
      <div className="px-4 md:px-8 py-10 max-w-xl mx-auto space-y-5">
        <div className="bg-surface-container-lowest rounded-2xl p-8 shadow-card text-center">
          <div className="size-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-4 text-primary">
            {isPending ? (
              <Clock className="size-7" />
            ) : isRejected ? (
              <X className="size-7" />
            ) : (
              <Ban className="size-7" />
            )}
          </div>
          <h1 className="text-headline-lg font-bold mb-2">
            {isPending && "Tu comercio está en revisión"}
            {isRejected && "Tu comercio fue rechazado"}
            {isSuspended && "Tu comercio está suspendido"}
          </h1>
          <p className="text-body-md text-on-surface-variant mb-2">
            {isPending &&
              "Estamos revisando tus datos. Te avisamos por email apenas esté activo (24-48hs hábiles)."}
            {isRejected &&
              "Si pensás que es un error, escribinos a soporte para revisarlo."}
            {isSuspended &&
              "Contactanos para resolver el motivo y reactivar tu cuenta."}
          </p>
          <p className="text-body-sm text-on-surface-variant">
            Comercio: <strong>{business.name}</strong>
          </p>
        </div>

        {isPending && (
          <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card space-y-4">
            <div>
              <p className="text-headline-md font-bold mb-1">
                Mientras esperás, dejá todo listo
              </p>
              <p className="text-body-sm text-on-surface-variant">
                Podés ir cargando el catálogo y las fotos. Queda en borrador
                hasta que activemos el comercio.
              </p>
            </div>
            <ul className="space-y-2">
              <NextStepLink
                href={`/admin/${slug}/menu`}
                title="Cargar productos"
                desc="Subí tu menú con fotos y precios."
              />
              <NextStepLink
                href={`/admin/${slug}/configuracion`}
                title="Configurar horarios"
                desc="Días y horas en que recibís pedidos."
              />
              <NextStepLink
                href={`/admin/${slug}/configuracion`}
                title="Cargar imagen de portada"
                desc="La que ven los clientes en el listado."
              />
            </ul>
            <div className="text-label-md text-on-surface-variant pt-2 border-t border-outline-variant/60 space-y-1">
              <p>
                <strong className="text-on-surface">Comisión:</strong>{" "}
                {comision.promoCiudadPendiente ? (
                  <>
                    {comision.promoCiudadRate}% sobre el subtotal durante los
                    primeros {business.city_ref?.launch_commission_days ?? 30}{" "}
                    días desde que Piki abra en{" "}
                    {business.city_ref?.name ?? "tu ciudad"}. Después,{" "}
                    {comision.standardRate}%.
                  </>
                ) : comision.promoCiudadHasta ? (
                  <>
                    {comision.rate}% sobre el subtotal hasta el{" "}
                    {formatDateAR(comision.promoCiudadHasta, {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                    })}
                    . Después, {comision.standardRate}%.
                  </>
                ) : (
                  <>
                    {comision.rate}% sobre el subtotal de cada pedido entregado.
                  </>
                )}
              </p>
              <p>
                <strong className="text-on-surface">Cobros:</strong> tus
                clientes pagan por Mercado Pago o en efectivo. Una vez activo,
                conectá tu cuenta de MP desde{" "}
                <span className="font-semibold text-on-surface">
                  Configuración → Pagos
                </span>{" "}
                para cobrar online.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  const supabase = await createClient();
  const adminClient = getAdminClient();
  const cityRef = Array.isArray(business.city_ref)
    ? business.city_ref[0]
    : business.city_ref;
  const [stats, activeOrders, preLaunch, mpRow, productCountRow, hoursCountRow] =
    await Promise.all([
      getBusinessTodayStats(business.id),
      getBusinessOrders(business.id, "active"),
      getPreLaunchMode(cityRef?.slug ?? null),
      adminClient
        .from("businesses")
        .select("mp_user_id")
        .eq("id", business.id)
        .maybeSingle(),
      supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("business_id", business.id),
      supabase
        .from("business_hours")
        .select("id", { count: "exact", head: true })
        .eq("business_id", business.id),
    ]);
  // Comercios que liquidan a través de la cuenta de Piki (settles_via_platform)
  // no necesitan conectar su propio Mercado Pago — Piki cobra por ellos y les
  // paga aparte. Sin este chequeo, cualquier comercio en ese modo (ej. San
  // Telmo, igual que Pizza x Metro) veía el cartel de "no podés cobrar
  // pedidos" aunque estuviera funcionando normalmente.
  const hasMp =
    business.settles_via_platform ||
    Boolean((mpRow.data as { mp_user_id?: number | null } | null)?.mp_user_id);
  const hasCover = Boolean(business.cover_url);
  // Si la consulta FALLA, `count` viene null y esto daba `false` — o sea que el
  // checklist acusaba "te falta cargar productos" a un comercio con la carta
  // llena, y encima le escondía la tarjeta de Promociones. Un error de red no
  // puede leerse como un dato faltante: ante la duda, se asume que está hecho y
  // el comercio no ve una tarea inventada.
  const productosDudoso = productCountRow.error != null;
  const horariosDudoso = hoursCountRow.error != null;
  if (productosDudoso || horariosDudoso) {
    console.error(
      "[panel:tablero] no se pudo verificar el checklist:",
      productCountRow.error?.message ?? "",
      hoursCountRow.error?.message ?? "",
    );
  }
  const hasProducts = productosDudoso || (productCountRow.count ?? 0) > 0;
  const hasHours = horariosDudoso || (hoursCountRow.count ?? 0) > 0;
  const allReady = hasMp && hasCover && hasProducts && hasHours;
  const pasosListos = [hasMp, hasCover, hasProducts, hasHours].filter(Boolean).length;

  return (
    <div className="px-4 md:px-8 py-6 max-w-5xl lg:max-w-7xl mx-auto">
      <OrdersWatcher
        channel={`admin-dashboard:${business.id}`}
        filter={`business_id=eq.${business.id}`}
      />
      {/* La página arranca con la identidad, no con las alertas: el nombre y
          el estado van primero, y recién después lo que haya que atender. El
          sidebar ya dice "Panel del comercio", así que acá no se repite. */}
      <div className="mb-5 flex items-start justify-between gap-3">
        <h1 className="text-headline-lg font-bold">{business.name}</h1>
        {business.status === "active" && (
          <span
            className={`shrink-0 mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-md font-semibold ${
              business.is_open_now && !preLaunch
                ? "bg-success-container text-on-success-container"
                : "bg-error-container text-on-error-container"
            }`}
          >
            <span
              className={`size-2 rounded-full ${
                business.is_open_now && !preLaunch ? "bg-success" : "bg-error"
              }`}
            />
            {business.is_open_now && !preLaunch ? "Abierto" : "Cerrado"}
          </span>
        )}
      </div>

      {business.status === "active" && (!business.is_open_now || preLaunch) ? (
        <ClosedBanner
          slug={business.slug}
          businessId={business.id}
          preLaunch={preLaunch}
          promoRate={comision.promoCiudadPendiente ? comision.promoCiudadRate : null}
          promoDias={cityRef?.launch_commission_days}
          ciudad={cityRef?.name}
        />
      ) : null}

      {/* Checklist de setup. El aviso de Mercado Pago vive acá adentro y no en
          un banner aparte: era el mismo ítem dicho dos veces con dos niveles de
          alarma, y con tres bloques de alerta apilados ninguno se distingue. */}
      {/* La checklist es del dueño: conectar Mercado Pago, cargar la carta y
          poner los horarios son todas pantallas que al empleado lo rebotan. */}
      {esDueno && business.status === "active" && !allReady && (
        <div className="mb-6 bg-surface-container-lowest rounded-2xl p-5 shadow-card">
          <div className="flex items-center justify-between gap-3 mb-1">
            <p className="text-headline-md font-semibold">
              Te {pasosListos === 3 ? "falta 1 paso" : `faltan ${4 - pasosListos} pasos`}{" "}
              para vender
            </p>
            <span className="text-label-md font-bold text-on-surface-variant shrink-0">
              {pasosListos}/4
            </span>
          </div>
          {!hasMp && (
            <p className="text-body-sm text-on-surface-variant mb-3">
              El más importante es Mercado Pago: hasta conectarlo, los clientes
              te ven como &laquo;Próximamente&raquo; y no pueden pedirte.
            </p>
          )}
          <ul className="space-y-2.5">
            <SetupItem
              done={hasMp}
              label="Conectar Mercado Pago"
              href={`/admin/${slug}/configuracion`}
            />
            <SetupItem
              done={hasCover}
              label="Agregar imagen de portada"
              href={`/admin/${slug}/configuracion`}
            />
            <SetupItem
              done={hasProducts}
              label="Cargar al menos un producto"
              href={`/admin/${slug}/menu`}
            />
            <SetupItem
              done={hasHours}
              label="Configurar horarios de atención"
              href={`/admin/${slug}/configuracion`}
            />
          </ul>
          {!hasMp && (
            <Link
              href={`/admin/${slug}/configuracion`}
              // py-3 y no py-2: con text-body-sm (20px de línea) esto da 44px
              // justos, el mínimo táctil. Es el botón más importante del panel
              // para un comercio nuevo —hasta que no lo tocan, los clientes los
              // ven como «Próximamente»— y medía 36px.
              className="mt-4 inline-flex items-center bg-primary text-on-primary font-semibold px-5 py-3 rounded-full text-body-sm"
            >
              Conectar Mercado Pago
            </Link>
          )}
        </div>
      )}

      {/* En celular ésta es la ÚNICA puerta a Promociones: el link del menú
          lateral es `hidden md:flex` y la barra de abajo ya tiene sus cinco
          pestañas.
          Por eso NO va condicionada a que la checklist esté completa, como
          estaba antes: así el comercio que recién arranca —el que más necesita
          que lo encuentren— era justamente el único que no llegaba nunca. Va
          después de la checklist, no en su lugar: primero poder vender,
          después difundirse. */}
      {esDueno && business.status === "active" && (
        <Link
          href={`/admin/${slug}/promociones`}
          className="mb-6 flex items-center gap-4 bg-surface-container-lowest rounded-2xl p-5 shadow-card hover:-translate-y-0.5 transition-transform piki-pressable"
        >
          <span className="size-11 shrink-0 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            <QrCode className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-headline-md font-semibold">
              Traé más clientes
            </span>
            <span className="block text-body-sm text-on-surface-variant">
              Imprimí el cartel con tu código QR y pegalo en el mostrador.
            </span>
          </span>
          <ChevronRight className="size-5 text-on-surface-variant shrink-0" />
        </Link>
      )}

      {/* Igual que Promociones: en celular ésta es la ÚNICA puerta a Equipo,
          porque el link del menú lateral es `hidden md:flex` y la barra de
          abajo ya tiene sus cinco pestañas. Y el dueño que necesita esto —el
          que tiene gente atendiendo el mostrador— casi siempre está en el
          teléfono. Un empleado no la ve: la pantalla lo rebota igual. */}
      {esDueno && business.status === "active" && (
        <Link
          href={`/admin/${slug}/equipo`}
          className="mb-6 flex items-center gap-4 bg-surface-container-lowest rounded-2xl p-5 shadow-card hover:-translate-y-0.5 transition-transform piki-pressable"
        >
          <span className="size-11 shrink-0 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            <User className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-headline-md font-semibold">
              Quién atiende el local
            </span>
            <span className="block text-body-sm text-on-surface-variant">
              Sumá a tus empleados: toman pedidos, pero no ven ni cambian precios.
            </span>
          </span>
          <ChevronRight className="size-5 text-on-surface-variant shrink-0" />
        </Link>
      )}

      {/* En escritorio el panel deja de ser una tira centrada: los pedidos —que
          es el trabajo real— toman el ancho, y el estado del local, las
          métricas y el aviso de pedidos nuevos pasan a un riel al costado que
          queda a la vista mientras se scrollea la lista.
          En celular es una sola columna, pero con los pedidos ARRIBA: el
          contenedor es flex para que `order` valga tambien ahi. Antes el
          pedido que hay que aceptar quedaba enterrado abajo del estado del
          local, las metricas y la tarjeta de la impresora. */}
      <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-6 lg:items-start">
        {/* ── Riel lateral (en celular va abajo de los pedidos) ── */}
        {/* order-2 sin prefijo: en celular el riel también va después de los
            pedidos. Antes el pedido que hay que aceptar quedaba enterrado
            abajo del estado del local, las métricas y la tarjeta de la
            impresora — o sea que el trabajo número uno pedía scrollear. */}
        <aside className="order-2 lg:sticky lg:top-6 space-y-3">
          {business.status === "active" && business.is_open_now && !preLaunch ? (
            <ToggleOpen
              slug={business.slug}
              businessId={business.id}
              isOpen={business.is_open_now}
            />
          ) : null}

          {/* Dos por fila en celular, apiladas en el riel. */}
          {/* "Recaudado hoy" es plata del dueño, ya neta de comisión, y no hace
              falta para tomar ni despachar un pedido: es justo lo que la Axion
              pidió que el empleado no viera. Cuántos pedidos entraron sí lo ve
              —los está atendiendo—, así que con una sola tarjeta ocupa el ancho.
              El número lo trae getBusinessTodayStats con service_role, o sea
              que la base nunca lo va a filtrar: este gate es la única puerta. */}
          <div
            className={
              esDueno
                ? "grid grid-cols-2 lg:grid-cols-1 gap-3"
                : "grid grid-cols-1 gap-3"
            }
          >
            <HeroStat
              label="Pedidos hoy"
              value={String(stats.totalOrders)}
              icon={<ShoppingBag className="size-5" />}
            />
            {esDueno && (
              <HeroStat
                label="Recaudado hoy"
                value={formatARS(stats.payoutToday)}
                icon={<Wallet className="size-5" />}
              />
            )}
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
            <MiniStat label="Activos" value={String(stats.activeCount)} accent />
            <MiniStat label="Entregados" value={String(stats.deliveredCount)} />
          </div>

          <PushToggle label="Avisarme de pedidos nuevos" />

          {/* Va acá y no en Configuración porque depende de que el panel esté
              abierto en la máquina de la impresora: es el mismo lugar donde el
              comercio ya decide cómo se quiere enterar de un pedido. */}
          <ComandaPrinter
            businessId={business.id}
            businessName={business.name}
            orders={activeOrders}
          />
        </aside>

        {/* ── Columna principal: los pedidos ── */}
        <section className="order-1 mb-8 lg:mb-0 lg:mt-0 min-w-0">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-headline-md font-semibold">Pedidos activos</h2>
          <Link
            href={`/admin/${slug}/pedidos`}
            // El padding agranda el área tocable de 20px a 44px y los márgenes
            // negativos lo devuelven a su lugar, así el dedo tiene dónde caer
            // sin que se mueva la fila del encabezado.
            className="text-body-sm text-primary font-semibold flex items-center gap-1 -my-3 py-3 -mr-2 pr-2"
          >
            Ver todos <ChevronRight className="size-4" />
          </Link>
        </div>
        {activeOrders.length === 0 ? (
          <p className="text-body-md text-on-surface-variant bg-surface-container-lowest rounded-2xl p-6 shadow-card text-center">
            Sin pedidos activos por ahora.
          </p>
        ) : (
          <ul className="space-y-3">
            {activeOrders.slice(0, 5).map((o) => (
              <li key={o.id}>
                {/* En escritorio la tarjeta se apoya en un borde en vez de la
                    sombra del celular, y el radio baja: 24px con sombra difusa
                    es lenguaje de app de comida, no de herramienta de trabajo.
                    El hover deja de levantar la tarjeta —mover el layout en una
                    lista larga marea— y marca el borde, que es lo que un panel
                    de escritorio espera. */}
                {/* El borde izquierdo repite el color del estado, igual que en
                    la lista de Pedidos: un idioma, no dos. */}
                <Link
                  href={`/admin/${slug}/pedidos/${o.id}`}
                  className={`block bg-surface-container-lowest rounded-2xl p-4 shadow-card hover:-translate-y-0.5 transition-transform
                             lg:rounded-xl lg:p-5 lg:shadow-none lg:border lg:border-outline-variant/60
                             lg:hover:translate-y-0 lg:hover:border-primary/60 lg:transition-colors border-l-4 lg:border-l-4 ${
                               o.status === "pending_business"
                                 ? "border-l-error lg:border-l-error"
                                 : "border-l-tertiary/60 lg:border-l-tertiary/60"
                             }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <p className="text-body-md font-semibold">
                      Pedido #{orderCode(o.id)}
                      <span className="text-on-surface-variant font-normal">
                        {" "}
                        · {o.customer?.full_name ?? "Cliente"}
                      </span>
                    </p>
                    <StatusBadge
                      status={o.status as string}
                      hasRider={Boolean(o.rider_id)}
                      externalBy={o.external_delivery ? o.external_delivery_by : null}
                    />
                  </div>
                  <p className="text-body-sm text-on-surface-variant">
                    {o.items?.length ?? 0} producto(s) · {minsAgo(o.created_at)}
                    {/* El reloj de los 15 minutos existía sólo dentro del
                        detalle. En la lista se veía "hace 12 min" y nada decía
                        que a los 15 el pedido se cancela solo y el cliente
                        pierde la compra. */}
                    {o.status === "pending_business" && (
                      <>
                        {" · quedan "}
                        <CuentaRegresiva
                          createdAt={o.created_at}
                          minutos={15}
                          isScheduled={Boolean(o.is_scheduled)}
                        />
                      </>
                    )}
                  </p>
                  <p className="text-body-md font-bold text-primary mt-1 mb-3">
                    {formatARS(orderTotalCharged(o))}
                  </p>
                  {/* Progreso del pedido (pendiente → entregado) */}
                  <div className="h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${orderProgress(o.status as string)}%` }}
                    />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        </section>
      </div>
    </div>
  );
}

function NextStepLink({
  href,
  title,
  desc,
}: {
  href: string;
  title: string;
  desc: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center justify-between gap-3 bg-surface-container-low rounded-xl px-4 py-3 hover:bg-surface-container"
      >
        <div>
          <p className="text-body-md font-semibold">{title}</p>
          <p className="text-label-md text-on-surface-variant">{desc}</p>
        </div>
        <ChevronRight className="size-4 text-on-surface-variant shrink-0" />
      </Link>
    </li>
  );
}

function HeroStat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl p-4 shadow-card bg-surface-container-lowest
                    lg:rounded-xl lg:shadow-none lg:border lg:border-outline-variant/60">
      <div className="flex items-start justify-between gap-2 mb-2 lg:mb-1">
        <p className="text-label-md text-on-surface-variant">{label}</p>
        <span className="size-8 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
          {icon}
        </span>
      </div>
      {/* En el riel la cifra baja de tamaño: al lado de la lista de pedidos, un
          número gigante compite con lo que de verdad hay que mirar. */}
      <p className="text-headline-xl lg:text-headline-lg font-black leading-none">
        {value}
      </p>
    </div>
  );
}

function MiniStat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  // El acento es un borde y el número en primario, no un bloque naranja
  // sólido: relleno completo es el lenguaje de los botones del panel ("Abrir
  // comercio") y esta tarjeta no es clickeable.
  return (
    <div
      className={`rounded-2xl p-4 shadow-card flex items-center justify-between gap-2 lg:rounded-xl lg:py-3 lg:shadow-none ${
        accent
          ? "bg-surface-container-lowest border-2 border-primary/50 lg:border"
          : "bg-surface-container-lowest lg:border lg:border-outline-variant/60"
      }`}
    >
      <p className="text-body-sm text-on-surface-variant">{label}</p>
      <p
        className={`text-headline-md font-bold ${accent ? "text-primary" : ""}`}
      >
        {value}
      </p>
    </div>
  );
}

// Progreso del pedido (0-100) según su estado, para la barrita de la card.
const ORDER_PROGRESS: Record<string, number> = {
  pending_business: 15,
  preparing: 40,
  ready_for_pickup: 60,
  awaiting_rider: 70,
  picked_up: 85,
  in_transit: 92,
  delivered: 100,
};
function orderProgress(status: string): number {
  return ORDER_PROGRESS[status] ?? 10;
}

function minsAgo(createdAt: string): string {
  const mins = Math.max(
    0,
    Math.floor((Date.now() - new Date(createdAt).getTime()) / 60_000),
  );
  if (mins < 1) return "recién";
  if (mins < 60) return `hace ${mins} min`;
  const h = Math.floor(mins / 60);
  return `hace ${h} h`;
}

const STATUS_BADGE: Record<string, string> = {
  pending_business: "bg-error-container text-on-error-container",
  preparing: "bg-tertiary-container/40 text-on-tertiary-container",
  ready_for_pickup: "bg-tertiary-container/40 text-on-tertiary-container",
  awaiting_rider: "bg-tertiary-container/40 text-on-tertiary-container",
  picked_up: "bg-tertiary-container/40 text-on-tertiary-container",
  in_transit: "bg-tertiary-container/40 text-on-tertiary-container",
  delivered: "bg-success-container text-on-success-container",
  cancelled: "bg-surface-container-high text-on-surface",
  rejected_by_business: "bg-error-container text-on-error-container",
};

const STATUS_LABEL: Record<string, string> = {
  pending_business: "Pendiente",
  preparing: "Preparando",
  ready_for_pickup: "Listo",
  awaiting_rider: "Buscando rider",
  picked_up: "Retirado",
  in_transit: "En camino",
  delivered: "Entregado",
  cancelled: "Cancelado",
  rejected_by_business: "Rechazado",
};

function StatusBadge({
  status,
  hasRider,
  externalBy,
}: {
  status: string;
  hasRider?: boolean;
  // Con repartidor propio no hay rider que buscar: el pedido salió del pool.
  // Espeja el badge de la lista de pedidos para que el dashboard no diga
  // "Buscando rider" sobre algo que el comercio ya despachó.
  externalBy?: string | null;
}) {
  if (externalBy === "business") {
    return (
      <span className="shrink-0 text-label-md font-semibold px-2 py-0.5 rounded-full bg-tertiary-container/40 text-on-tertiary-container">
        Tu repartidor
      </span>
    );
  }
  if (externalBy === "piki") {
    return (
      <span className="shrink-0 text-label-md font-semibold px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface">
        Entrega externa
      </span>
    );
  }
  const label =
    status === "awaiting_rider" && hasRider
      ? "Rider en camino a retirar"
      : (STATUS_LABEL[status] ?? status);
  return (
    <span
      className={`shrink-0 text-label-md font-semibold px-2 py-0.5 rounded-full ${
        STATUS_BADGE[status] ?? "bg-surface-container-high"
      }`}
    >
      {label}
    </span>
  );
}

function SetupItem({
  done,
  label,
  href,
}: {
  done: boolean;
  label: string;
  href: string;
}) {
  // El ítem entero es el link, no sólo el texto y una flechita de 16px. Antes
  // había dos blancos táctiles distintos —el label y el "Ir →"— y ninguno de
  // los dos llegaba a los 44px, en la lista que el comercio tiene que recorrer
  // para poder vender.
  const contenido = (
    <>
      <span
        className={`size-6 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
          done
            ? "bg-success-container text-on-success-container"
            : "border-2 border-outline-variant/60"
        }`}
      >
        {done ? "✓" : ""}
      </span>
      <span
        className={
          done
            ? "flex-1 min-w-0 text-body-sm text-on-surface-variant line-through"
            : "flex-1 min-w-0 text-body-sm text-on-surface font-medium"
        }
      >
        {label}
      </span>
      {!done && (
        <span className="text-label-md font-semibold text-primary shrink-0">
          Ir →
        </span>
      )}
    </>
  );

  return (
    <li>
      {done ? (
        <div className="flex items-center gap-3 min-h-11">{contenido}</div>
      ) : (
        <Link
          href={href}
          className="flex items-center gap-3 min-h-11 -mx-2 px-2 rounded-lg hover:bg-surface-container transition-colors piki-pressable"
        >
          {contenido}
        </Link>
      )}
    </li>
  );
}
