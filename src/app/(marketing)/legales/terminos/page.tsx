import type { Metadata } from "next";
import { LegalShell } from "../../_components/legal-shell";

export const metadata: Metadata = {
  title: "Términos y condiciones · Piki",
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
          Si el comercio no acepta el pedido en <strong>10 minutos</strong>, se
          cancela automáticamente y no se te cobra.
        </li>
      </ul>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        5. Pagos
      </h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Efectivo:</strong> se paga directamente al rider o al
          comercio al recibir el pedido. Piki no toma parte de esa transacción.
        </li>
        <li>
          <strong>Mercado Pago:</strong> próximamente disponible para pagar
          online.
        </li>
      </ul>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        6. Tarifas
      </h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          El <strong>cliente</strong> paga el subtotal de los productos + el
          costo de envío.
        </li>
        <li>
          El <strong>rider</strong> cobra el costo de envío por cada entrega
          que realiza.
        </li>
        <li>
          Piki cobra al <strong>comercio</strong> una comisión sobre el
          subtotal de cada pedido entregado:
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>
              <strong>Comisión bonificada del 8%</strong> durante los
              primeros 3 meses contados desde la activación de la cuenta
              del comercio (fecha en la que pasa a estado <em>activo</em>).
            </li>
            <li>
              <strong>Comisión estándar del 15%</strong> a partir del
              cuarto mes.
            </li>
            <li>
              La comisión puede modificarse con un aviso previo mínimo
              de 30 días al comercio.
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
