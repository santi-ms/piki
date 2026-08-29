import { notFound, redirect } from "next/navigation";
import { User } from "@/components/icons";
import { EmptyState } from "@/components/empty-state";
import { createClient } from "@/lib/supabase/server";
import { getMyBusinessBySlug, getRolEnComercio } from "@/lib/owner-queries";
import { EquipoManager } from "./equipo-manager";

export default async function EquipoPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();

  // Un empleado no gestiona el equipo: se lo saca de la pantalla en vez de
  // mostrarle botones que la base le va a rechazar igual.
  const rol = await getRolEnComercio(business.id);
  if (rol === "staff") redirect(`/admin/${slug}`);

  const supabase = await createClient();
  const [{ data: miembros }, { data: codigos }] = await Promise.all([
    supabase
      .from("business_staff")
      .select("id, role, created_at, user_id")
      .eq("business_id", business.id)
      .order("role")
      .order("created_at"),
    supabase
      .from("business_staff_invites")
      .select("id, code, created_at, expires_at, used_at")
      .eq("business_id", business.id)
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }),
  ]);

  // Los nombres NO salen de un select a profiles: la RLS de esa tabla sólo
  // deja leer el perfil propio o el de alguien con quien compartís un pedido,
  // así que un empleado recién sumado aparecía como "Sin nombre". La función
  // devuelve el nombre y nada más (ver migración nombres_del_equipo).
  const { data: personas } = await supabase.rpc("nombres_del_equipo", {
    p_business_id: business.id,
  });
  const nombrePorId = new Map(
    (personas ?? []).map((p) => [p.user_id, p.full_name]),
  );

  return (
    <div className="px-4 md:px-8 py-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-headline-lg font-bold mb-1">Equipo</h1>
        <p className="text-body-sm text-on-surface-variant">
          Sumá a quien atiende el local. Van a poder tomar y despachar pedidos,
          pero no cambiar precios ni tocar la configuración.
        </p>
      </div>

      {(miembros ?? []).length === 0 ? (
        <EmptyState
          icon={<User className="size-9 text-primary" />}
          title="Todavía estás solo"
          description="Generá un código y pasáselo a quien atiende el local."
        />
      ) : null}

      <EquipoManager
        slug={slug}
        miembros={(miembros ?? []).map((m) => ({
          id: m.id,
          role: m.role as "owner" | "staff",
          nombre: nombrePorId.get(m.user_id) ?? "Sin nombre",
        }))}
        codigos={(codigos ?? []).map((c) => ({
          id: c.id,
          code: c.code,
          vence: c.expires_at,
        }))}
      />
    </div>
  );
}
