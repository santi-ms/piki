import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getCities } from "@/lib/queries";
import { getActiveCitySlug } from "@/lib/city";
import { getMyBusinesses } from "@/lib/owner-queries";
import { getAdminClient } from "@/lib/supabase/admin";
import { bricolage } from "@/app/_noche/fuente";
import { NewBusinessForm } from "./new-business-form";
import "@/app/_noche/dia.css";

export default async function NewBusinessPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/admin/nuevo");

  const supabase = await createClient();
  const [{ data: categories }, cities, activeCitySlug, misComercios] =
    await Promise.all([
      supabase.from("categories").select("slug, name").order("name"),
      getCities(),
      getActiveCitySlug(),
      getMyBusinesses(),
    ]);

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone")
    .eq("id", user.id)
    .maybeSingle();
  const responsibleName = profile?.full_name ?? null;
  const profilePhone = profile?.phone ?? null;

  // Esta misma pantalla da de alta el primer comercio y las sucursales que
  // vengan después. A quien ya opera con Piki no se le vende la plataforma de
  // nuevo: la oferta de lanzamiento y la explicación de cómo cobra las leyó
  // cuando dio de alta el primer local, y volver a mostrárselas hace parecer
  // que está abriendo una cuenta nueva en vez de sumando un local.
  const esSucursal = misComercios.length > 0;

  // La verificación de identidad es de la persona, no del local: para una
  // sucursal es el mismo responsable, con el mismo DNI que ya subió y que ya
  // revisamos. Volver a pedírselo es sacarle una foto al documento por segundo
  // local sin que nadie mire nada nuevo.
  //
  // Se lee con la clave de servicio y acotado por owner_id: dni_responsable_url
  // y cuit no son columnas que el comercio lea desde el cliente.
  const verificacionPrevia = esSucursal
    ? (
        await getAdminClient()
          .from("businesses")
          .select("cuit, dni_responsable_url")
          .eq("owner_id", user.id)
          .not("dni_responsable_url", "is", null)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()
      ).data
    : null;

  return (
    <div className={`${bricolage.variable} dia px-4 md:px-8 py-8 md:py-12 max-w-xl mx-auto`}>
      <h1 className="d dia-titulo">
        {esSucursal ? "Nueva sucursal" : "Tu comercio"}
      </h1>
      <p className="dia-bajada mb-3">
        {esSucursal
          ? "Se da de alta con tu misma cuenta y la vas a ver junto a tus otros locales. Tiene su propia carta, horarios y estado de abierto o cerrado."
          : "5 minutos. Te revisamos en 24-48hs y te avisamos por email apenas esté activo."}
      </p>

      <p className="text-body-sm text-on-surface-variant mb-5">
        {verificacionPrevia?.dni_responsable_url ? "Ya tenemos tu verificación. Completá los datos y la ubicación del nuevo local." : "Tené a mano el DNI del responsable y la dirección del local."}{" "}
        Sin costo de alta ni mantenimiento.
      </p>
      {/* register_as_business es idempotente por nombre dentro del mismo dueño:
          si ya tiene un comercio que se llama igual, devuelve ese en vez de
          crear otro. Está para que un doble submit no duplique, pero con
          sucursales significa que dos locales homónimos serían la misma fila
          y el alta parecería no hacer nada. Se avisa antes de que pase. */}
      {esSucursal && (
        <p className="dia-nota mb-6">
          Poneles nombres distintos a tus locales — por ejemplo
          &laquo;Rotonda&raquo; y &laquo;Centro&raquo;. Si el nombre coincide
          con el de una sucursal que ya tenés, te devolvemos esa en lugar de
          crear una nueva.
        </p>
      )}

      <NewBusinessForm
        categories={categories ?? []}
        cities={cities}
        defaultCitySlug={activeCitySlug ?? cities[0]?.slug ?? "obera"}
        userId={user.id}
        initialPhone={profilePhone}
        responsibleName={responsibleName}
        verificacionPrevia={
          verificacionPrevia?.dni_responsable_url
            ? {
                cuit: verificacionPrevia.cuit ?? null,
                dniUrl: verificacionPrevia.dni_responsable_url,
              }
            : null
        }
      />
      <details className="mt-6 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
        <summary className="min-h-11 flex items-center cursor-pointer text-body-md font-semibold">
          Requisitos y cómo recibís el dinero
        </summary>
        <div className="mt-4">
          {!esSucursal && (
            <>
              {/* Condiciones económicas consultables durante el alta. */}
              <section className="dia-cero">
                <p className="dia-cero-etiqueta">Sin comisión</p>
                <p className="d dia-cero-numero">0%</p>
                <p className="dia-cero-sub">cobrás el precio que cargás</p>
                <p className="dia-cero-texto">
                  Sin costo de alta ni mantenimiento mensual: no pagás comisión por
                  los pedidos que vendés.
                </p>
              </section>

              {/* Detalle de cobros y liquidaciones. */}
              <section className="dia-bloque">
                <h2 className="d dia-subtitulo">Cómo recibís el dinero</h2>
                <ol className="dia-numerada">
                  <li>
                    <span className="dia-num">1</span>
                    <span>
                      El cliente paga el pedido por <strong>Mercado Pago</strong>{" "}
                      antes de que salga el rider, o{" "}
                      <strong>en efectivo</strong> al
                      recibirlo si activás ese medio.
                    </span>
                  </li>
                  <li>
                    <span className="dia-num">2</span>
                    <span>
                      En Mercado Pago acreditás el{" "}
                      <strong>precio completo de tus productos</strong>{" "}
                      (Mercado Pago descuenta su propio costo de cobro). En
                      efectivo, el rider le cobra al cliente y te rinde el total
                      menos su envío al volver, y tu parte del pedido queda
                      completa. Lo que le corresponde a Piki te queda pendiente: se
                      descuenta solo de tus próximos pedidos con MP, y el saldo lo
                      ves siempre en tu panel.
                    </span>
                  </li>
                  <li>
                    <span className="dia-num">3</span>
                    <span>
                      El costo de envío lo paga el cliente y es del rider —{" "}
                      <strong>no sale de tu bolsillo.</strong>{" "}
                      En los pagos online lo cobra Piki y se lo transfiere al rider;
                      en efectivo el rider lo retiene al rendirte. Si no hay riders
                      disponibles podés mandar tu propio repartidor: cargás cuánto
                      te cobra y te lo reembolsamos.
                    </span>
                  </li>
                </ol>
                <p className="dia-nota">
                  <strong>Necesitás una cuenta de Mercado Pago.</strong>{" "}
                  La conectás desde tu panel en un clic, una vez que te activemos.
                </p>
              </section>
            </>
          )}

          <section className="dia-bloque">
            <h2 className="d dia-subtitulo">Qué vamos a pedirte</h2>
            <ul className="dia-checklist">
              <li>
                <span className="dia-casilla" aria-hidden="true" />
                <span>Datos del local: nombre, rubro, teléfono y dirección.</span>
              </li>
              <li>
                <span className="dia-casilla" aria-hidden="true" />
                <span>
                  <strong>CUIT/CUIL</strong> si estás inscripto en AFIP (opcional
                  por ahora, recomendado si ya sos monotributista o autónomo).
                </span>
              </li>
              <li>
                <span className="dia-casilla" aria-hidden="true" />
                <span>
                  <strong>Foto del DNI</strong> del responsable para verificar
                  identidad.
                </span>
              </li>
              <li>
                <span className="dia-casilla" aria-hidden="true" />
                <span>Ubicación del local en el mapa (lo usan los riders).</span>
              </li>
            </ul>
            <p className="dia-letra-chica">
              Tus datos viajan cifrados y solo los ve el equipo de Piki.
            </p>
          </section>


        </div>
      </details>

      <p className="dia-letra-chica mt-6">
        <strong>¿Qué pasa después?</strong>{" "}
        Revisamos tus datos en 24-48hs hábiles. Mientras tanto podés ir
        cargando productos y fotos desde tu panel — quedan en borrador hasta
        que te activamos.
      </p>
    </div>
  );
}
