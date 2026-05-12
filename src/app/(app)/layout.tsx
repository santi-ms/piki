import { SideDrawer } from "@/components/layout/side-drawer";
import { BottomNav } from "@/components/layout/bottom-nav";
import { CartFab } from "@/components/layout/cart-fab";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { role } = await getCurrentUserWithRole();
  const isOwner = role === "business" || role === "admin";
  const isRider = role === "rider";

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-background">
      <SideDrawer isOwner={isOwner} isRider={isRider} />
      <main className="flex-1 w-full pb-24 md:pb-12 overflow-x-hidden">
        {children}
      </main>
      <BottomNav />
      <CartFab />
    </div>
  );
}
