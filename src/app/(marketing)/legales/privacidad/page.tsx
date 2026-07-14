import type { Metadata } from "next";
import { LegalShell } from "../../_components/legal-shell";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description:
    "Cómo recolectamos, usamos y compartimos tus datos en Piki. Cumple con la Ley 25.326 de Argentina.",
};

export default function PrivacidadPage() {
  return (
    <LegalShell
      title="Política de privacidad"
      updatedAt="13 de mayo de 2026"
    >
      <p>
        En Piki cuidamos tus datos como nos gustaría que cuiden los nuestros.
        Esta política te cuenta —en castellano claro, sin letra chica— qué
        datos recolectamos, para qué los usamos y con quién los compartimos.
      </p>
      <p>
        Operamos bajo la <strong>Ley 25.326 de Protección de Datos
        Personales</strong> (Habeas Data) de la República Argentina. El
        responsable del tratamiento es <strong>Piki</strong>, con domicilio en
        Oberá, Provincia de Misiones, Argentina.
      </p>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        1. Qué datos recolectamos
      </h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Datos de cuenta:</strong> nombre, email, teléfono, contraseña
          (la guardamos encriptada, ni nosotros la vemos).
        </li>
        <li>
          <strong>Foto de perfil</strong> (opcional, vos la subís).
        </li>
        <li>
          <strong>Direcciones de entrega</strong> que cargás vos.
        </li>
        <li>
          <strong>Ubicación GPS:</strong> solo para los riders mientras tienen
          un pedido activo, para mostrarle al cliente y al comercio dónde está
          su pedido en tiempo real.
        </li>
        <li>
          <strong>Pedidos y calificaciones:</strong> historial, montos, métodos
          de pago, estrellitas que dejás.
        </li>
        <li>
          <strong>Datos técnicos básicos:</strong> dispositivo, navegador, IP,
          logs de error.
        </li>
        <li>
          <strong>Datos adicionales para comercios:</strong> CUIT o CUIL y
          fotografía del DNI del responsable, requeridos para verificar la
          identidad antes de activar el comercio. Estos documentos son
          accesibles únicamente por el equipo de Piki durante el proceso de
          revisión. Una vez que el comercio es activado o rechazado, los
          documentos se conservan durante el tiempo que exija la normativa
          aplicable y luego se eliminan. Si el comercio conecta Mercado Pago,
          almacenamos su token de acceso de forma segura para procesar pagos
          en su nombre.
        </li>
        <li>
          <strong>Datos adicionales para repartidores:</strong> DNI (frente y
          dorso), licencia de conducir y foto del vehículo, para verificar
          identidad y habilitación antes de activar la cuenta.
        </li>
      </ul>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        2. Para qué los usamos
      </h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>Procesar tu pedido y coordinar con el comercio y el rider.</li>
        <li>Mostrarte el estado del pedido y mandarte notificaciones.</li>
        <li>Atender reclamos y soporte.</li>
        <li>Mejorar la plataforma y prevenir fraudes.</li>
        <li>Cumplir obligaciones legales y fiscales.</li>
      </ul>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        3. Cookies y tracking
      </h2>
      <p>
        Usamos dos tipos de cookies y trackers:
      </p>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Funcionales:</strong> mantienen tu sesión iniciada y
          recuerdan tu carrito mientras pensás si sumás unas papas. Son
          necesarias para que la app funcione.
        </li>
        <li>
          <strong>Analíticas y publicitarias:</strong> usamos el{" "}
          <strong>Meta Pixel</strong> (de Meta Platforms, Inc.) para medir
          cómo se usa el sitio y mostrar publicidad relevante en Facebook e
          Instagram a personas con intereses similares a los nuestros. El
          Pixel guarda un identificador anónimo en tu navegador y registra
          qué páginas visitás, qué acciones hacés (crear cuenta, mandar
          solicitud, hacer un pedido) y el dispositivo que usás. Esos datos
          se comparten con Meta bajo sus{" "}
          <a
            href="https://www.facebook.com/policy.php"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline font-semibold"
          >
            condiciones de uso
          </a>
          .
        </li>
      </ul>
      <p>
        Podés bloquear cookies de terceros desde la configuración de tu
        navegador. Si lo hacés, la app sigue funcionando pero Meta no va a
        recibir información tuya.{" "}
        <strong>No vendemos tu navegación a terceros</strong>: usamos estos
        trackers solo para optimizar nuestra publicidad y entender qué
        funciona del producto.
      </p>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        4. Con quién compartimos tus datos
      </h2>
      <p>
        Compartimos lo mínimo necesario, solo cuando hace falta para que tu
        pedido llegue:
      </p>
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Comercios:</strong> reciben tu nombre, los productos del
          pedido y el monto.
        </li>
        <li>
          <strong>Riders asignados:</strong> reciben tu dirección, tu nombre y
          tu teléfono, para poder entregarte y llamarte si hace falta.
        </li>
        <li>
          <strong>Resend</strong> (proveedor de email transaccional): envía los
          mails de la plataforma.
        </li>
        <li>
          <strong>Supabase</strong> (proveedor de base de datos): hostea tus
          datos de forma segura.
        </li>
        <li>
          <strong>Vercel</strong> (proveedor de hosting): hostea la aplicación.
        </li>
        <li>
          <strong>Meta Platforms, Inc.</strong> (Facebook / Instagram): recibe
          datos de uso a través del Meta Pixel para medir publicidad. Ver
          punto 3 para más detalle.
        </li>
        <li>
          <strong>Mercado Pago (MercadoLibre S.R.L.):</strong> cuando un
          comercio conecta su cuenta de Mercado Pago o un cliente elige ese
          método de pago, los datos de la transacción (monto, descripción del
          pedido, identificador de orden) se comparten con Mercado Pago para
          procesar el cobro. Se rige por su propia{" "}
          <a
            href="https://www.mercadopago.com.ar/privacidad"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline font-semibold"
          >
            política de privacidad
          </a>
          .
        </li>
      </ul>
      <p>
        <strong>No vendemos tus datos.</strong> Nunca. A nadie.
      </p>

      <h2
        id="eliminar-cuenta"
        className="text-headline-md font-bold mt-10 mb-3"
      >
        5. Tus derechos (ARCO)
      </h2>
      <p>
        La Ley 25.326 te garantiza los derechos de <strong>acceso,
        rectificación, cancelación y oposición</strong>. En la práctica:
      </p>
      <ul className="list-disc pl-5 space-y-2">
        <li>Podés ver y editar tus datos desde tu perfil.</li>
        <li>
          Podés pedir la eliminación de tu cuenta escribiéndonos. La
          eliminamos en 30 días salvo que tengamos una obligación legal de
          conservar algún dato (por ejemplo, facturación).
        </li>
        <li>
          Podés oponerte al tratamiento de tus datos para fines distintos a
          la operación del servicio.
        </li>
      </ul>
      <p>
        Para ejercer cualquiera de estos derechos, escribinos a{" "}
        <a
          href="mailto:hola@piki.ar"
          className="text-primary underline font-semibold"
        >
          hola@piki.ar
        </a>
        .
      </p>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        6. Cuánto tiempo guardamos tus datos
      </h2>
      <p>
        Mientras tu cuenta esté activa. Si la borrás, eliminamos tus datos
        personales y solo conservamos lo que la ley nos obliga (facturas,
        comprobantes), durante el plazo correspondiente.
      </p>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        7. Seguridad
      </h2>
      <p>
        Usamos encriptación en tránsito (HTTPS) y en reposo. Las contraseñas se
        guardan hasheadas. Aún así, ningún sistema es 100% infalible:
        protegé tu contraseña y avisanos si notás algo raro.
      </p>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        8. Cambios en esta política
      </h2>
      <p>
        Si la modificamos, te avisamos por email o desde la app antes de que
        entren en vigencia.
      </p>

      <h2 className="text-headline-md font-bold mt-10 mb-3">
        9. Contacto
      </h2>
      <p>
        Responsable: <strong>Piki</strong>, Oberá, Provincia de Misiones,
        Argentina.
        <br />
        Email:{" "}
        <a
          href="mailto:hola@piki.ar"
          className="text-primary underline font-semibold"
        >
          hola@piki.ar
        </a>
      </p>
      <p className="text-on-surface-variant text-body-sm">
        También podés dirigirte a la <strong>Agencia de Acceso a la
        Información Pública</strong> (autoridad de aplicación de la Ley
        25.326) si considerás que no respetamos tus derechos.
      </p>
    </LegalShell>
  );
}
