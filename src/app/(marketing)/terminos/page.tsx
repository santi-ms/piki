import type { Metadata } from "next";
import { LegalShell } from "../_components/legal-shell";

export const metadata: Metadata = {
  title: "Términos y condiciones · Piki",
  description: "Términos de uso de Piki.",
};

export default function TerminosPage() {
  return (
    <LegalShell title="Términos y condiciones" updatedAt="11 de mayo de 2026">
      <p>
        Estos términos regulan el uso de la plataforma <strong>Piki</strong> (en
        adelante &ldquo;la plataforma&rdquo;), operada en Oberá, Misiones,
        Argentina. Al crear una cuenta o realizar pedidos, aceptás estos
        términos.
      </p>

      <h2 className="text-headline-md font-bold mt-8 mb-2">1. La plataforma</h2>
      <p>
        Piki conecta clientes con comercios locales y repartidores
        independientes. Piki no produce, almacena ni transporta los productos:
        actúa como intermediario tecnológico.
      </p>

      <h2 className="text-headline-md font-bold mt-8 mb-2">2. Cuentas</h2>
      <p>
        Para usar la plataforma necesitás crear una cuenta con datos verídicos.
        Sos responsable de mantener la confidencialidad de tu contraseña. Piki
        puede suspender cuentas que infrinjan estos términos.
      </p>

      <h2 className="text-headline-md font-bold mt-8 mb-2">3. Pedidos y pagos</h2>
      <p>
        Al confirmar un pedido aceptás pagar el total mostrado (productos +
        envío + propinas si elegís dejarlas). Los métodos de pago disponibles se
        muestran al momento del checkout. En caso de pago en efectivo, el rider
        puede solicitarte el cambio exacto.
      </p>

      <h2 className="text-headline-md font-bold mt-8 mb-2">
        4. Cancelaciones y reembolsos
      </h2>
      <p>
        Podés cancelar un pedido siempre que aún no haya sido aceptado por el
        comercio. Una vez aceptado, las cancelaciones pueden generar un cargo.
        Para reclamos contactanos a soporte.
      </p>

      <h2 className="text-headline-md font-bold mt-8 mb-2">
        5. Responsabilidades del comercio
      </h2>
      <p>
        Los comercios son responsables de la calidad, vencimiento, manipulación
        e información de sus productos. Piki puede suspender comercios con
        quejas reiteradas.
      </p>

      <h2 className="text-headline-md font-bold mt-8 mb-2">
        6. Responsabilidades del repartidor
      </h2>
      <p>
        Los repartidores son trabajadores independientes que aceptan entregas
        bajo su propia disponibilidad. Deben respetar las normas de tránsito y
        las reglas de la plataforma.
      </p>

      <h2 className="text-headline-md font-bold mt-8 mb-2">7. Datos personales</h2>
      <p>
        El tratamiento de tus datos se rige por nuestra{" "}
        <a href="/privacidad" className="text-primary underline">
          Política de privacidad
        </a>
        .
      </p>

      <h2 className="text-headline-md font-bold mt-8 mb-2">8. Cambios</h2>
      <p>
        Podemos actualizar estos términos. Te avisaremos por email o dentro de
        la plataforma cuando haya cambios relevantes.
      </p>

      <p className="text-on-surface-variant text-body-sm mt-8 italic">
        Documento de muestra para MVP. Antes de operar comercialmente, revisar
        con asesoría legal.
      </p>
    </LegalShell>
  );
}
