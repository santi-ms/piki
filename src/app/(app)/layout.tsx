import Link from "next/link";
import { SideDrawer } from "@/components/layout/side-drawer";
import { BottomNav } from "@/components/layout/bottom-nav";
import { CartFab } from "@/components/layout/cart-fab";
import { CartOwnerGuard } from "@/components/cart-owner-guard";
import { CapacitorPushInit } from "@/components/capacitor-push-init";
import { WelcomeScreen } from "@/components/welcome-screen";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { ComingSoon } from "./_components/coming-soon";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, role, earlyAccess } = await getCurrentUserWithRole();
  const isOwner = role === "business" || role === "admin";
  const isRider = role === "rider";

  // Pre-launch gate: customers without early_access see "Próximamente".
  // Comercios/riders/admin always pass through — they need their panels.
  if (user && role === "customer" && !earlyAccess) {
    const supabase = await createClient();
    const { count } = await supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "customer");
    return (
      <ComingSoon
        name={user.user_metadata?.full_name as string | undefined ?? null}
        count={count ?? 0}
      />
    );
  }

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-background">
      <CartOwnerGuard userId={user?.id ?? null} />
      {/* Inicia FCM push en la app Android (no-op en navegador) */}
      <CapacitorPushInit />
      {/* Bienvenida one-time para clientes nuevos */}
      {role === "customer" && (
        <WelcomeScreen userName={user?.user_metadata?.full_name as string | undefined ?? null} />
      )}
      <SideDrawer isOwner={isOwner} isRider={isRider} />
      <main className="flex-1 w-full pb-24 md:pb-12 overflow-x-hidden flex flex-col">
        <div className="flex-1">{children}</div>
        <AppFooter />
      </main>
      <BottomNav />
      <CartFab />
    </div>
  );
}

function AppFooter() {
  return (
    <footer className="mt-12 border-t border-outline-variant/40 px-6 py-6">
      <nav className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-label-md text-on-surface-variant">
        <Link href="/sobre" className="hover:text-on-surface transition-colors duration-150">
          Sobre Piki
        </Link>
        <Link href="/contacto" className="hover:text-on-surface transition-colors duration-150">
          Contacto
        </Link>
        <Link href="/legales/terminos" className="hover:text-on-surface transition-colors duration-150">
          Términos
        </Link>
        <Link href="/legales/privacidad" className="hover:text-on-surface transition-colors duration-150">
          Privacidad
        </Link>
        <Link href="/perfil/soporte" className="hover:text-on-surface transition-colors duration-150">
          Soporte
        </Link>
      </nav>
    </footer>
  );
}
