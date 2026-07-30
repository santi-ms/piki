import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, LifeBuoy } from "@/components/icons";
import { getCurrentUser } from "@/lib/supabase/auth";
import { OrderChat } from "@/components/order-chat";

export const metadata = { title: "Soporte · Piki" };

export default async function SoportePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/perfil/soporte");

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5 pb-10">
      <div className="flex items-center gap-3 mb-5 animate-fade-up">
        <Link
          href="/perfil"
          aria-label="Volver al perfil"
          className="size-10 rounded-full bg-surface-container flex items-center justify-center shrink-0"
        >
          <ArrowLeft className="size-5 text-on-surface" />
        </Link>
        <div>
          <h1 className="text-headline-md font-black text-on-surface leading-tight">Soporte</h1>
          <p className="text-label-md text-on-surface-variant">Equipo Piki</p>
        </div>
      </div>

      <div
        className="bg-surface-container-lowest rounded-2xl p-4 shadow-card mb-4 flex items-center gap-3 animate-slide-up"
        style={{ animationDelay: "60ms" }}
      >
        <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <LifeBuoy className="size-5 text-primary" />
        </div>
        <p className="text-body-sm text-on-surface-variant">
          Contanos qué pasó y te respondemos por acá. Te avisamos por notificación cuando llegue la respuesta.
        </p>
      </div>

      <div className="animate-slide-up" style={{ animationDelay: "120ms" }}>
        <OrderChat
          mode="support"
          meId={user.id}
          counterpartName="Equipo Piki"
        />
      </div>
    </div>
  );
}
