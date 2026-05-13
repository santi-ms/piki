import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "@/components/icons";
import { getCurrentUser } from "@/lib/supabase/auth";
import { OrderChat } from "@/components/order-chat";

export const metadata = { title: "Soporte · Piki" };

export default async function SoportePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/perfil/soporte");

  return (
    <div className="px-4 md:px-12 py-8 max-w-2xl mx-auto">
      <Link
        href="/perfil"
        className="inline-flex items-center text-body-sm text-on-surface-variant mb-4"
      >
        <ChevronRight className="size-4 rotate-180" />
        Volver al perfil
      </Link>
      <h1 className="text-headline-lg font-bold mb-2">Soporte</h1>
      <p className="text-body-md text-on-surface-variant mb-6">
        Contanos qué pasó y te respondemos por acá. Te avisamos por notificación
        cuando llegue la respuesta.
      </p>
      <OrderChat
        mode="support"
        meId={user.id}
        counterpartName="Equipo Piki"
      />
    </div>
  );
}
