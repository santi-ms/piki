import { SideDrawer } from "@/components/layout/side-drawer";
import { BottomNav } from "@/components/layout/bottom-nav";
import { CartFab } from "@/components/layout/cart-fab";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-background">
      <SideDrawer />
      <main className="flex-1 w-full pb-24 md:pb-12 overflow-x-hidden">
        {children}
      </main>
      <BottomNav />
      <CartFab />
    </div>
  );
}
