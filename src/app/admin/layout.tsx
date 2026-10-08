import { redirect } from "next/navigation";
import { getCurrentUser, getCurrentUserWithRole } from "@/lib/supabase/auth";
import { getMyBusinesses, getRolEnComercio } from "@/lib/owner-queries";
import { AdminNav } from "./_components/admin-nav";
import { CapacitorPushInit } from "@/components/capacitor-push-init";
import { AndroidAppBanner } from "@/components/android-app-banner";
import { shouldInviteToAndroidApp } from "@/lib/native-app";
import { bricolage } from "@/app/_noche/fuente";
import "@/app/_noche/dia.css";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/admin");

  const [businesses, { role }] = await Promise.all([
    getMyBusinesses(),
    getCurrentUserWithRole(),
  ]);

  // El rol va POR COMERCIO, no uno solo para toda la sesión.
  //
  // Antes esto era un booleano: "¿de ninguno de sus comercios es dueño?". Falla
  // con quien es dueño de un local y empleado de otro —el hijo del dueño que
  // además atiende en lo del vecino, que en un pueblo pasa—: en el local ajeno
  // le aparecía el menú completo, y cada sección lo rebotaba de vuelta.
  //
  // El layout no sabe en qué comercio está parado (los params son del hijo),
  // así que se manda el rol de cada uno y AdminNav —que ya saca el slug del
  // pathname— elige. Sale del mismo Promise.all que había: no cuesta más.
  const rolPorSlug = Object.fromEntries(
    await Promise.all(
      businesses.map(async (b) => [b.slug, await getRolEnComercio(b.id)] as const),
    ),
  );

  return (
    // dia-app: el estilo del sitio nuevo aplicado al panel (ver
    // _noche/dia.css). Va en el contenedor de todo el panel para que las
    // pantallas cambien juntas sin tocar cada una.
    <div className={`${bricolage.variable} dia-app min-h-dvh flex flex-col md:flex-row bg-background`}>
      {/* Inicia FCM push en la app Android (no-op en navegador) */}
      <CapacitorPushInit />
      {/* Con el panel cerrado no hay forma de enterarse de un pedido nuevo: el
          aviso llega por push y el push vive en la app instalada. */}
      <AndroidAppBanner
        variant="business"
        enabled={await shouldInviteToAndroidApp(user)}
      />
      <AdminNav
        businesses={businesses}
        esAdmin={role === "admin"}
        rolPorSlug={rolPorSlug}
      />
      <main className="flex-1 w-full overflow-x-hidden pb-24 md:pb-12">{children}</main>
    </div>
  );
}
