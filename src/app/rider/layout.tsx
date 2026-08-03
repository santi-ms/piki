import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth";
import { Bike, ChevronLeft } from "@/components/icons";
import { RiderPresenceHeartbeat } from "./_components/presence-heartbeat";
import { CapacitorPushInit } from "@/components/capacitor-push-init";
import { AndroidAppBanner } from "@/components/android-app-banner";

export default async function RiderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/rider");

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      {/* Inicia FCM push en la app Android (no-op en navegador) */}
      <CapacitorPushInit />
      {/* Los pedidos avisan por push, y el push de verdad está en la app. Sólo
          a los Gmail: son los que entraron en la lista de la prueba cerrada. */}
      <AndroidAppBanner
        variant="rider"
        enabled={Boolean(user.email?.toLowerCase().endsWith("@gmail.com"))}
      />
      <RiderPresenceHeartbeat />
      <header className="sticky top-0 z-30 bg-surface-container-low border-b border-outline-variant/40 px-4 md:px-8 pb-3 pt-safe-3 flex items-center justify-between">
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
