import type { Metadata } from "next";
import { LegalShell } from "../../_components/legal-shell";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description:
    "Términos y condiciones de uso de la plataforma Piki. Reglas claras para clientes, comercios y repartidores.",
};

export default function TerminosPage() {
  return (
    <LegalShell
      title="Términos y condiciones"
      updatedAt="13 de mayo de 2026"
    >
      <p>
        Estos términos regulan el uso de <strong>Piki</strong> (la
        &ldquo;plataforma&rdquo;), operada desde Oberá, Provincia de Misiones,
        Argentina. Al crear una cuenta o usar la plataforma, aceptás estos
        términos.
      </p>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        1. Aceptación
      </h2>
      <p>
        Si no estás de acuerdo con estos términos, no uses Piki. Al registrarte
        confirmás que los leíste y los aceptás.
      </p>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        2. Cuentas
      </h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>Tenés que tener al menos <strong>18 años</strong>.</li>
        <li>
          Una persona, una cuenta. No se permite tener cuentas duplicadas.
        </li>
        <li>
          La cuenta es personal e intransferible. No la vendas, no la prestes,
          no la regales.
        </li>
        <li>
          Sos responsable de los pedidos hechos desde tu cuenta. Cuidá tu
          contraseña.
        </li>
      </ul>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        3. Roles y obligaciones
      </h2>
      <p>
        En Piki hay tres tipos de usuario:
      </p>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Clientes:</strong> usan la app para pedir. Deben dar datos
          verídicos, pagar lo pedido y recibir el pedido en la dirección
          indicada.
        </li>
        <li>
          <strong>Comercios:</strong> publican su catálogo, preparan los
          pedidos y son responsables de la calidad, cantidad, manipulación e
          información de sus productos.
        </li>
        <li>
          <strong>Repartidores (riders):</strong> son trabajadores
          independientes que aceptan entregas según su disponibilidad. Son
          responsables de retirar el pedido del comercio, llevarlo en buenas
          condiciones y entregarlo al cliente.
        </li>
      </ul>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        4. Cómo funcionan los pedidos
      </h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          Cuando confirmás un pedido, queda en estado pendiente hasta que el
          comercio lo acepte.
        </li>
        <li>
          <strong>Podés cancelar sin cargo</strong> antes de que el comercio
          acepte el pedido. Una vez aceptado, ya no se puede cancelar desde la
          app: si tenés un problema, escribinos a soporte.
        </li>
        <li>
          Si el comercio no acepta el pedido en <strong>15 minutos</strong>, se
          cancela automáticamente y no se te cobra. Los pedidos ya abonados no
          se cancelan solos: quedan en revisión para no retener el dinero sin
          resolver.
        </li>
      </ul>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        5. Pagos
      </h2>
      <p>
        Piki acepta <strong>Mercado Pago</strong> y <strong>efectivo</strong>.
        Cada comercio decide si habilita el pago en efectivo; Mercado Pago está
        siempre disponible.
      </p>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          El cliente puede pagar <strong>con Mercado Pago</strong> (online,
          antes de que el pedido sea preparado) o <strong>en efectivo</strong>{" "}
          contra entrega, si el comercio acepta ese medio.
        </li>
        <li>
          En los pagos con Mercado Pago el monto se acredita automáticamente
          en la cuenta del comercio, descontada la comisión de Piki (vía{" "}
          <em>marketplace fee</em>). Para recibir pagos, el comercio debe
          conectar su cuenta de MP desde{" "}
          <strong>Configuración → Pagos</strong>.
        </li>
        <li>
          En los pagos en efectivo el comercio cobra el importe completo del
          pedido y queda debiendo la comisión a Piki. Esa comisión se
          compensa automáticamente descontándola de los pagos con Mercado
          Pago posteriores del mismo comercio, y el comercio puede consultar
          su saldo en todo momento desde <strong>Panel → Ingresos</strong>.
          Piki podrá suspender la disponibilidad del pago en efectivo para un
          comercio cuyo saldo pendiente supere el límite vigente, hasta que
          sea regularizado; el resto de los medios de pago sigue disponible.
        </li>
        <li>
          Piki aplica un <strong>cargo de servicio del 10%</strong> sobre el
          subtotal, a cargo del cliente y por el uso de la plataforma, en
          ambos medios de pago.
        </li>
        <li>
          El <strong>costo de envío</strong> lo abona el cliente y corresponde
          a quien realiza la entrega. En los pagos con Mercado Pago se cobra
          junto con el resto del pedido y Piki lo transfiere a quien entregó;
          en los pagos en efectivo, quien entrega lo retiene del importe que
          cobra en la puerta.
        </li>
        <li>
          Cuando no haya riders disponibles, el comercio puede realizar la
          entrega con su propio repartidor. Piki le reembolsa el importe que le
          cobre ese repartidor, informado al despachar la entrega. La comisión
          de Piki sobre el subtotal se aplica igual que en cualquier otro
          pedido.
        </li>
      </ul>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        6. Tarifas
      </h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          El <strong>cliente</strong> paga el subtotal de los productos más el
          costo de envío, más un cargo de servicio del 10% sobre el subtotal.
        </li>
        <li>
          El <strong>rider</strong> percibe el costo de envío por cada entrega
          que realiza: lo retiene del importe que cobra en la puerta cuando el
          pedido es en efectivo, o Piki se lo transfiere cuando el pedido se
          pagó con Mercado Pago. No abona comisión a Piki.
        </li>
        <li>
          Las comisiones que <strong>Mercado Pago</strong> cobra por procesar
          cada cobro son a cargo del comercio, en su carácter de vendedor y
          según el plan que tenga contratado con Mercado Pago — del mismo modo
          que en cualquier venta con tarjeta realizada por fuera de Piki. Son
          independientes de la comisión de Piki y Piki no las percibe.
        </li>
        <li>
          Piki cobra al <strong>comercio</strong> una comisión sobre el
          subtotal de los productos de cada pedido entregado (el subtotal no
          incluye el costo de envío ni descuentos de cupones aplicados):
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>
              <strong>Comisión del 10%, congelada</strong> durante los primeros
              3 meses contados desde la <em>activación</em> de la cuenta del
              comercio (fecha en la que Piki aprueba la solicitud y el comercio
              pasa a estado activo). Durante ese período la comisión no se
              modifica bajo ninguna circunstancia.
            </li>
            <li>
              A partir del cuarto mes continúa aplicándose la{" "}
              <strong>comisión estándar vigente</strong>, que a la fecha es
              también del <strong>10%</strong>. Piki no tiene previstos aumentos.
              Si en algún momento la comisión aumentara, Piki lo comunicará al
              comercio por email con un aviso previo mínimo de{" "}
              <strong>30 días</strong>.
            </li>
          </ul>
        </li>
      </ul>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        7. Responsabilidades
      </h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          La <strong>calidad de los productos</strong> (frescura, vencimiento,
          temperatura, descripción) es responsabilidad exclusiva del comercio.
        </li>
        <li>
          La <strong>calidad de la entrega</strong> (estado del paquete al
          llegar, tiempo razonable, trato) es responsabilidad del rider.
        </li>
        <li>
          <strong>Piki es un intermediario tecnológico.</strong> No produce,
          almacena ni transporta los productos. No respondemos por la calidad
          de los productos ni por demoras imputables al comercio o al rider,
          aunque hacemos lo posible por mediar en caso de conflicto.
        </li>
        <li>
          <strong>Cambios y devoluciones.</strong> Cada comercio define su
          propia política de cambios y devoluciones, que se muestra en su
          perfil dentro de la app. Los cambios y devoluciones se coordinan{" "}
          <strong>directamente entre el cliente y el comercio</strong> (por
          ejemplo, a través del chat del pedido). Piki facilita el contacto pero
          no procesa la devolución ni el reintegro. Esto no afecta los derechos
          que la normativa de defensa del consumidor le reconoce al cliente
          frente al comercio vendedor.
        </li>
      </ul>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        8. Conducta y suspensión de cuentas
      </h2>
      <p>
        Podemos suspender o cancelar cuentas en casos como:
      </p>
      <ul className="list-disc pl-5 space-y-2">
        <li>Rating sostenidamente bajo.</li>
        <li>
          Rechazo masivo de pedidos sin justificación (en el caso de comercios
          y riders).
        </li>
        <li>Fraude, datos falsos o uso indebido de la plataforma.</li>
        <li>Maltrato hacia otros usuarios u operadores de soporte.</li>
        <li>Incumplimientos graves o reiterados de estos términos.</li>
      </ul>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        9. Datos personales
      </h2>
      <p>
        El tratamiento de tus datos se rige por nuestra{" "}
        <a
          href="/legales/privacidad"
          className="text-primary underline font-semibold"
        >
          Política de privacidad
        </a>
        .
      </p>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        10. Cambios en estos términos
      </h2>
      <p>
        Si modificamos estos términos, te lo avisamos por email antes de que
        entren en vigencia. Si seguís usando Piki después de la notificación,
        se entiende que aceptás los nuevos términos.
      </p>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        11. Jurisdicción
      </h2>
      <p>
        Cualquier controversia se resuelve ante los{" "}
        <strong>Tribunales Ordinarios de la ciudad de Oberá, Provincia de
        Misiones, República Argentina</strong>.
      </p>
    </LegalShell>
  );
}
