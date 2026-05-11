import { SideDrawer } from "@/components/layout/side-drawer";
import { BottomNav } from "@/components/layout/bottom-nav";
import { CartFab } from "@/components/layout/cart-fab";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  let isOwner = false;
  let isRider = false;
  if (user) {
    const { data } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    isOwner = data?.role === "business" || data?.role === "admin";
    isRider = data?.role === "rider";
  }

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
