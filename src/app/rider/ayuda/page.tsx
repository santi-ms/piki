import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "@/components/icons";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";
import { getMyRider, getMyRiderBalance } from "@/lib/rider-queries";
import { getPlatformRules, stepLabel, tarifaDeEnvio } from "@/lib/owner-queries";
import { formatARS } from "@/lib/utils";

/**
 * Cómo funciona Piki, para el rider.
 *
 * Con el modelo nuevo el rider dejó de manejar comisión y dejó de cobrar el
 * envío en la puerta cuando el pedido es de Mercado Pago. Las dos cosas se
 * explicaban sólo dentro de un pedido abierto, así que quien todavía no tomó
 * ninguno no tenía dónde enterarse. Acá está el conjunto.
 */
export default async function RiderHelpPage() {
  const { user, role } = await getCurrentUserWithRole();
  if (!user) redirect("/iniciar-sesion?next=/rider/ayuda");
  if (role && role !== "rider" && role !== "admin") redirect("/inicio");

  const rider = await getMyRider();
  const hasLegacyDebt = rider
    ? (await getMyRiderBalance(rider.id)).balance > 0
    : false;
  // La escala del envío sale de la base y no escrita acá: cuando cambió el
  // radio de 1 km a 3 km, esta guía siguió prometiendo la escala vieja y con
  // ejemplos que ya no daban.
  const rules = await getPlatformRules();
  // Ejemplos apenas por encima y por debajo del radio, para que se entienda
  // dónde empieza a sumar. Salen de la misma escala, así que no se despegan.
  // Por tarifaDeEnvio y no a mano: `base + perKm` se saltaba el escalonado, el
  // redondeo a 50 y ahora el piso, así que el rider leía un número que no era
  // el que iba a cobrar.
  const ejCorto = tarifaDeEnvio(rules, rules.deliveryBaseRadiusKm);
  const ejLargo = tarifaDeEnvio(rules, rules.deliveryBaseRadiusKm + 1);

  return (
    <div className="px-4 md:px-8 py-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/rider"
          className="size-10 rounded-full bg-surface-container-low flex items-center justify-center"
          aria-label="Volver"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-headline-lg font-bold">Cómo funciona</h1>
          <p className="text-body-sm text-on-surface-variant">
            Lo que cobrás y cómo es cada entrega
          </p>
        </div>
      </div>

      <section className="bg-primary text-on-primary rounded-2xl p-5 shadow-card mb-4">
        <p className="text-headline-md font-bold mb-1">
          Cobrás el envío, y nada más.
        </p>
        <p className="text-body-sm opacity-90">
          La comisión y el cargo de servicio son cosa del comercio con Piki. Vos
          no los manejás, no los cobrás y no los debés.
        </p>
      </section>

      <Block title="Pedidos en efectivo">
        {/* Sin "volvés al comercio": las empresas de mandados adelantan la
            parte del comercio al retirar y cobran todo al entregar. Los dos
            estilos terminan en el mismo número. */}
        <ol className="list-decimal pl-5 space-y-1.5">
          <li>
            La parte del comercio se la podés adelantar al retirar el pedido,
            o llevársela después de entregar.
          </li>
          <li>Le cobrás el total al cliente cuando le entregás.</li>
          <li>Te quedás con tu envío.</li>
        </ol>
        <p className="mt-2">
          El monto exacto de cada paso te lo muestra la pantalla del pedido, y
          es el mismo número que ve el comercio en la suya. Si no coinciden,
          avisanos: es un error nuestro, no una discusión de mostrador.
        </p>
        <p className="mt-2">
          Si el cliente usó un cupón vas a cobrar menos, pero tu envío va
          completo igual — el descuento lo pone Piki, no vos.
        </p>
      </Block>

      <Block title="Pedidos con Mercado Pago">
        <p>
          El cliente ya pagó todo online, envío incluido.{" "}
          <Strong>No le cobres nada en la puerta.</Strong>
        </p>
        <p className="mt-2">
          Esa plata la cobramos nosotros, así que el envío te lo{" "}
          <Strong>transferimos por separado</Strong>. Lo ves acumulado en{" "}
          <Strong>Mis ganancias</Strong>, en el bloque &ldquo;Piki te
          debe&rdquo;, junto con cada transferencia que ya te hicimos.
        </p>
        <p className="mt-2">
          La transferencia sale <Strong>dentro de las 24 a 48 horas</Strong> de
          la entrega, sin que tengas que pedirla. Si pasaron las 48 horas y no
          te llegó, escribinos por soporte.
        </p>
        <p className="mt-2">
          En la lista de pedidos disponibles cada uno te dice de qué tipo es
          antes de que lo tomes, así sabés si vas a manejar efectivo o no.
        </p>
      </Block>

      <Block title="Cuánto se paga el envío">
        <p>
          <Strong>{formatARS(rules.deliveryBase)}</Strong> hasta{" "}
          {rules.deliveryBaseRadiusKm} km, y{" "}
          <Strong>{formatARS(rules.deliveryPerStep)}</Strong> más por cada{" "}
          {stepLabel(rules.deliveryStepKm)}. Así, un viaje de{" "}
          {rules.deliveryBaseRadiusKm} km paga {formatARS(ejCorto)} y uno de{" "}
          {rules.deliveryBaseRadiusKm + 1} km paga {formatARS(ejLargo)}.
        </p>
        {rules.deliveryFarThresholdKm !== null &&
          rules.deliveryPerStepFar !== null && (
            <p className="mt-2">
              Pasando los {rules.deliveryFarThresholdKm} km el escalón sube a{" "}
              <Strong>{formatARS(rules.deliveryPerStepFar)}</Strong> por cada{" "}
              {stepLabel(rules.deliveryStepKm)}. Es porque el viaje largo te
              paga la ida pero lo hacés ida y vuelta, y te deja un rato afuera
              sin poder encadenar otro pedido.
            </p>
          )}
        <p className="mt-2">
          El monto de cada pedido lo ves antes de tomarlo, con la distancia al
          lado.
        </p>
      </Block>

      <Block title="El recorrido de un pedido">
        <ol className="list-decimal pl-5 space-y-1.5">
          <li>
            Lo tomás del listado. Podés tomarlo mientras el comercio todavía
            está cocinando, así vas llegando.
          </li>
          <li>
            Marcá <Strong>&ldquo;Llegué al comercio&rdquo;</Strong>: les avisa
            que estás en la puerta.
          </li>
          <li>
            <Strong>&ldquo;Retiré el pedido&rdquo;</Strong> cuando te lo dan, y{" "}
            <Strong>&ldquo;Salí&rdquo;</Strong> cuando arrancás. Cada paso le
            avisa al cliente.
          </li>
          <li>
            <Strong>&ldquo;Entregado&rdquo;</Strong> al final. Es el paso que
            cierra el pedido: hasta que no lo marcás, para nosotros sigue
            abierto. Si es de Mercado Pago, recién ahí se suma el envío a lo
            que te tenemos que transferir.
          </li>
        </ol>
      </Block>

      <Block title="Si no podés seguir">
        <p>
          Devolvé el pedido desde su pantalla. Vuelve al listado para que lo
          tome otro, y le avisamos al comercio y al cliente. Es preferible eso
          mil veces antes que un pedido que se queda en la calle.
        </p>
      </Block>

      <Block title="Notificaciones">
        <p>
          Activá los avisos desde el botón de la pantalla principal. Si no, los
          pedidos nuevos te aparecen sólo cuando abrís la app y se los lleva
          otro.
        </p>
        <p className="mt-2">
          Acordate de ponerte <Strong>en línea</Strong> cuando arrancás el
          turno. Si la app queda cerrada mucho rato te pasamos a desconectado
          solo.
        </p>
      </Block>

      {/* Sólo para los que arrastran deuda del modelo viejo. Al resto —que ya
          son la mayoría y van a ser todos— explicarle un sistema que nunca
          conoció es ruido que compite con lo que sí le sirve. */}
      {hasLegacyDebt && (
        <Block title="Tu saldo del sistema anterior">
          <p>
            Antes la comisión de los pedidos en efectivo la depositaba el
            rider. Eso cambió: ahora la paga el comercio. Lo que te quedó de esa
            época lo ves en <Strong>Mis ganancias</Strong>,{" "}
            <Strong>ya no crece</Strong> con los pedidos nuevos, y lo arreglamos
            por soporte.
          </p>
        </Block>
      )}
    </div>
  );
}

function Block({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
      <h2 className="text-body-md font-bold text-on-surface mb-2">{title}</h2>
      <div className="text-body-sm text-on-surface-variant">{children}</div>
    </section>
  );
}

function Strong({ children }: { children: React.ReactNode }) {
  return <strong className="text-on-surface font-bold">{children}</strong>;
}
