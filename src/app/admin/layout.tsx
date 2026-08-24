import { redirect } from "next/navigation";
import { getCurrentUser, getCurrentUserWithRole } from "@/lib/supabase/auth";
import { getMyBusinesses } from "@/lib/owner-queries";
import { AdminNav } from "./_components/admin-nav";
import { CapacitorPushInit } from "@/components/capacitor-push-init";
import { AndroidAppBanner } from "@/components/android-app-banner";
import { shouldInviteToAndroidApp } from "@/lib/native-app";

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

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-background">
      {/* Inicia FCM push en la app Android (no-op en navegador) */}
      <CapacitorPushInit />
      {/* Con el panel cerrado no hay forma de enterarse de un pedido nuevo: el
          aviso llega por push y el push vive en la app instalada. */}
      <AndroidAppBanner
        variant="business"
        enabled={await shouldInviteToAndroidApp(user)}
      />
      <AdminNav businesses={businesses} esAdmin={role === "admin"} />
      <main className="flex-1 w-full overflow-x-hidden pb-24 md:pb-12">{children}</main>
    </div>
  );
}
