import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Bike, ChevronLeft } from "@/components/icons";

export default async function RiderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/iniciar-sesion?next=/rider");

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <header className="sticky top-0 z-30 bg-surface-container-low border-b border-outline-variant/40 px-4 md:px-8 py-3 flex items-center justify-between">
        <Link
          href="/"
          className="flex items-center gap-1 text-primary font-black"
        >
          <ChevronLeft className="size-4" />
          <span className="text-headline-md">Piki</span>
        </Link>
        <span className="text-label-md text-on-surface-variant flex items-center gap-1.5">
          <Bike className="size-4" />
          App del rider
        </span>
      </header>
      <main className="flex-1 w-full">{children}</main>
    </div>
  );
}
