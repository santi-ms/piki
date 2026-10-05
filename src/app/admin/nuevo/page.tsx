import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getCities } from "@/lib/queries";
import { getActiveCitySlug } from "@/lib/city";
import { getMyBusinesses } from "@/lib/owner-queries";
import { getAdminClient } from "@/lib/supabase/admin";
import { NewBusinessForm } from "./new-business-form";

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
    <div className="px-4 md:px-8 py-8 max-w-xl mx-auto">
      <h1 className="text-headline-lg font-bold mb-1">
        {esSucursal ? "Nueva sucursal" : "Tu comercio"}
      </h1>
      <p className="text-body-sm text-on-surface-variant mb-5">
        {esSucursal
          ? "Se da de alta con tu misma cuenta y la vas a ver junto a tus otros locales. Tiene su propia carta, horarios y estado de abierto o cerrado."
          : "5 minutos. Te revisamos en 24-48hs y te avisamos por email apenas esté activo."}
      </p>

      {!esSucursal && (
        <>
          {/* La comisión, clara y antes del formulario */}
          <div className="bg-tertiary-container/30 border-2 border-tertiary/40 rounded-2xl p-5 mb-5">
            <p className="text-label-md font-bold uppercase tracking-wider text-tertiary mb-3">
              Sin comisión
            </p>
            <div className="flex items-end gap-4 mb-3">
              <div>
                <p className="text-[52px] font-black text-tertiary leading-none">0%</p>
                <p className="text-body-sm font-bold text-tertiary">cobrás el precio que cargás</p>
              </div>
            </div>
            <p className="text-body-sm text-on-surface-variant">
              Sin costo de alta ni mantenimiento mensual: no pagás comisión por
              los pedidos que vendés.
            </p>
          </div>

          {/* Cómo funciona el dinero — antes del formulario */}
          <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-5 space-y-3">
            <p className="text-body-sm font-bold">Cómo recibís el dinero</p>
            <ul className="text-body-sm text-on-surface-variant space-y-2">
              <li className="flex items-start gap-2">
                <span className="shrink-0 mt-0.5 size-5 rounded-full bg-primary text-on-primary flex items-center justify-center text-[10px] font-black">1</span>
                <span>
                  El cliente paga el pedido por <strong className="text-on-surface">Mercado Pago</strong>{" "}
                  antes de que salga el rider, o{" "}
                  <strong className="text-on-surface">en efectivo</strong> al
                  recibirlo si activás ese medio.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="shrink-0 mt-0.5 size-5 rounded-full bg-primary text-on-primary flex items-center justify-center text-[10px] font-black">2</span>
                <span>
                  En Mercado Pago acreditás el{" "}
                  <strong className="text-on-surface">precio completo de tus productos</strong>{" "}
                  (Mercado Pago descuenta su propio costo de cobro). En
                  efectivo, el rider le cobra al cliente y te rinde el total
                  menos su envío al volver, y tu parte del pedido queda
                  completa. Lo que le corresponde a Piki te queda pendiente: se
                  descuenta solo de tus próximos pedidos con MP, y el saldo lo
                  ves siempre en tu panel.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="shrink-0 mt-0.5 size-5 rounded-full bg-primary text-on-primary flex items-center justify-center text-[10px] font-black">3</span>
                <span>
                  El costo de envío lo paga el cliente y es del rider —{" "}
                  <strong className="text-on-surface">no sale de tu bolsillo.</strong>{" "}
                  En los pagos online lo cobra Piki y se lo transfiere al rider;
                  en efectivo el rider lo retiene al rendirte. Si no hay riders
                  disponibles podés mandar tu propio repartidor: cargás cuánto
                  te cobra y te lo reembolsamos.
                </span>
              </li>
            </ul>
            <div className="bg-primary-container/20 rounded-xl px-3 py-2 text-body-sm space-y-1">
              <p>
                <strong className="text-on-surface">Necesitás una cuenta de Mercado Pago.</strong>{" "}
                La conectás desde tu panel en un clic, una vez que te activemos.
              </p>
            </div>
          </div>
        </>
      )}

      <div className="bg-primary-container/20 border border-primary/30 rounded-2xl p-4 mb-5 space-y-2">
        <p className="text-body-sm font-bold">Qué vamos a pedirte</p>
        <ul className="text-body-sm text-on-surface-variant space-y-1 list-disc pl-5">
          <li>Datos del local: nombre, rubro, teléfono y dirección.</li>
          <li>
            <strong>CUIT/CUIL</strong> si estás inscripto en AFIP (opcional
            por ahora, recomendado si ya sos monotributista o autónomo).
          </li>
          <li>
            <strong>Foto del DNI</strong> del responsable para verificar
            identidad.
          </li>
          <li>Ubicación del local en el mapa (lo usan los riders).</li>
        </ul>
        <p className="text-label-md text-on-surface-variant pt-1">
          Tus datos viajan cifrados y solo los ve el equipo de Piki.
        </p>
      </div>

      {/* register_as_business es idempotente por nombre dentro del mismo dueño:
          si ya tiene un comercio que se llama igual, devuelve ese en vez de
          crear otro. Está para que un doble submit no duplique, pero con
          sucursales significa que dos locales homónimos serían la misma fila
          y el alta parecería no hacer nada. Se avisa antes de que pase. */}
      {esSucursal && (
        <div className="bg-surface-container-low rounded-2xl p-4 mb-5">
          <p className="text-body-sm">
            Poneles nombres distintos a tus locales — por ejemplo
            &laquo;Rotonda&raquo; y &laquo;Centro&raquo;. Si el nombre coincide
            con el de una sucursal que ya tenés, te devolvemos esa en lugar de
            crear una nueva.
          </p>
        </div>
      )}

      {responsibleName && (
        <div className="bg-surface-container-low rounded-2xl p-4 mb-5">
          <p className="text-label-md text-on-surface-variant">
            Responsable del comercio
          </p>
          <p className="text-body-md font-semibold">{responsibleName}</p>
          <p className="text-label-md text-on-surface-variant mt-1">
            Este nombre tiene que coincidir con el DNI que vas a subir. Si no
            es así, actualizalo desde{" "}
            <a
              href="/perfil/editar"
              className="text-primary font-semibold underline"
            >
              tu perfil
            </a>{" "}
            antes de enviar.
          </p>
        </div>
      )}

      <NewBusinessForm
        categories={categories ?? []}
        cities={cities}
        defaultCitySlug={activeCitySlug ?? cities[0]?.slug ?? "obera"}
        userId={user.id}
        initialPhone={profilePhone}
        verificacionPrevia={
          verificacionPrevia?.dni_responsable_url
            ? {
                cuit: verificacionPrevia.cuit ?? null,
                dniUrl: verificacionPrevia.dni_responsable_url,
              }
            : null
        }
      />

      <div className="text-label-md text-on-surface-variant mt-5 space-y-1">
        <p>
          <strong className="text-on-surface">¿Qué pasa después?</strong>{" "}
          Revisamos tus datos en 24-48hs hábiles. Mientras tanto podés ir
          cargando productos y fotos desde tu panel — quedan en borrador hasta
          que te activamos.
        </p>
      </div>
    </div>
  );
}
