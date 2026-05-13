import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";
import { logoutAction } from "@/app/(auth)/actions";
import { PushToggle } from "@/components/push-toggle";
import {
  LogOut,
  User,
  Store,
  Bike,
  MapPin,
  Pencil,
  ChevronRight,
  LifeBuoy,
} from "@/components/icons";

export default async function PerfilPage() {
  const { user, role } = await getCurrentUserWithRole();

  if (!user) {
    return (
      <div className="px-4 md:px-12 py-12 max-w-md mx-auto text-center">
        <div className="size-20 mx-auto rounded-full bg-surface-container-high flex items-center justify-center mb-4">
          <User className="size-9 text-on-surface-variant" />
        </div>
        <h1 className="text-headline-lg font-bold mb-2">Tu cuenta</h1>
        <p className="text-body-md text-on-surface-variant mb-6">
          Iniciá sesión para gestionar tus pedidos y direcciones.
        </p>
        <div className="flex flex-col gap-3">
          <Link
            href="/iniciar-sesion"
            className="bg-primary text-on-primary px-5 py-3 rounded-full font-semibold"
          >
            Iniciar sesión
          </Link>
          <Link
            href="/registro"
            className="bg-surface-container px-5 py-3 rounded-full font-semibold text-on-surface"
          >
            Crear cuenta
          </Link>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <div className="px-4 md:px-12 py-8 max-w-2xl mx-auto">
      <h1 className="text-headline-lg font-bold mb-6">Perfil</h1>
      <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <p className="text-label-md text-on-surface-variant">Nombre</p>
        <p className="text-body-lg font-semibold mb-3">
          {profile?.full_name ?? "Sin nombre"}
        </p>
        <p className="text-label-md text-on-surface-variant">Email</p>
        <p className="text-body-md mb-3">{user.email}</p>
        {profile?.phone ? (
          <>
            <p className="text-label-md text-on-surface-variant">Teléfono</p>
            <p className="text-body-md">{profile.phone}</p>
          </>
        ) : null}
      </div>

      <ul className="space-y-2 mb-4">
        <RowLink
          href="/perfil/editar"
          icon={<Pencil className="size-4" />}
          label="Editar perfil"
        />
        <RowLink
          href="/perfil/direcciones"
          icon={<MapPin className="size-4" />}
          label="Mis direcciones"
        />
      </ul>

      <Link
        href="/perfil/soporte"
        className="flex items-center justify-between gap-3 bg-surface-container-lowest rounded-2xl px-5 py-4 shadow-card hover:bg-surface-container-low mb-4"
      >
        <span className="flex flex-col">
          <span className="flex items-center gap-2 font-semibold text-body-lg">
            <LifeBuoy className="size-4 text-primary" />
            ¿Necesitás ayuda?
          </span>
          <span className="text-label-md text-on-surface-variant">
            Chateá con el equipo Piki
          </span>
        </span>
        <ChevronRight className="size-4 text-on-surface-variant" />
      </Link>

      <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <p className="text-headline-md font-semibold mb-2">Notificaciones</p>
        <PushToggle label="Avisarme del estado de mis pedidos" />
      </div>
      {(role === "business" || role === "admin") && (
        <Link
          href="/admin"
          className="w-full flex items-center justify-center gap-2 bg-primary text-on-primary font-semibold py-3 rounded-full mb-3"
        >
          <Store className="size-4" />
          Ir al panel del comercio
        </Link>
      )}
      {role === "rider" ? (
        <Link
          href="/rider"
          className="w-full flex items-center justify-center gap-2 bg-tertiary text-on-tertiary font-semibold py-3 rounded-full mb-3"
        >
          <Bike className="size-4" />
          Ir a la app del rider
        </Link>
      ) : (
        <Link
          href="/rider/onboarding"
          className="w-full flex items-center justify-center gap-2 bg-surface-container-high text-on-surface font-semibold py-3 rounded-full mb-3"
        >
          <Bike className="size-4" />
          Sumarme como rider
        </Link>
      )}
      <form action={logoutAction}>
        <button
          type="submit"
          className="w-full flex items-center justify-center gap-2 bg-error-container text-on-error-container font-semibold py-3 rounded-full"
        >
          <LogOut className="size-4" />
          Cerrar sesión
        </button>
      </form>
    </div>
  );
}

function RowLink({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center justify-between gap-3 bg-surface-container-lowest rounded-2xl px-5 py-4 shadow-card hover:bg-surface-container-low"
      >
        <span className="flex items-center gap-3 font-semibold">
          {icon}
          {label}
        </span>
        <ChevronRight className="size-4 text-on-surface-variant" />
      </Link>
    </li>
  );
}
