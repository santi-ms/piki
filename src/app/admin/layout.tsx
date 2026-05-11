import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyBusinesses } from "@/lib/owner-queries";
import { AdminNav } from "./_components/admin-nav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/iniciar-sesion?next=/admin");

  const businesses = await getMyBusinesses();

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-background">
      <AdminNav businesses={businesses} />
      <main className="flex-1 w-full overflow-x-hidden pb-12">{children}</main>
    </div>
  );
}
