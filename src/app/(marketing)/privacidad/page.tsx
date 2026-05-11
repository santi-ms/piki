import type { Metadata } from "next";
import { LegalShell } from "../_components/legal-shell";

export const metadata: Metadata = {
  title: "Política de privacidad · Piki",
  description: "Cómo Piki recolecta y usa tus datos.",
};

export default function PrivacidadPage() {
  return (
    <LegalShell title="Política de privacidad" updatedAt="11 de mayo de 2026">
      <p>
        En Piki cuidamos tus datos. Esta política explica qué recolectamos, para
        qué lo usamos y qué derechos tenés. Cumplimos con la Ley 25.326 de
        Protección de Datos Personales de Argentina.
      </p>

      <h2 className="text-headline-md font-bold mt-8 mb-2">Qué recolectamos</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>
          <strong>Datos de cuenta:</strong> nombre, email, teléfono, contraseña
          (encriptada).
        </li>
        <li>
          <strong>Direcciones de entrega</strong> que cargás vos.
        </li>
        <li>
          <strong>Pedidos:</strong> historial, montos, métodos de pago.
        </li>
        <li>
          <strong>Ubicación</strong> (solo cuando la activás para mejorar la
          entrega).
        </li>
        <li>
          <strong>Datos técnicos:</strong> dispositivo, navegador, IP, logs.
        </li>
      </ul>

      <h2 className="text-headline-md font-bold mt-8 mb-2">Para qué los usamos</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>Procesar pedidos y comunicarte con comercios y riders.</li>
        <li>Enviarte notificaciones del estado del pedido.</li>
        <li>Mejorar el servicio y prevenir fraude.</li>
        <li>Cumplir obligaciones legales o fiscales.</li>
      </ul>

      <h2 className="text-headline-md font-bold mt-8 mb-2">Con quién los compartimos</h2>
      <p>
        Tu nombre, dirección y teléfono se comparten con el comercio y el rider
        asignados a tu pedido. No vendemos datos a terceros.
      </p>

      <h2 className="text-headline-md font-bold mt-8 mb-2">Tus derechos</h2>
      <p>
        Podés acceder, rectificar o eliminar tus datos en cualquier momento
        desde tu perfil o escribiéndonos a{" "}
        <a href="mailto:hola@piki.com.ar" className="text-primary underline">
          hola@piki.com.ar
        </a>
        .
      </p>

      <h2 className="text-headline-md font-bold mt-8 mb-2">Cookies</h2>
      <p>
        Usamos cookies funcionales para mantener tu sesión y métricas anónimas
        para mejorar la plataforma. No usamos cookies de publicidad.
      </p>

      <p className="text-on-surface-variant text-body-sm mt-8 italic">
        Documento de muestra para MVP. Antes de operar comercialmente, revisar
        con asesoría legal.
      </p>
    </LegalShell>
  );
}
