import { notFound } from "next/navigation";
import {
  getMyBusinessBySlug,
  getPlatformRules,
  getRolEnComercio,
  stepLabel,
  tarifaDeEnvio,
} from "@/lib/owner-queries";
import { formatARS, MP_SERVICE_FEE_RATE } from "@/lib/utils";
import { comisionEfectiva } from "@/lib/commission";

/**
 * Cómo funciona Piki, para el comercio.
 *
 * El modelo de plata cambió (la comisión pasó del rider al comercio, el envío
 * pasó a ser de Piki) y hasta acá cada regla se explicaba sólo en el lugar
 * donde aparecía: un renglón en el detalle del pedido, otro en la tarjeta de
 * saldo. Nadie tenía dónde leer el conjunto. Esta página es ese lugar.
 *
 * Los números salen de la base, no del texto: la comisión es la que tiene
 * ESTE comercio, no un promedio que puede quedar desactualizado el día que a
 * alguien se le extienda la bonificación.
 */
export default async function BusinessHelpPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const [business, rules] = await Promise.all([
    getMyBusinessBySlug(slug),
    getPlatformRules(),
  ]);
  if (!business) notFound();

  // Esta pantalla es de las tres que le quedan al empleado en el celular, así
  // que no la puede cerrar soloDueno(). Pero la mitad de lo que explica es la
  // plata del dueño —arranca con "una comisión de X% sobre el subtotal", y ese
  // X es el porcentaje NEGOCIADO de este comercio, no un promedio público— así
  // que esos bloques se muestran sólo a quien le corresponde. Lo operativo
  // (cómo se despacha, los tiempos, cuánto sale el envío) queda para todos:
  // es lo que el mostrador le contesta al cliente.
  const esDueno = (await getRolEnComercio(business.id)) !== "staff";

  // Acá se muestra sólo lo que paga HOY. No se dice hasta cuándo dura la
  // bonificación ni a cuánto sube después: la fecha existe en la base, pero
  // anunciar el salto sería comprometer un precio futuro que todavía no está
  // decidido. Las fechas sí se muestran en Ingresos, que es donde el comercio
  // va a mirar su plata.
  const { rate } = comisionEfectiva(business);

  // Ejemplo con números redondos: es mucho más fácil seguir una cuenta que
  // una fórmula, y así el comercio puede comparar contra su propio pedido.
  const ej = { subtotal: 10000, envio: 3000 };
  const ejComision = Math.round((ej.subtotal * rate) / 100);
  const ejCargo = Math.round(ej.subtotal * MP_SERVICE_FEE_RATE);
  const ejPayout = ej.subtotal - ejComision;

  return (
    <div className="px-4 md:px-8 py-6 max-w-2xl mx-auto pb-24 md:pb-6">
      <div className="mb-6">
        <h1 className="text-headline-lg font-bold">Cómo funciona Piki</h1>
        <p className="text-body-sm text-on-surface-variant">
          Todo lo que necesitás saber para operar tu local
        </p>
      </div>

      {esDueno && (
      <Block title="Poner tu local en marcha">
        <p>
          En el inicio del panel tenés un checklist con lo que te falta. Son
          cuatro cosas, y hasta que estén no podés vender:
        </p>
        <p className="mt-3">
          <Strong>Conectar Mercado Pago.</Strong> Se hace desde{" "}
          <Strong>Configuración</Strong>, con tu propia cuenta. Cuando entra un
          pedido pago, la plata va directo a tu cuenta con la comisión ya
          descontada: no pasa por nosotros. Si todavía no tenés cuenta propia,
          cobramos nosotros por vos y te liquidamos aparte hasta que la
          conectes.
        </p>
        <p className="mt-2">
          <Strong>Cargar tu menú.</Strong> Necesitás por lo menos un producto.
          Hasta que cargues alguno figurás como{" "}
          <Strong>&ldquo;Próximamente&rdquo;</Strong> y no te entran pedidos.
          Lo hacés desde <Strong>Menú</Strong>: foto, precio y las opciones de
          cada producto.
        </p>
        <p className="mt-2">
          <Strong>Configurar tus horarios.</Strong> Marcás qué días abrís y en
          qué franja. Con eso la app te pone abierto o cerrado sola, sin que
          tengas que acordarte de nada. Si no los cargás, podés aparecer
          abierto con el local cerrado y recibir pedidos que no vas a poder
          hacer.
        </p>
        <p className="mt-2">
          <Strong>Subir una foto de portada.</Strong> Es lo primero que ve el
          cliente cuando entra a tu local.
        </p>
      </Block>
      )}

      <Block title="Ajustes del día a día">
        <p>
          El botón <Strong>Abierto / Cerrado</Strong> del inicio corta o
          reanuda los pedidos en el momento, sin tocar tus horarios. Es para
          cuando cerrás un rato, se te complicó la cocina o te quedaste sin
          stock.
        </p>
        {/* El botón de arriba lo usa el mostrador. Configuración no: al
            empleado la pantalla lo rebota, así que enumerarle lo que hay
            adentro es mandarlo a una puerta cerrada. */}
        {esDueno && (
        <>
        <p className="mt-2">
          En <Strong>Configuración</Strong> tenés además:
        </p>
        <ul className="list-disc pl-5 space-y-1 mt-1">
          <li>
            <Strong>Tiempo de preparación</Strong> — es la demora que le
            mostramos al cliente. Poné el número real: de ahí sale lo que
            espera.
          </li>
          <li>
            <Strong>Pedido mínimo</Strong> — por debajo de ese monto no te
            pueden hacer un pedido.
          </li>
          <li>
            <Strong>Radio máximo de entrega</Strong> — si lo dejás vacío
            entregás en toda la zona de Piki.
          </li>
          <li>
            <Strong>Efectivo sí o no</Strong> — Mercado Pago siempre está
            activo; vos elegís si además aceptás efectivo.
          </li>
          <li>
            <Strong>Pedidos programados</Strong> — si querés que te puedan
            encargar para más tarde.
          </li>
          <li>
            <Strong>Política de cambios y devoluciones</Strong> — la ve el
            cliente en tu local.
          </li>
        </ul>
        </>
        )}
      </Block>

      {esDueno && (
      <Block title="Lo que te cobra Piki">
        <p>
          Una comisión de <Strong>{rate}%</Strong> sobre el subtotal de cada
          pedido — sólo sobre la mercadería, no sobre el envío.
        </p>
      </Block>
      )}

      {esDueno && (
      <Block title="Cómo cobrás cada pedido">
        <p className="font-semibold text-on-surface">Con Mercado Pago</p>
        <p>
          El cliente paga todo online. La plata se divide sola: a vos te llega
          el subtotal menos la comisión, directo a tu cuenta de Mercado Pago.
          No queda nada pendiente.
        </p>
        <Example>
          <Line label="Subtotal" value={formatARS(ej.subtotal)} />
          <Line
            label={`Comisión Piki (${rate}%)`}
            value={`− ${formatARS(ejComision)}`}
          />
          <Line label="Te llega" value={formatARS(ejPayout)} strong />
        </Example>

        <p className="font-semibold text-on-surface mt-4">En efectivo</p>
        <p>
          El repartidor cobra el total en la puerta, se queda con el envío y te
          deja el resto cuando pasa por el local. Como en ese resto viene
          incluida la parte que le corresponde a Piki, eso te queda como saldo
          pendiente. No tenés que transferir nada: se descuenta solo del
          próximo pedido que entre por Mercado Pago.
        </p>
        <Example>
          <Line
            label="El repartidor te deja"
            value={formatARS(ej.subtotal + ejCargo)}
          />
          <Line label="Tuyo" value={formatARS(ejPayout)} strong />
          <Line
            label="De Piki (comisión + cargo)"
            value={formatARS(ejComision + ejCargo)}
          />
        </Example>
      </Block>
      )}

      {esDueno && (
      <Block title="Tu saldo con Piki">
        <p>
          Lo ves en <Strong>Ingresos</Strong>. Si dice &ldquo;pendiente de
          descontar&rdquo; es lo que juntaste de pedidos en efectivo, y baja
          solo con cada pedido de Mercado Pago.
        </p>
        <p className="mt-2">
          Si pasa de <Strong>{formatARS(rules.debtThreshold)}</Strong> dejás de
          recibir pedidos en efectivo hasta que baje. Los de Mercado Pago siguen
          normal, y con cada uno el saldo baja hasta destrabarse solo.
        </p>
        <p className="mt-2">
          También puede dar a favor tuyo: pasa cuando entregaste con tu propio
          repartidor y adelantaste ese pago, o cuando un cupón superó lo que
          nos correspondía. Ese crédito se consume contra lo que debas después.
        </p>
      </Block>
      )}

      <Block title="El envío">
        <p>
          {/* El mínimo, no la base: con base 3.000 y piso 3.500 nadie paga
              nunca 3.000, y esta guía es lo que el comercio le repite al
              cliente cuando pregunta cuánto sale el envío. */}
          Arranca en{" "}
          <Strong>{formatARS(tarifaDeEnvio(rules, 0))}</Strong> hasta{" "}
          {rules.deliveryBaseRadiusKm} km y suma{" "}
          <Strong>{formatARS(rules.deliveryPerStep)}</Strong> por cada{" "}
          {stepLabel(rules.deliveryStepKm)}. Lo cobra Piki y se le paga a quien
          entrega, así que no entra ni en tu comisión ni en tu liquidación.
        </p>
        {rules.deliveryFarThresholdKm !== null &&
          rules.deliveryPerStepFar !== null && (
            <p className="mt-2">
              Pasando los {rules.deliveryFarThresholdKm} km el escalón sube a{" "}
              <Strong>{formatARS(rules.deliveryPerStepFar)}</Strong> por cada{" "}
              {stepLabel(rules.deliveryStepKm)}. Una entrega lejos se paga la
              ida y la vuelta, y a la tarifa de siempre no había repartidor que
              la tomara: el pedido quedaba trabado después de que vos ya lo
              habías aceptado.
            </p>
          )}
      </Block>

      <Block title="Quién entrega y qué tenés que hacer">
        <p>
          Según quién lleve el pedido cambia quién marca los estados y por
          dónde pasa la plata. Son tres casos.
        </p>

        <p className="font-semibold text-on-surface mt-4">
          Un rider de Piki
        </p>
        <p>
          Vos solo marcás <Strong>&ldquo;Listo para retirar&rdquo;</Strong>. De
          ahí en adelante lo maneja él desde su celular: avisa cuando lo retira,
          cuando sale y cuando entrega. No toques nada más.
        </p>
        <p className="mt-2">
          En efectivo cobra el total al cliente, se queda con el envío y te deja
          el resto al pasar por el local. Por Mercado Pago no maneja plata: ya
          cobraste por el split.
        </p>

        <p className="font-semibold text-on-surface mt-4">
          Un repartidor externo que conseguimos nosotros
        </p>
        <p>
          Pasa cuando no hay riders disponibles. Vos no tenés botones en ese
          pedido: lo coordinamos y lo cerramos nosotros. Te avisamos cuando
          pasan a retirar.
        </p>
        <p className="mt-2">
          <Strong>En efectivo te paga en el momento de retirar</Strong>, para no
          volver después. En el pedido te decimos el monto exacto que tiene que
          dejarte. Después él le cobra el total al cliente y la diferencia es su
          envío: <Strong>no le pongas plata vos</Strong>. Por Mercado Pago no
          hay efectivo de por medio y no cambia nada para vos.
        </p>

        <p className="font-semibold text-on-surface mt-4">
          Tu propio repartidor
        </p>
        <p>
          Si no aparece ningún rider de Piki, en el pedido tenés el botón{" "}
          <Strong>&ldquo;Mando mi repartidor&rdquo;</Strong>. Apenas lo usás, el
          pedido sale del pool y ningún rider nuestro lo va a tomar. Los estados
          los marcás vos: cuando sale y cuando entrega.
        </p>
        <p className="mt-2">
          Acá el flujo es al revés: tu repartidor cobra el total al cliente y
          vos le pagás lo suyo. Cargá cuánto te cobra, porque{" "}
          <Strong>eso es lo que te reintegramos</Strong>. Si al final te cobró
          otra cosa, lo podés corregir desde el mismo pedido, incluso después de
          entregarlo. Si lo dejás vacío contamos $0 y el envío que cobraste te
          queda como deuda.
        </p>
      </Block>

      <Block title="Tiempos y cancelaciones">
        <p>
          Tenés <Strong>15 minutos</Strong> para aceptar un pedido nuevo.
          Pasado ese tiempo se cancela solo y, si el cliente había pagado por
          Mercado Pago, le devolvemos la plata automáticamente. Te avisamos
          cuando pasa.
        </p>
        <p className="mt-2">
          Si ya lo aceptaste y vas a tardar más de lo previsto, usá{" "}
          <Strong>&ldquo;Vas a tardar más&rdquo;</Strong> en el pedido: le
          avisamos al cliente en vez de dejarlo esperando.
        </p>
        <p className="mt-2">
          Si rechazás un pedido, escribí el motivo. El cliente lo ve, y es la
          diferencia entre entender qué pasó y pensar que la app falló.
        </p>
      </Block>

      <Block title="¿Algo no cierra?">
        <p>
          Escribinos por soporte desde tu perfil y lo miramos. Si es un número
          que no te cuadra, mandanos el número de pedido.
        </p>
      </Block>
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

function Example({ children }: { children: React.ReactNode }) {
  return (
    <dl className="mt-3 bg-surface-container-low rounded-xl px-4 py-3 space-y-1">
      {children}
    </dl>
  );
}

function Line({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4 text-body-sm">
      <dt className={strong ? "font-bold text-on-surface" : ""}>{label}</dt>
      <dd
        className={`tabular-nums shrink-0 ${
          strong ? "font-bold text-primary" : ""
        }`}
      >
        {value}
      </dd>
    </div>
  );
}
