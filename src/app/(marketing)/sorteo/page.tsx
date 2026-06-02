import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bases y condiciones del sorteo · Piki",
  description: "Bases y condiciones del sorteo de lanzamiento de Piki en Oberá, Misiones.",
  robots: { index: false, follow: false },
};

export default function SorteoPage() {
  return (
    <main className="max-w-2xl mx-auto px-4 md:px-8 py-12">

      {/* Header */}
      <div className="mb-10">
        <span className="inline-block bg-primary/10 text-primary text-label-md font-semibold px-3 py-1 rounded-full mb-3">
          Sorteo de lanzamiento
        </span>
        <h1 className="text-display-sm font-black text-on-surface mb-2">
          Bases y condiciones
        </h1>
        <p className="text-body-md text-on-surface-variant">
          Sorteo organizado por Piki en el marco de su lanzamiento en Oberá, Misiones.
        </p>
      </div>

      <div className="space-y-8">

        {/* 1. Organizador */}
        <Section title="1. Organizador">
          <p>
            El sorteo es organizado por <strong>Piki</strong>, plataforma de delivery local
            con operación en Oberá, Misiones, Argentina. Contacto:{" "}
            <a href="mailto:hola@piki.ar" className="text-primary underline">
              hola@piki.ar
            </a>{" "}
            · Instagram:{" "}
            <a
              href="https://instagram.com/piki.obera"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline"
            >
              @piki.obera
            </a>
            .
          </p>
        </Section>

        {/* 2. Vigencia */}
        <Section title="2. Vigencia del sorteo">
          <p>
            El sorteo estará activo desde el <strong>4 de junio de 2026</strong> hasta el{" "}
            <strong>19 de junio de 2026 a las 23:59 hs (hora Argentina)</strong>. Los
            comentarios realizados fuera de ese período no serán tenidos en cuenta.
          </p>
        </Section>

        {/* 3. Cómo participar */}
        <Section title="3. Cómo participar">
          <ol className="list-decimal list-inside space-y-2 text-body-md">
            <li>
              Seguir la cuenta{" "}
              <strong>@piki.obera</strong> en Instagram.
            </li>
            <li>
              Etiquetar a <strong>2 amigos distintos</strong> en los comentarios de la
              publicación del sorteo.
            </li>
            <li>
              Compartir la publicación en las historias de Instagram.
            </li>
          </ol>
          <p className="mt-3 text-body-md text-on-surface-variant">
            Cada comentario válido (que mencione a 2 personas diferentes) suma una chance
            adicional al mismo participante. Se puede comentar más de una vez con
            distintas personas. Los comentarios repetidos con los mismos usuarios no
            suman chances adicionales.
          </p>
        </Section>

        {/* 4. Premios */}
        <Section title="4. Premios">
          <p className="mb-4 text-body-md text-on-surface-variant">
            Se sortearán <strong>16 cupones de descuento</strong> para usar en la app
            Piki, con los siguientes valores:
          </p>
          <div className="overflow-x-auto rounded-xl border border-outline-variant/40">
            <table className="w-full text-body-md">
              <thead>
                <tr className="bg-surface-container text-left">
                  <th className="px-4 py-3 font-semibold text-on-surface-variant text-label-md">Premio</th>
                  <th className="px-4 py-3 font-semibold text-on-surface-variant text-label-md">Valor del cupón</th>
                  <th className="px-4 py-3 font-semibold text-on-surface-variant text-label-md">Mínimo de compra</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30">
                <tr className="bg-primary/5">
                  <td className="px-4 py-3 font-bold text-primary">1° lugar</td>
                  <td className="px-4 py-3 font-bold">$50.000</td>
                  <td className="px-4 py-3 text-on-surface-variant">Sin mínimo</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold">2° al 6° lugar</td>
                  <td className="px-4 py-3">$10.000 c/u</td>
                  <td className="px-4 py-3 text-on-surface-variant">$15.000</td>
                </tr>
                <tr className="bg-surface-container/40">
                  <td className="px-4 py-3 font-semibold">7° al 16° lugar</td>
                  <td className="px-4 py-3">$5.000 c/u</td>
                  <td className="px-4 py-3 text-on-surface-variant">$10.000</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>

        {/* 5. Condiciones de uso de los cupones */}
        <Section title="5. Condiciones de uso de los cupones">
          <ul className="space-y-2 text-body-md list-disc list-inside">
            <li>
              Los cupones son válidos por <strong>30 días a partir de la fecha de
              lanzamiento oficial de Piki en Oberá</strong>, la cual será comunicada
              oportunamente por nuestras redes sociales.
            </li>
            <li>Cada ganador recibe un único cupón, no transferible.</li>
            <li>
              Los cupones aplican sobre el subtotal del pedido (productos). No incluyen
              el costo de envío.
            </li>
            <li>No acumulables con otras promociones o descuentos.</li>
            <li>
              Válidos exclusivamente para pedidos realizados a través de la app Piki,
              dentro de la zona de cobertura de Oberá, Misiones.
            </li>
            <li>
              En caso de que el servicio no se encuentre operativo al momento de
              utilizar el cupón, el mismo quedará sin efecto sin derecho a
              compensación económica.
            </li>
          </ul>
        </Section>

        {/* 6. Selección y notificación de ganadores */}
        <Section title="6. Selección y notificación de ganadores">
          <ul className="space-y-2 text-body-md list-disc list-inside">
            <li>
              Los 16 ganadores serán seleccionados de forma aleatoria entre todos los
              comentarios válidos al cierre del sorteo (19/06/2026 a las 23:59 hs).
            </li>
            <li>
              Los ganadores serán notificados mediante <strong>mensaje directo en
              Instagram</strong> desde la cuenta <strong>@piki.obera</strong>.
            </li>
            <li>
              Cada ganador tendrá <strong>48 horas</strong> para responder el mensaje.
              En caso de no hacerlo, se seleccionará un nuevo ganador.
            </li>
            <li>
              Para recibir el premio, el ganador deberá tener una cuenta activa en la
              app Piki o crear una al momento de reclamar el cupón.
            </li>
          </ul>
        </Section>

        {/* 7. Requisitos de participación */}
        <Section title="7. Requisitos de participación">
          <ul className="space-y-2 text-body-md list-disc list-inside">
            <li>Ser residente de Oberá o la zona de cobertura de Piki.</li>
            <li>
              Tener una cuenta real en Instagram (no bots ni cuentas creadas
              exclusivamente para el sorteo).
            </li>
            <li>
              No están habilitados a participar empleados, colaboradores ni familiares
              directos de Piki.
            </li>
          </ul>
        </Section>

        {/* 8. Descargo de responsabilidad */}
        <Section title="8. Descargo de responsabilidad">
          <p className="text-body-md text-on-surface-variant">
            Esta promoción no está patrocinada, avalada, administrada ni asociada de
            ninguna forma con Instagram o Meta Platforms, Inc. Toda consulta relacionada
            con el sorteo debe dirigirse exclusivamente a Piki a través de{" "}
            <a href="mailto:hola@piki.ar" className="text-primary underline">
              hola@piki.ar
            </a>{" "}
            o por mensaje directo en Instagram.
          </p>
        </Section>

        {/* 9. Modificaciones */}
        <Section title="9. Modificaciones y cancelación">
          <p className="text-body-md text-on-surface-variant">
            Piki se reserva el derecho de modificar, suspender o cancelar el sorteo
            en cualquier momento, comunicándolo a través de sus canales oficiales. En
            caso de detección de fraude, cuentas falsas o prácticas contrarias a las
            presentes bases, Piki podrá descalificar al participante sin previo aviso.
          </p>
        </Section>

      </div>

      {/* Footer de la página */}
      <div className="mt-12 pt-6 border-t border-outline-variant/30 text-center text-label-md text-on-surface-variant">
        <p>© 2026 Piki · Oberá, Misiones · Argentina</p>
        <p className="mt-1">
          Consultas:{" "}
          <a href="mailto:hola@piki.ar" className="text-primary">
            hola@piki.ar
          </a>
        </p>
      </div>
    </main>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="text-title-lg font-bold text-on-surface mb-3">{title}</h2>
      <div className="text-body-md text-on-surface leading-relaxed">{children}</div>
    </section>
  );
}
