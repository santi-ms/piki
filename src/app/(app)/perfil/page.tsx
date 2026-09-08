import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";
import { LogoutForm } from "@/components/logout-form";
import { PushToggle } from "@/components/push-toggle";
import { DeleteAccountButton } from "./delete-account-button";
import { CodigoEquipo } from "./codigo-equipo";
import { AndroidAppRow } from "@/components/android-app-banner";
import { shouldInviteToAndroidApp } from "@/lib/native-app";
import { trabajaEnComercio } from "@/lib/owner-queries";
import { getMisCupones } from "@/lib/cupones";
import { getMiSaldo } from "@/lib/puntos";
import { etiquetaCupon, vencimientoCupon } from "@/lib/cupon-label";
import { EmptyHero } from "@/components/empty-state";
import { buttonClasses } from "@/components/ui/button";
import {
  LogOut,
  User,
  Store,
  Bike,
  MapPin,
  Pencil,
  ChevronRight,
  LifeBuoy,
  Bell,
  Gift,
  Sparkles,
} from "@/components/icons";

export default async function PerfilPage() {
  const { user, role } = await getCurrentUserWithRole();

  if (!user) {
    return (
      <EmptyHero
        icon={User}
        title="Tu cuenta"
        description="Iniciá sesión para gestionar tus pedidos, direcciones y preferencias."
        action={
          <div className="flex flex-col gap-3 w-full max-w-xs">
            <Link
              href="/iniciar-sesion"
              className={buttonClasses({ size: "lg", block: true })}
            >
              Iniciar sesión
            </Link>
            <Link
              href="/registro"
              className={buttonClasses({
                variant: "secondary",
                size: "lg",
                block: true,
              })}
            >
              Crear cuenta
            </Link>
          </div>
        }
      />
    );
  }

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone, avatar_url, deletion_requested_at")
    .eq("id", user.id)
    .maybeSingle();

  const name = profile?.full_name ?? "Sin nombre";
  const initial = name.trim()[0]?.toUpperCase() ?? "?";
  const [misCupones, saldoPuntos] = await Promise.all([
    getMisCupones(),
    getMiSaldo(),
  ]);
  // El empleado de un comercio entra con su cuenta de cliente: sin esto, el
  // botón del panel no le aparecería nunca.
  const enUnComercio =
    role === "business" || (role === "customer" && (await trabajaEnComercio()));

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5 pb-10">
      {/* ── Avatar card ── */}
      <div className="animate-slide-up bg-surface-container-lowest rounded-3xl shadow-card overflow-hidden mb-4">
        {/* Gradiente naranja arriba */}
        <div className="h-24 bg-gradient-to-br from-primary to-primary/70 relative" />
        {/* Avatar */}
        <div className="px-5 pb-5 -mt-10 relative">
          <div className="relative size-20 rounded-full bg-primary-container border-4 border-surface-container-lowest flex items-center justify-center shadow-md mb-3 overflow-hidden">
            {profile?.avatar_url ? (
              <Image
                src={profile.avatar_url}
                alt={name}
                fill
                sizes="80px"
                className="rounded-full object-cover"
              />
            ) : (
              <span className="text-headline-lg font-black text-primary">
                {initial}
              </span>
            )}
          </div>
          <h1 className="text-headline-md font-black text-on-surface leading-tight">
            {name}
          </h1>
          <p className="text-body-sm text-on-surface-variant mt-0.5">
            {user.email}
          </p>
          {profile?.phone && (
            <p className="text-label-md text-on-surface-variant mt-0.5">
              {profile.phone}
            </p>
          )}
          <Link
            href="/perfil/editar"
            className="mt-3 inline-flex items-center gap-1.5 text-label-md font-bold text-primary"
          >
            <Pencil className="size-3.5" />
            Editar perfil
          </Link>
        </div>
      </div>

      {/* ── Menú de cuenta ── */}
      <div
        className="bg-surface-container-lowest rounded-2xl shadow-card overflow-hidden mb-4 animate-slide-up divide-y divide-outline-variant/40"
        style={{ animationDelay: "80ms" }}
      >
        <RowLink
          href="/perfil/editar"
          icon={<Pencil className="size-4 text-primary" />}
          label="Editar perfil"
        />
        <RowLink
          href="/perfil/direcciones"
          icon={<MapPin className="size-4 text-primary" />}
          label="Mis direcciones"
        />
        {/* El saldo va en la fila y no adentro: si hay que entrar para saber
            cuántos puntos tenés, nadie entra. */}
        <RowLink
          href="/puntos"
          icon={<Sparkles className="size-4 text-primary" />}
          label="Mis puntos"
          valor={
            <span className="text-body-sm font-black tabular-nums text-primary">
              {saldoPuntos}
            </span>
          }
        />
      </div>

      {/* ── Notificaciones ── */}
      <div
        className="bg-surface-container-lowest rounded-2xl shadow-card p-5 mb-4 animate-slide-up"
        style={{ animationDelay: "140ms" }}
      >
        <div className="flex items-center gap-3 mb-3">
          <Bell className="size-4 text-primary" />
          <p className="text-body-md font-bold text-on-surface">
            Notificaciones
          </p>
        </div>
        <PushToggle label="Avisarme del estado de mis pedidos" />
      </div>

      {/* ── Cupones ──
          Sólo aparece si tiene alguno: una sección vacía que dice "todavía no
          ganaste nada" es ruido permanente para quien nunca gira. */}
      {misCupones.length > 0 && (
        <div
          className="bg-surface-container-lowest rounded-2xl shadow-card p-5 mb-4 animate-slide-up"
          style={{ animationDelay: "150ms" }}
        >
          <div className="flex items-center gap-3 mb-3">
            <Gift className="size-4 text-primary" />
            <p className="text-body-md font-bold text-on-surface">
              Mis cupones
            </p>
          </div>
          <ul className="space-y-2">
            {misCupones.map((c) => (
              <li
                key={c.code}
                className="flex items-center gap-3 rounded-xl border border-primary/40 bg-primary-container/10 px-3 py-2.5"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-body-md font-semibold text-on-surface">
                    {c.description ?? etiquetaCupon(c)}
                  </p>
                  <p className="text-label-md text-on-surface-variant">
                    {vencimientoCupon(c.valid_until)}
                  </p>
                </div>
                {/* El código sigue a la vista para quien prefiera copiarlo,
                    pero ya no hace falta: se aplica de un toque en el carrito. */}
                <span className="text-label-md font-black tracking-wider text-primary shrink-0">
                  {c.code}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-label-md text-on-surface-variant mt-3">
            Se aplican solos desde el carrito, antes de pagar.
          </p>
        </div>
      )}

      {/* ── Trabajás en un comercio ── */}
      <CodigoEquipo />

      {/* ── Descarga de la app ── */}
      <AndroidAppRow enabled={await shouldInviteToAndroidApp(user)} />

      {/* ── Soporte ── */}
      <Link
        href="/perfil/soporte"
        className="flex items-center justify-between gap-3 bg-surface-container-lowest rounded-2xl px-5 py-4 shadow-card mb-4 animate-slide-up"
        style={{ animationDelay: "180ms" }}
      >
        <span className="flex items-center gap-3">
          <span className="size-9 rounded-full bg-primary/10 flex items-center justify-center">
            <LifeBuoy className="size-4 text-primary" />
          </span>
          <span>
            <span className="block text-body-md font-bold text-on-surface">
              ¿Necesitás ayuda?
            </span>
            <span className="block text-label-md text-on-surface-variant">
              Chateá con el equipo Piki
            </span>
          </span>
        </span>
        <ChevronRight className="size-4 text-on-surface-variant shrink-0" />
      </Link>

      {/* ── Roles especiales ── */}
      {role === "admin" && (
        <Link
          href="/admin-piki"
          className="w-full flex items-center justify-center gap-2 bg-primary text-on-primary font-bold py-3.5 rounded-2xl mb-3 shadow-floating animate-fade-up"
          style={{ animationDelay: "220ms" }}
        >
          <Store className="size-4" />
          Panel de Piki
        </Link>
      )}
      {enUnComercio && (
        <Link
          href="/admin"
          className="w-full flex items-center justify-center gap-2 bg-primary text-on-primary font-bold py-3.5 rounded-2xl mb-3 shadow-floating animate-fade-up"
          style={{ animationDelay: "220ms" }}
        >
          <Store className="size-4" />
          Panel del comercio
        </Link>
      )}
      {role === "rider" ? (
        <Link
          href="/rider"
          className="w-full flex items-center justify-center gap-2 bg-tertiary text-on-tertiary font-bold py-3.5 rounded-2xl mb-3 animate-fade-up"
          style={{ animationDelay: "240ms" }}
        >
          <Bike className="size-4" />
          App del rider
        </Link>
      ) : (
        <Link
          href="/rider/onboarding"
          className="w-full flex items-center justify-center gap-2 bg-surface-container-high text-on-surface font-semibold py-3.5 rounded-2xl mb-3 animate-fade-up"
          style={{ animationDelay: "240ms" }}
        >
          <Bike className="size-4" />
          Sumarme como rider
        </Link>
      )}

      {/* ── Cerrar sesión ── */}
      <LogoutForm
        className="animate-fade-up"
        style={{ animationDelay: "280ms" }}
      >
        <button
          type="submit"
          className="w-full flex items-center justify-center gap-2 bg-error-container text-on-error-container font-semibold py-3.5 rounded-2xl"
        >
          <LogOut className="size-4" />
          Cerrar sesión
        </button>
      </LogoutForm>

      {/* ── Eliminar cuenta ── */}
      <div className="mt-2 animate-fade-up" style={{ animationDelay: "320ms" }}>
        <DeleteAccountButton
          requestedAt={profile?.deletion_requested_at ?? null}
        />
      </div>
    </div>
  );
}

function RowLink({
  href,
  icon,
  label,
  valor,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  /** Dato que se lee de un vistazo sin entrar, como el saldo de puntos. */
  valor?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-surface-container-low transition-colors"
    >
      <span className="flex items-center gap-3 text-body-md font-semibold text-on-surface">
        {icon}
        {label}
      </span>
      <span className="flex items-center gap-2 shrink-0">
        {valor}
        <ChevronRight className="size-4 text-on-surface-variant" />
      </span>
    </Link>
  );
}
