import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function AdminPikiLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/iniciar-sesion?next=/admin-piki");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "admin") redirect("/inicio");

  return (
    <div className="min-h-dvh bg-background">
      <header className="bg-on-surface text-on-primary px-6 py-4 flex items-center justify-between">
        <Link href="/admin-piki" className="text-headline-md font-black">
          Piki Admin
        </Link>
        <Link href="/inicio" className="text-body-sm opacity-80 hover:opacity-100">
          Salir
        </Link>
      </header>
      <main className="px-4 md:px-8 py-6 max-w-5xl mx-auto">{children}</main>
    </div>
  );
}
