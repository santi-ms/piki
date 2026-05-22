import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { NewBusinessForm } from "./new-business-form";

export default async function NewBusinessPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/admin/nuevo");

  const supabase = await createClient();
  const { data: categories } = await supabase
    .from("categories")
    .select("slug, name")
    .order("name");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();
  const responsibleName = profile?.full_name ?? null;

  return (
    <div className="px-4 md:px-8 py-8 max-w-xl mx-auto">
      <h1 className="text-headline-lg font-bold mb-1">Tu comercio</h1>
      <p className="text-body-sm text-on-surface-variant mb-5">
        5 minutos. Te revisamos en 24-48hs y te avisamos por email apenas esté
        activo.
      </p>

      <div className="bg-primary-container/20 border border-primary/30 rounded-2xl p-4 mb-5 space-y-2">
        <p className="text-body-sm font-bold">Qué vamos a pedirte</p>
        <ul className="text-body-sm text-on-surface-variant space-y-1 list-disc pl-5">
          <li>Datos del local: nombre, rubro, teléfono y dirección.</li>
          <li>
            <strong>CUIT/CUIL</strong> para facturarte la comisión (no se
            muestra al cliente).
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

      <NewBusinessForm categories={categories ?? []} userId={user.id} />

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
