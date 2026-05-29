import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getMyBusinesses } from "@/lib/owner-queries";
import { AdminNav } from "./_components/admin-nav";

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
      <AdminNav businesses={businesses} />
      <main className="flex-1 w-full overflow-x-hidden pb-24 md:pb-12">{children}</main>
    </div>
  );
}
