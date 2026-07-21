import { redirect } from "next/navigation";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";
import { AdminSidebar } from "./_components/admin-sidebar";
import { CapacitorPushInit } from "@/components/capacitor-push-init";

export default async function AdminPikiLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, role } = await getCurrentUserWithRole();
  if (!user) redirect("/iniciar-sesion?next=/admin-piki");
  if (role !== "admin") redirect("/inicio");

  return (
    <div className="flex min-h-dvh bg-background">
      {/* Inicia FCM push en la app Android (no-op en navegador) */}
      <CapacitorPushInit />
      <AdminSidebar />
      {/* En mobile compensa la barra superior fija (14 + safe-area-inset-top,
          ver admin-sidebar.tsx) para que el contenido no arranque tapado. */}
      <div className="flex-1 min-w-0 pt-[calc(3.5rem+env(safe-area-inset-top))] md:pt-0">
        <main className="p-4 md:p-8 max-w-5xl mx-auto">{children}</main>
      </div>
    </div>
  );
}
