import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getMyBusinesses } from "@/lib/owner-queries";
import { AdminNav } from "./_components/admin-nav";
import { CapacitorPushInit } from "@/components/capacitor-push-init";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/admin");

  const businesses = await getMyBusinesses();

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-background">
      {/* Inicia FCM push en la app Android (no-op en navegador) */}
      <CapacitorPushInit />
      <AdminNav businesses={businesses} />
      <main className="flex-1 w-full overflow-x-hidden pb-24 md:pb-12">{children}</main>
    </div>
  );
}
